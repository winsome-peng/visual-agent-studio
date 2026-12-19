/**
 * agent.js
 * ---------------------------------------------------------------
 * Agent 适配层（对外只暴露两个方法，方便你接入自己的 Agent）
 *
 * 接入契约：
 *   agent.generate({ prompt, history })
 *     → Promise<{ code: string, message?: string }>
 *
 *   agent.edit({ prompt, code, selection, history })
 *     → Promise<{
 *         code: string,                 // 修改后的完整源码（必填）
 *         message?: string,             // 给用户看的说明
 *         changedAgentIds?: string[]    // 本次改动的节点 id，用于右侧代码高亮
 *       }>
 *
 *   selection: {
 *     agentId: string,     // 预览中被点中元素的 data-agent
 *     tag: string,
 *     cls: string,
 *     text: string,
 *     lines: { startLine, endLine }   // 该节点当前所在的源码行区间
 *   }
 *
 * 代码约定：可选中元素需要带 data-agent="唯一id"（详见 lib/code-map.js）。
 *
 * 接入自己的 Agent：
 *   1) 在页面任意脚本里定义 const myAgent = { generate, edit };
 *   2) 调用 VPA.setAgent(myAgent);
 *   也可以直接改用下方 createHttpAgent 走你自己的后端。
 */
