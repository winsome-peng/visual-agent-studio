/**
 * http-agent.js —— 调用本地模型代理（server/index.js）
 *
 * 与 MockAgent 实现同一个契约，额外支持流式回调：
 *   onProgress(text) 会在每个增量片段到达时被调用，用来在对话框里实时显示。
 */

/** 读取 SSE 流，边解析边回调 */
async function consumeStream(url, payload, onProgress) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    let message = '模型服务返回 ' + res.status;
    try {
      const data = await res.json();
      if (data && data.error) message = data.error;
    } catch {
      /* 非 JSON 响应，保留默认文案 */
    }
    throw new Error(message);
  }

  if (!res.body) throw new Error('当前浏览器不支持流式响应');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let code = null;
  let streamError = null;

  const handleEvent = (raw) => {
    const line = raw.split('\n').find((l) => l.startsWith('data:'));
    if (!line) return;
    const payloadText = line.slice(5).trim();
    if (!payloadText || payloadText === '[DONE]') return;

    let event;
    try {
      event = JSON.parse(payloadText);
    } catch {
      return;
    }

    if (event.type === 'delta' && typeof event.text === 'string') {
      if (onProgress) onProgress(event.text);
    } else if (event.type === 'done' && typeof event.code === 'string') {
      code = event.code;
    } else if (event.type === 'error') {
      streamError = event.message || '模型返回错误';
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let idx;
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const chunk = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      handleEvent(chunk);
    }
  }
  if (buffer.trim()) handleEvent(buffer);

  if (streamError) throw new Error(streamError);
  if (!code) throw new Error('模型没有返回代码，请重试');
  return code;
}

export function createHttpAgent(options = {}) {
  const name = options.name || 'LLM Agent';

  return {
    name,

    async generate({ prompt, history, onProgress }) {
      const code = await consumeStream(
        '/api/generate',
        { prompt, history },
        onProgress
      );
      return { code };
    },

    async edit({ prompt, code, selection, history, onProgress }) {
      const nextCode = await consumeStream(
        '/api/edit',
        { prompt, code, selection, history },
        onProgress
      );

      const agentId = selection && selection.agentId;
      const kept = agentId
        ? nextCode.indexOf('data-agent="' + agentId + '"') >= 0
        : true;

      return {
        code: nextCode,
        changedAgentIds: agentId ? [agentId] : [],
        message: kept
          ? ''
          : '注意：模型返回的代码里找不到「' + agentId + '」标记，选中状态已重置。'
      };
    }
  };
}

/** 探测本地代理是否可用 */
export async function probeBackend() {
  try {
    const res = await fetch('/api/health', { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    return data && data.ok ? data : null;
  } catch {
    return null;
  }
}
