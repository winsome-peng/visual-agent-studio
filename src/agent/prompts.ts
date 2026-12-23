import type { SourceSelection } from '../preview/source-selection';
import type { ChatTurn } from './types';

const FILE_NAME = 'App.tsx';

const EDIT_SYSTEM = `你是「可视化编程 Agent」的代码修改助手，当前只有一个文件 ${FILE_NAME}（React + TypeScript 单文件组件）。

用户会在预览中点选一个元素并提出修改要求。你的任务是只修改与该元素相关的代码，满足要求，同时不影响其它部分。

输出规则（必须严格遵守）：
1. 只输出一个 JSON 对象，不要输出 markdown 代码块标记、注释或任何解释文字。
2. JSON 结构：
{"action":"replace-range","target":{"startLine":53,"endLine":59,"oldCode":"被替换的原始代码"},"newCode":"替换后的代码","message":"一句话说明"}
3. action 取值：
   - "replace-range"（默认）：只替换 target 指定的行区间。startLine/endLine 使用用户给出的选中行号，oldCode 必须逐字复制该区间的原始代码，不能改写缩进或换行。
   - "replace-file"：仅当改动必须跨多个不相邻区域时才使用，此时省略 target，newCode 为完整文件内容。
   - "no-change"：用户的要求当前代码已经满足、无需改动时使用。
4. newCode 只包含替换区间内的代码，缩进要匹配原文件，不要带行号。
5. 代码必须继续可运行：使用已有 import 的 React API，不引入新依赖，不删除 export default，不发网络请求。
6. 除非用户明确要求，不要改动其它元素的样式、结构或文案。`;

function sliceOf(code: string, selection: SourceSelection) {
  return code
    .split('\n')
    .slice(selection.startLine - 1, selection.endLine)
    .join('\n');
}

function describeSelection(selection: SourceSelection) {
  const tag = selection.tag ? `<${selection.tag}>` : '元素';
  const text = selection.text ? `，文本「${selection.text}」` : '';
  return `用户选中的元素：${tag}${text}，源码范围 L${selection.startLine}–L${selection.endLine}。`;
}

/** 局部修改：给出完整文件 + 选中区间代码，要求返回结构化 patch。 */
export function buildEditMessages(input: {
  code: string;
  selection: SourceSelection;
  instruction: string;
}): ChatTurn[] {
  const { code, selection, instruction } = input;
  const lineCount = code.split('\n').length;

  return [
    { role: 'system', content: EDIT_SYSTEM },
    {
      role: 'user',
      content: [
        `文件：${FILE_NAME}（共 ${lineCount} 行）`,
        '',
        '```tsx',
        code,
        '```',
        '',
        describeSelection(selection),
        '',
        '选中区间的原始代码（oldCode 必须与此完全一致）：',
        '```tsx',
        sliceOf(code, selection),
        '```',
        '',
        `修改要求：${instruction}`
      ].join('\n')
    }
  ];
}

/** 结构化输出失败后的重试，把错误原因回喂给模型。 */
export function buildRetryMessages(turns: ChatTurn[], rawOutput: string, reason: string): ChatTurn[] {
  return [
    ...turns,
    { role: 'assistant', content: rawOutput.slice(0, 2000) },
    {
      role: 'user',
      content: `上面的输出无法使用：${reason}。请重新只输出一个符合要求结构的 JSON 对象，不要包含解释文字或 markdown 代码块。`
    }
  ];
}

const REWRITE_SYSTEM = `你是「可视化编程 Agent」，负责修改一个 React + TypeScript 单文件组件 ${FILE_NAME}。
用户会提出修改要求，你需要返回修改后的完整文件。

输出规则：
1. 只输出一个 \`\`\`tsx 代码块，块内是完整文件内容，代码块外不要写任何解释。
2. 必须保留 export default，不要引入新依赖，不要发网络请求。
3. 只改动满足用户要求所必需的部分，其余代码原样保留。`;

/** 降级方案：无法得到结构化 patch 时，让模型直接返回整份文件。 */
export function buildRewriteMessages(input: {
  code: string;
  instruction: string;
  selection?: SourceSelection | null;
}): ChatTurn[] {
  const { code, instruction, selection } = input;
  return [
    { role: 'system', content: REWRITE_SYSTEM },
    {
      role: 'user',
      content: [
        '当前完整代码：',
        '```tsx',
        code,
        '```',
        '',
        selection ? describeSelection(selection) : '用户没有选中具体元素，请按整体要求修改。',
        '',
        `修改要求：${instruction}`
      ].join('\n')
    }
  ];
}

/** 从模型输出里取出代码块内容，没有代码块时按纯代码处理。 */
export function extractCodeBlock(raw: string): string {
  const fenced = /```(?:tsx|ts|jsx|js)?\s*\n([\s\S]*?)```/.exec(raw);
  const body = (fenced ? fenced[1] : raw).trim();
  return body;
}
