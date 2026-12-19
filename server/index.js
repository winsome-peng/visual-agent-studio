/**
 * server/index.js —— 本地模型代理
 *
 * 作用：
 *   1. 把 OPENAI_API_KEY 留在服务端，浏览器只和本机接口通信
 *   2. 转发 OpenAI 兼容接口（DeepSeek / OpenAI / 硅基流动 / Ollama…），统一转成 SSE 流
 *   3. 生产模式下顺便托管 dist/，一个进程即可预览构建产物
 *
 * 运行：npm run server（开发时配合 npm run dev，Vite 会把 /api 代理到这里）
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGenerateMessages, buildEditMessages, stripFence } from './prompts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

/** 极简 .env 读取，避免引入额外依赖 */
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile(path.join(ROOT, '.env'));

const PORT = Number(process.env.PORT || 8787);
const BASE_URL = (process.env.OPENAI_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
const API_KEY = process.env.OPENAI_API_KEY || '';
const MODEL = process.env.OPENAI_MODEL || 'deepseek-chat';
const TEMPERATURE = Number(process.env.TEMPERATURE || 0.4);
const MAX_BODY = 2 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (err) {
        reject(new Error('请求体不是合法 JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(data));
}

/**
 * 调上游 OpenAI 兼容接口，边收边转发 delta
 * @returns {Promise<string>} 完整文本
 */
async function streamCompletion(messages, onDelta) {
  const upstream = await fetch(BASE_URL + '/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + API_KEY
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      temperature: TEMPERATURE,
      stream: true
    })
  });

  if (!upstream.ok) {
    const detail = await upstream.text().catch(() => '');
    throw new Error('上游模型返回 ' + upstream.status + '：' + detail.slice(0, 300));
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;

      let json;
      try {
        json = JSON.parse(payload);
      } catch {
        continue;
      }
      const delta = json.choices && json.choices[0] && json.choices[0].delta;
      const text = delta && delta.content;
      if (text) {
        full += text;
        onDelta(text);
      }
    }
  }
  return full;
}

async function handleAgent(req, res, kind) {
  if (!API_KEY) {
    sendJson(res, 503, {
      error: '未配置模型 API Key：请在项目根目录创建 .env，填写 OPENAI_API_KEY（可参考 .env.example）'
    });
    return;
  }

  let body;
  try {
    body = await readJson(req);
  } catch (err) {
    sendJson(res, 400, { error: err.message });
    return;
  }

  const messages = kind === 'generate' ? buildGenerateMessages(body) : buildEditMessages(body);

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': '*'
  });

  const emit = (obj) => res.write('data: ' + JSON.stringify(obj) + '\n\n');

  try {
    const full = await streamCompletion(messages, (text) => emit({ type: 'delta', text }));
    const code = stripFence(full);
    if (!code) {
      emit({ type: 'error', message: '模型返回内容为空，请重试或换一个模型' });
    } else {
      emit({ type: 'done', code });
    }
  } catch (err) {
    emit({ type: 'error', message: err.message || String(err) });
  } finally {
    res.end();
  }
}

function serveStatic(req, res) {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(
      'Visual Agent Studio 代理已启动（' + MODEL + '）。\n\n' +
        '开发模式请另开终端运行 npm run dev，然后访问 http://localhost:5173\n' +
        '生产模式请先 npm run build，再访问 http://localhost:' + PORT + '\n'
    );
    return;
  }

  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = path.join(dist, urlPath === '/' ? 'index.html' : urlPath);

  if (!file.startsWith(dist)) {
    res.writeHead(403);
    res.end('403');
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(dist, 'index.html'); // SPA 兜底
  }

  res.writeHead(200, {
    'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0];

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  try {
    if (req.method === 'GET' && url === '/api/health') {
      sendJson(res, 200, { ok: true, configured: !!API_KEY, model: MODEL, baseUrl: BASE_URL });
      return;
    }
    if (req.method === 'POST' && url === '/api/generate') {
      await handleAgent(req, res, 'generate');
      return;
    }
    if (req.method === 'POST' && url === '/api/edit') {
      await handleAgent(req, res, 'edit');
      return;
    }
    if (url.startsWith('/api/')) {
      sendJson(res, 404, { error: '未知接口 ' + url });
      return;
    }
    serveStatic(req, res);
  } catch (err) {
    if (!res.headersSent) sendJson(res, 500, { error: err.message || String(err) });
    else res.end();
  }
});

server.listen(PORT, () => {
  console.log('Visual Agent Studio 代理已启动：http://localhost:' + PORT);
  console.log('模型：' + MODEL + '  ·  上游：' + BASE_URL);
  console.log(API_KEY ? 'API Key：已配置' : 'API Key：未配置（请在 .env 中填写 OPENAI_API_KEY）');
});
