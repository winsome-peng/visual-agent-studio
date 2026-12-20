import { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor';
import { useStudioStore } from '../store/studio';

export default function CodePanel() {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const decorationsRef = useRef<monaco.editor.IEditorDecorationsCollection | null>(null);
  const code = useStudioStore((state) => state.code);
  const selection = useStudioStore((state) => state.selection);
  const setCode = useStudioStore((state) => state.setCode);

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

    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: true,
      noSyntaxValidation: true
    });

    const model = monaco.editor.createModel(
      useStudioStore.getState().code,
      'typescript',
      monaco.Uri.parse('file:///App.tsx')
    );
    const editor = monaco.editor.create(containerRef.current, {
      model,
      theme: 'morandi-light',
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
      tabSize: 2,
      scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 }
    });

    const subscription = editor.onDidChangeModelContent(() => {
      setCode(editor.getValue());
    });
    editorRef.current = editor;

    return () => {
      subscription.dispose();
      decorationsRef.current?.clear();
      editor.dispose();
      model.dispose();
      editorRef.current = null;
    };
  }, [setCode]);

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.getValue() !== code) {
      editor.setValue(code);
    }
  }, [code]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    decorationsRef.current?.clear();
    decorationsRef.current = null;
    if (!selection) return;

    const range = new monaco.Range(
      selection.startLine,
      selection.startColumn,
      selection.endLine,
      selection.endColumn
    );
    decorationsRef.current = editor.createDecorationsCollection([
      {
        range,
        options: {
          className: 'source-selection-range',
          linesDecorationsClassName: 'source-selection-glyph',
          hoverMessage: { value: `预览选中：${selection.tag}` }
        }
      }
    ]);
    editor.revealRangeInCenter(range);
  }, [selection]);

  return (
    <section className="panel code-panel" aria-label="代码区">
      <header className="panel-header">
        <div>
          <span className="panel-kicker">SOURCE</span>
          <h2>代码</h2>
        </div>
        <span className="panel-tag">
          {selection
            ? `已定位 L${selection.startLine}–L${selection.endLine}`
            : 'App.tsx · 可编辑'}
        </span>
      </header>
      <div className="editor-container" ref={containerRef} />
      <footer className="editor-status">修改代码后，中间预览会自动重新编译</footer>
    </section>
  );
}
