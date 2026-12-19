/**
 * prompts.js —— 提示词集中管理
 *
 * 目标有两个：
 *   1. 让模型产出带 data-agent 的 HTML，编辑器才能把「预览元素」映射到「源码行」
 *   2. 修改时把改动限制在被选中节点，实现最小 diff
 */

export const GENERATE_SYSTEM = `你是一个资深前端工程师，负责把用户的一句话需求做成可直接运行的界面。

输出硬性约束：
1. 只输出一个完整的 HTML 文档（以 <!DOCTYPE html> 开头），不要 Markdown 代码块，不要任何解释文字。
2. 所有用户可能想单独修改的元素（按钮、标题、头像、段落、卡片容器等）都必须带 data-agent 属性，
   值是语义化英文 id，短横线命名且在页面内唯一，例如：data-agent="follow-btn"、data-agent="avatar"。
3. 样式统一写在 <style> 标签里；尺寸、颜色、圆角这类经常微调的属性，直接写在元素的内联 style 上，
   这样用户提出修改时可以只改一行。
4. 页面内容水平垂直居中，风格简洁现代；不要引用任何外部图片、字体或 CDN 资源，
   头像之类的图形用纯色底 + 文字或内联 SVG 实现。
5. 不要写 <script> 标签，不要包含任何交互逻辑。`;

export const EDIT_SYSTEM = `你是一个资深前端工程师，正在对已有页面做“局部修改”。

规则：
1. 用户已经选中了页面中的某个元素，下面会给出它的 data-agent、标签名和当前源码片段。
2. 你只能修改与该元素直接相关的代码：它的内联 style、它对应的 CSS 规则、或它的文本内容。
   其它元素、<head>、<style> 中其它规则必须保持一字不改。
3. 必须保留该元素的 data-agent 属性，且值不变。
4. 输出完整 HTML 文档（不要 Markdown 代码块，不要解释），其中只有被选中元素相关的行发生变化。
5. 如果用户的指令无法在该元素上实现，就原样返回源码，不要顺手改别的地方。
6. 优先复用已有的 CSS 规则；如果该元素的样式目前写在 <style> 里而需要频繁微调，可以改成内联 style。`;

function historyBlock(history) {
  if (!Array.isArray(history) || !history.length) return '';
  const recent = history.slice(-6);
  const lines = recent.map((m) => (m.role === 'user' ? '用户：' : '助手：') + String(m.content || '').slice(0, 600));
  return '\n\n之前的对话（仅供理解上下文，不要去修改与当前需求无关的部分）：\n' + lines.join('\n');
}

export function buildGenerateMessages({ prompt, history }) {
  return [
    { role: 'system', content: GENERATE_SYSTEM },
    { role: 'user', content: '需求：' + prompt + historyBlock(history) }
  ];
}

export function buildEditMessages({ prompt, code, selection, history }) {
  const sel = selection || {};
  const lines = sel.lines
    ? `该元素当前位于第 ${sel.lines.startLine}–${sel.lines.endLine} 行。`
    : '';

  const user = [
    `选中元素：data-agent="${sel.agentId || ''}"，标签 <${sel.tag || 'unknown'}>。${lines}`,
    '',
    '完整源码：',
    '```html',
    code,
    '```',
    '',
    '用户需求：' + prompt,
    historyBlock(history)
  ].join('\n');

  return [
    { role: 'system', content: EDIT_SYSTEM },
    { role: 'user', content: user }
  ];
}

/** 模型偶尔会裹一层 ```html，这里统一剥掉 */
export function stripFence(text) {
  let out = String(text || '').trim();
  const fence = /^```(?:html|HTML)?\s*\n([\s\S]*?)\n?```$/.exec(out);
  if (fence) out = fence[1].trim();
  return out.replace(/^```(?:html|HTML)?\s*/i, '').replace(/```$/, '').trim();
}