(function (global) {
  const VPA = (global.VPA = global.VPA || {});

  /* ------------------------------------------------------------------ */
  /* 工具                                                                */
  /* ------------------------------------------------------------------ */
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));

  const COLOR_WORDS = [
    { re: /蓝色|蓝/, hex: '#6E8FB8', name: '蓝色' },
    { re: /红色|红/, hex: '#C08A8A', name: '红色' },
    { re: /绿色|绿/, hex: '#8FA98C', name: '绿色' },
    { re: /紫色|紫/, hex: '#9C8CB4', name: '紫色' },
    { re: /橙|黄/, hex: '#D0A96B', name: '橙黄色' },
    { re: /灰色|灰/, hex: '#9A958B', name: '灰色' },
    { re: /黑色|深色|黑/, hex: '#4B4C47', name: '深色' }
  ];

  function parseStyle(str) {
    const map = {};
    const order = [];
    String(str || '').split(';').forEach((part) => {
      const idx = part.indexOf(':');
      if (idx < 0) return;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (!k || !v) return;
      if (!(k in map)) order.push(k);
      map[k] = v;
    });
    return { map, order };
  }

  function stringifyStyle(style) {
    return style.order.map((k) => k + ': ' + style.map[k]).join('; ') + ';';
  }

  function setDecl(style, prop, value) {
    if (!(prop in style.map)) style.order.push(prop);
    style.map[prop] = value;
  }

  /* ------------------------------------------------------------------ */
  /* Mock Agent：无需后端即可跑通完整交互链路                             */
  /* ------------------------------------------------------------------ */
  const CARD_TEMPLATE = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>用户卡片</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #F3F0EA;
      font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
      color: #43443F;
    }
    .user-card {
      width: 320px;
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      background: #FFFDF9;
      border: 1px solid #E6E1D8;
      border-radius: 18px;
      box-shadow: 0 12px 32px rgba(120, 110, 95, .10);
    }
    .card-head { display: flex; align-items: center; gap: 12px; }
    .avatar {
      width: 48px; height: 48px;
      display: grid; place-items: center;
      border-radius: 50%;
      background: #CDD9D2;
      color: #4E5B54;
      font-size: 17px;
      font-weight: 600;
    }
    .name { margin: 0; font-size: 16px; letter-spacing: .01em; }
    .handle { margin: 3px 0 0; font-size: 12px; color: #9A968C; }
    .bio { margin: 0; font-size: 13px; line-height: 1.7; color: #6E6B63; }
  </style>
</head>
<body>
  <div class="user-card" data-agent="card">
    <div class="card-head" data-agent="card-head">
      <div class="avatar" data-agent="avatar">林</div>
      <div class="names" data-agent="names">
        <h3 class="name" data-agent="name">林小满</h3>
        <p class="handle" data-agent="handle">@linxiaoman</p>
      </div>
    </div>
    <p class="bio" data-agent="bio">前端工程师 · 喜欢慢跑和手冲咖啡</p>
    <button class="follow-btn" data-agent="follow-btn" style="align-self: flex-start; padding: 6px 16px; font-size: 13px; border: 1px solid #9FB3C8; border-radius: 999px; background: #FFFFFF; color: #5C7C99; cursor: pointer;">关注</button>
  </div>
</body>
</html>`;

  const MockAgent = {
    name: 'MockAgent（内置示例）',

    async generate({ prompt }) {
      await delay(700);
      return {
        code: CARD_TEMPLATE,
        message: '已生成「用户卡片」组件：头像、名字与关注按钮。\n试着点一下预览区里的按钮，右侧代码会自动定位到它。'
      };
    },

    async edit({ prompt, code, selection }) {
      await delay(520);

      const id = selection && selection.agentId;
      if (!id) {
        return { code, message: '还没有选中元素。先在中间预览区点一下要改的部分。' };
      }

      const range = VPA.codeMap.findElementRange(code, id);
      if (!range) {
        return { code, message: '没找到「' + id + '」对应的源码，可能需要重新生成。' };
      }

      const openTag = VPA.codeMap.openTagOf(code, range);
      const tag = (range.tag || '').toLowerCase();
      const scope = '「' + id + '」';

      /* ---------- 1. 文字改写 ---------- */
      const textPrompt = /(文案|文字|内容|标题)/.test(prompt);
      const quoted = /[“"「']([^”"」']{1,24})[”"」']/.exec(prompt);
      if (textPrompt && quoted) {
        const closeTag = '</' + tag;
        const closeAt = code.lastIndexOf(closeTag, range.end);
        if (closeAt > range.openEnd) {
          const next =
            code.slice(0, range.openEnd) +
            quoted[1] +
            code.slice(closeAt);
          return {
            code: next,
            changedAgentIds: [id],
            message: '已把' + scope + '的文字改为「' + quoted[1] + '」。'
          };
        }
      }

      /* ---------- 2. 样式改写（只动这个节点的代码） ---------- */
      const styleMatch = /style="([^"]*)"/.exec(openTag);
      const style = parseStyle(styleMatch ? styleMatch[1] : '');
      const changed = [];

      const bigger = /大一点|大些|更大|放大|大号|大一点/.test(prompt);
      const smaller = /小一点|小些|更小|缩小|小号/.test(prompt);
      const rounder = /圆角/.test(prompt);

      if (bigger || smaller) {
        if (tag === 'button' || tag === 'a') {
          setDecl(style, 'padding', bigger ? '10px 26px' : '4px 12px');
          setDecl(style, 'font-size', bigger ? '15px' : '12px');
        } else {
          const current = parseFloat(style.map['font-size']) || 14;
          setDecl(style, 'font-size', Math.round(current + (bigger ? 4 : -3)) + 'px');
        }
        changed.push(bigger ? '尺寸调大' : '尺寸调小');
      }

      if (rounder) {
        const current = parseFloat(style.map['border-radius']) || 0;
        setDecl(style, 'border-radius', Math.max(0, current + 6) + 'px');
        changed.push('圆角增大');
      }

      const colorWord = COLOR_WORDS.find((c) => c.re.test(prompt));
      if (colorWord) {
        if (tag === 'button' || tag === 'a') {
          setDecl(style, 'background', colorWord.hex);
          setDecl(style, 'border-color', colorWord.hex);
          setDecl(style, 'color', '#FFFFFF');
        } else {
          setDecl(style, 'color', colorWord.hex);
        }
        changed.push('颜色改为' + colorWord.name);
      }

      if (!changed.length) {
        return {
          code,
          changedAgentIds: [id],
          message: 'Mock Agent 只演示了「大一点 / 小一点 / 改颜色 / 圆角 / 改文案」。\n接入你自己的 Agent 后，这里可以理解任意自然语言。'
        };
      }

      const newStyle = stringifyStyle(style);
      let newOpen;
      if (/style="([^"]*)"/.test(openTag)) {
        newOpen = openTag.replace(/style="([^"]*)"/, 'style="' + newStyle + '"');
      } else {
        newOpen = openTag.replace(/\s*\/?>$/, function (m) {
          return ' style="' + newStyle + '"' + m;
        });
      }

      const next = code.slice(0, range.start) + newOpen + code.slice(range.openEnd);
      const lines = VPA.codeMap.linesOfAgent(next, id);

      return {
        code: next,
        changedAgentIds: [id],
        message:
          '已更新' + scope + '：' + changed.join('、') + '。\n' +
          '本次只改动了第 ' + lines.startLine + '–' + lines.endLine + ' 行，其余代码未动。'
      };
    }
  };

  /* ------------------------------------------------------------------ */
  /* HTTP Agent：接你自己的后端                                          */
  /* ------------------------------------------------------------------ */
  /**
   * 后端需要提供两个接口（也可以合成一个）：
   *   POST {endpoint}  body: { action: 'generate', prompt, history }
   *   POST {endpoint}  body: { action: 'edit', prompt, code, selection, history }
   *   返回：{ code, message, changedAgentIds }
   */
  function createHttpAgent(options) {
    const endpoint = options.endpoint;
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});

    async function call(payload) {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Agent 服务返回 ' + res.status);
      const data = await res.json();
      if (!data || typeof data.code !== 'string') {
        throw new Error('Agent 返回格式不合法：缺少 code 字段');
      }
      return {
        code: data.code,
        message: data.message || '',
        changedAgentIds: data.changedAgentIds || []
      };
    }

    return {
      name: options.name || 'HTTP Agent',
      generate: (ctx) => call({ action: 'generate', prompt: ctx.prompt, history: ctx.history }),
      edit: (ctx) =>
        call({
          action: 'edit',
          prompt: ctx.prompt,
          code: ctx.code,
          selection: ctx.selection,
          history: ctx.history
        })
    };
  }

  /* ------------------------------------------------------------------ */
  /* 注册表                                                              */
  /* ------------------------------------------------------------------ */
  let current = MockAgent;

  function setAgent(agent) {
    if (!agent || typeof agent.generate !== 'function' || typeof agent.edit !== 'function') {
      throw new Error('Agent 必须实现 generate() 与 edit()');
    }
    current = agent;
  }

  function getAgent() {
    return current;
  }

  VPA.agent = {
    setAgent,
    getAgent,
    createHttpAgent,
    MockAgent,
    // 暴露给外部调试
    _internal: { parseStyle, stringifyStyle, setDecl }
  };
})(window);
