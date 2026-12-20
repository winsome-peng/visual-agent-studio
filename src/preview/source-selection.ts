export interface SourceSelection {
  file: string;
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
  tag: string;
  text: string;
}

interface PreviewMessage {
  source?: string;
  type?: string;
  dataSource?: string;
  dataSourceEnd?: string;
  tag?: string;
  text?: string;
}

/** 将 iframe 的 data-source 消息解析为 Monaco 可使用的范围。 */
export function parseSourceSelection(message: PreviewMessage): SourceSelection | null {
  const start = /^(.*):(\d+):(\d+)$/.exec(message.dataSource ?? '');
  const end = /^(\d+):(\d+)$/.exec(message.dataSourceEnd ?? '');
  if (!start || !end) return null;

  return {
    file: start[1],
    startLine: Number(start[2]),
    startColumn: Number(start[3]),
    endLine: Number(end[1]),
    endColumn: Number(end[2]),
    tag: message.tag ?? '',
    text: message.text ?? ''
  };
}
