export type EditAction = 'replace-range' | 'replace-file' | 'no-change';

export interface EditPatch {
  action: EditAction;
  target?: { startLine: number; endLine: number; oldCode?: string };
  newCode?: string;
  message?: string;
}

export type ParseResult = { patch: EditPatch } | { error: string };
export type ApplyResult = { code: string; changed: boolean; detail: string } | { error: string };

function normalize(text: string) {
  return text.replace(/\r\n/g, '\n');
}

function trimLines(text: string) {
  return normalize(text)
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

function countOccurrences(haystack: string, needle: string) {
  let count = 0;
  let from = 0;
  while (true) {
    const index = haystack.indexOf(needle, from);
    if (index === -1) return count;
    count += 1;
    from = index + needle.length;
  }
}

/** 从模型输出中抽出 JSON 对象并校验字段，避免把无效 patch 应用到代码上。 */
export function parsePatch(raw: string): ParseResult {
  const text = raw.replace(/```[a-z]*\n?/gi, '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return { error: '没有找到 JSON 对象' };

  let data: unknown;
  try {
    data = JSON.parse(text.slice(start, end + 1));
  } catch (error) {
    return { error: `JSON 解析失败：${(error as Error).message}` };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { error: 'JSON 顶层必须是对象' };
  }

  const candidate = data as EditPatch;
  const message = typeof candidate.message === 'string' ? candidate.message : undefined;

  if (candidate.action === 'no-change') {
    return { patch: { action: 'no-change', message } };
  }

  if (typeof candidate.newCode !== 'string' || !candidate.newCode.trim()) {
    return { error: 'newCode 不能为空' };
  }

  if (candidate.action === 'replace-file') {
    if (!/export\s+default/.test(candidate.newCode)) {
      return { error: '整文件替换结果缺少 export default' };
    }
    return { patch: { action: 'replace-file', newCode: candidate.newCode, message } };
  }

  if (candidate.action !== 'replace-range') {
    return { error: `action 只能是 replace-range / replace-file / no-change，收到 ${String(candidate.action)}` };
  }

  const target = candidate.target;
  if (!target || typeof target !== 'object') {
    return { error: 'replace-range 缺少 target' };
  }
  const { startLine, endLine, oldCode } = target;
  if (!Number.isInteger(startLine) || !Number.isInteger(endLine)) {
    return { error: 'target.startLine / endLine 必须是整数' };
  }
  if (startLine < 1 || endLine < startLine) {
    return { error: `target 行号范围无效：L${startLine}–L${endLine}` };
  }

  return {
    patch: {
      action: 'replace-range',
      target: {
        startLine,
        endLine,
        oldCode: typeof oldCode === 'string' ? oldCode : undefined
      },
      newCode: candidate.newCode,
      message
    }
  };
}

function replaceRange(code: string, startLine: number, endLine: number, newCode: string) {
  const lines = normalize(code).split('\n');
  const replacement = normalize(newCode).replace(/\n+$/, '').split('\n');
  const next = [...lines.slice(0, startLine - 1), ...replacement, ...lines.slice(endLine)];
  return next.join('\n');
}

/** 把 patch 应用到代码；优先用 oldCode 精确定位，失败时不做破坏性修改。 */
export function applyPatch(code: string, patch: EditPatch): ApplyResult {
  if (patch.action === 'no-change') {
    return { code, changed: false, detail: '模型判断无需修改' };
  }

  if (patch.action === 'replace-file') {
    const next = normalize(patch.newCode ?? '').replace(/\n+$/, '') + '\n';
    if (!/export\s+default/.test(next)) return { error: '整文件替换结果缺少 export default' };
    return { code: next, changed: next !== normalize(code), detail: '已替换整个文件' };
  }

  const { startLine, endLine, oldCode } = patch.target ?? { startLine: 0, endLine: 0 };
  const source = normalize(code);
  const lines = source.split('\n');

  if (startLine < 1 || endLine < startLine || endLine > lines.length) {
    return { error: `行号范围 L${startLine}–L${endLine} 超出文件范围（共 ${lines.length} 行）` };
  }

  const slice = lines.slice(startLine - 1, endLine).join('\n');
  const newCode = normalize(patch.newCode ?? '').replace(/\n+$/, '');

  if (oldCode && oldCode.trim()) {
    // 优先按行区间校验：区间内容和模型给的原始代码一致时最安全。
    if (trimLines(slice) === trimLines(oldCode)) {
      return {
        code: replaceRange(source, startLine, endLine, newCode),
        changed: true,
        detail: `替换 L${startLine}–${endLine}`
      };
    }

    // 行号可能因前文改动而偏移，退一步按全文唯一匹配替换。
    const occurrences = countOccurrences(source, oldCode);
    if (occurrences === 1) {
      return {
        code: source.replace(oldCode, newCode),
        changed: true,
        detail: `按内容匹配替换（L${startLine}–L${endLine} 已偏移）`
      };
    }
    if (occurrences > 1) {
      return { error: '模型给出的原始代码在文件中出现多次，无法确定替换位置' };
    }
    return { error: `模型给出的原始代码与 L${startLine}–L${endLine} 的实际内容不一致，已放弃本次修改` };
  }

  return {
    code: replaceRange(source, startLine, endLine, newCode),
    changed: true,
    detail: `替换 L${startLine}–L${endLine}`
  };
}
