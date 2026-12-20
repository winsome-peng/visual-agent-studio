import { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor';
import { PREVIEW_HTML } from '../constants/preview';

export default function CodePanel() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    monaco.editor.defineTheme('morandi-light', {
      base: 'vs',
      inherit: true,
      rules: [
        { token: 'tag', foreground: '5C7C99' },
        { token: 'attribute.name', foreground: '7C8B72' },
        { token: 'attribute.value', foreground: 'A17D7D' },
        { token: 'comment', foreground: '9B978D', fontStyle: 'italic' }
      ],
      colors: {
        'editor.background': '#FCFBF8',
        'editor.foreground': '#43443F',
        'editorLineNumber.foreground': '#B4AFA4',
        'editorLineNumber.activeForeground': '#5C7C99',
        'editor.lineHighlightBackground': '#F2F0EA',
        'editorCursor.foreground': '#5C7C99'
      }
    });

    const editor = monaco.editor.create(containerRef.current, {
      value: PREVIEW_HTML,
      language: 'html',
      theme: 'morandi-light',
      readOnly: true,
      automaticLayout: true,
      fontSize: 13,
      lineHeight: 22,
      fontFamily: '"Cascadia Code", "JetBrains Mono", Consolas, monospace',
      minimap: { enabled: false },
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      scrollBeyondLastLine: false,
      padding: { top: 14, bottom: 14 },
      renderLineHighlight: 'none',
      scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 }
    });

    return () => editor.dispose();
  }, []);

  return (
    <section className="panel code-panel" aria-label="代码区">
      <header className="panel-header">
        <div>
          <span className="panel-kicker">SOURCE</span>
          <h2>代码</h2>
        </div>
        <span className="panel-tag">index.html · 只读</span>
      </header>
      <div className="editor-container" ref={containerRef} />
    </section>
  );
}
