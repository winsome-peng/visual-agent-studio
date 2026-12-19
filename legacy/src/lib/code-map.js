/**
 * code-map.js
 * ---------------------------------------------------------------
 * 核心：把「预览里被点中的 DOM 节点」映射回「右侧源码的行区间」。
 *
 * 约定（由 Agent 输出代码时保证）：
 *   1. 可被选中的元素带 data-agent="唯一id" 属性；
 *   2. 若需要精确控制边界，可用注释区块包裹：
 *        <!-- vpa:start:follow-btn -->
 *        ...任意代码...
 *        <!-- vpa:end:follow-btn -->
 *
 * 这样即使换成任意 Agent（真实 LLM），只要它按约定输出 data-agent，
 * 本编辑器就能完成「点预览 → 高亮源码」的联动。
 */
(function (global) {
  const VPA = (global.VPA = global.VPA || {});

  const VOID_TAGS = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
    'link', 'meta', 'param', 'source', 'track', 'wbr'
  ]);

  function escapeRe(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /** 字符下标 → 1 起始行号 */
  function indexToLine(code, index) {
    let line = 1;
    for (let i = 0; i < index && i < code.length; i++) {
      if (code[i] === '\n') line++;
    }
    return line;
  }

  /** 从 index 开始，找到所在开放标签的结束 '>' （跳过引号内内容） */
  function findTagEnd(code, index) {
    let quote = null;
    for (let i = index; i < code.length; i++) {
      const ch = code[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        return i;
      }
    }
    return -1;
  }

  /** 优先匹配注释区块标记 */
  function findRegionMarker(code, agentId) {
    const id = escapeRe(agentId);
    const startRe = new RegExp('<!--\\s*vpa:start:' + id + '\\s*-->');
    const endRe = new RegExp('<!--\\s*vpa:end:' + id + '\\s*-->');
    const s = startRe.exec(code);
    if (!s) return null;
    const e = endRe.exec(code);
    if (!e) return null;
    return { start: s.index, openEnd: s.index + s[0].length, end: e.index + e[0].length };
  }

  /**
   * 找到 data-agent=id 元素的完整范围
   * @returns {{start:number,openEnd:number,end:number,tag:string}|null}
   */
  function findElementRange(code, agentId) {
    if (!code || !agentId) return null;

    const marker = findRegionMarker(code, agentId);
    if (marker) return { start: marker.start, openEnd: marker.openEnd, end: marker.end, tag: '' };

    const re = new RegExp('data-agent\\s*=\\s*["\']' + escapeRe(agentId) + '["\']');
    const m = re.exec(code);
    if (!m) return null;

    // 向前找到当前标签的 '<'
    const lt = code.lastIndexOf('<', m.index);
    if (lt < 0) return null;

    const tagMatch = /^<([a-zA-Z][\w:-]*)/.exec(code.slice(lt));
    if (!tagMatch) return null;
    const tag = tagMatch[1].toLowerCase();

    const gt = findTagEnd(code, lt);
    if (gt < 0) return null;
    const selfClosing = code[gt - 1] === '/' || VOID_TAGS.has(tag);

    if (selfClosing) {
      return { start: lt, openEnd: gt + 1, end: gt + 1, tag };
    }

    // 同标签嵌套计数，找到配对的结束标签
    let depth = 1;
    let cursor = gt + 1;
    const openRe = new RegExp('<' + tag + '(?=[\\s/>])', 'gi');
    const closeRe = new RegExp('</' + tag + '\\s*>', 'gi');

    while (cursor < code.length) {
      openRe.lastIndex = cursor;
      closeRe.lastIndex = cursor;
      const open = openRe.exec(code);
      const close = closeRe.exec(code);
      if (!close) return null;

      if (open && open.index < close.index) {
        // 判断该开放标签是否自闭合，例如 <img ... />
        const oGt = findTagEnd(code, open.index);
        if (oGt > 0 && code[oGt - 1] === '/') {
          cursor = oGt + 1;
          continue;
        }
        depth++;
        cursor = (oGt > 0 ? oGt : open.index + open[0].length) + 1;
      } else {
        depth--;
        cursor = close.index + close[0].length;
        if (depth === 0) {
          return { start: lt, openEnd: gt + 1, end: cursor, tag };
        }
      }
    }
    return null;
  }

  /** 元素范围 → 行号区间（1 起始、闭区间） */
  function rangeToLines(code, range) {
    if (!range) return null;
    return {
      startLine: indexToLine(code, range.start),
      endLine: indexToLine(code, Math.max(range.start, range.end - 1))
    };
  }

  /** 一步到位：agentId → 行号区间 */
  function linesOfAgent(code, agentId) {
    return rangeToLines(code, findElementRange(code, agentId));
  }

  /** 从 source 里解析出该元素的开标签文本 */
  function openTagOf(code, range) {
    if (!range) return '';
    return code.slice(range.start, range.openEnd);
  }

  VPA.codeMap = {
    VOID_TAGS,
    findElementRange,
    rangeToLines,
    linesOfAgent,
    openTagOf,
    indexToLine
  };
})(window);
