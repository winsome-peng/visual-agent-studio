import { useEffect, useRef, useState } from 'react';
import { useStudioStore } from '../store/studio';
import { compileReactComponent } from '../preview/compiler';
import { buildPreviewDocument } from '../preview/document';
import { parseSourceSelection } from '../preview/source-selection';

export default function PreviewPanel() {
  const code = useStudioStore((state) => state.code);
  const setSelection = useStudioStore((state) => state.setSelection);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [srcDoc, setSrcDoc] = useState('');
  const [error, setError] = useState('');
  const [compiling, setCompiling] = useState(true);

  useEffect(() => {
    let active = true;
    setCompiling(true);

    compileReactComponent(code)
      .then((compiledCode) => {
        if (!active) return;
        setSrcDoc(buildPreviewDocument(compiledCode));
        setError('');
        setCompiling(false);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        // 输入过程中语法可能暂时不完整，保留上一版预览并展示编译错误。
        setError(reason instanceof Error ? reason.message : String(reason));
        setCompiling(false);
      });

    return () => {
      active = false;
    };
  }, [code]);

  useEffect(() => {
    setSelection(null);
  }, [code, setSelection]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const message = event.data as { source?: string; type?: string };
      if (!message || message.source !== 'vas-preview') return;

      if (message.type === 'blank') {
        setSelection(null);
        return;
      }
      if (message.type === 'select') {
        setSelection(parseSourceSelection(message));
      }
    }

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [setSelection]);

  return (
    <section className="panel preview-panel" aria-label="实时预览区">
      <header className="panel-header">
        <div>
          <span className="panel-kicker">PREVIEW</span>
          <h2>实时预览</h2>
        </div>
        <span className={`panel-tag ${error ? 'is-error' : ''}`}>
          {compiling ? '编译中…' : error ? '编译失败' : '已与代码同步'}
        </span>
      </header>
      <div className="preview-body">
        {!srcDoc && <div className="preview-loading">正在初始化浏览器编译器…</div>}
        <iframe
          ref={iframeRef}
          title="React 组件实时预览"
          className="preview-frame"
          srcDoc={srcDoc}
          sandbox="allow-scripts"
        />
        {error && <pre className="compile-error">{error}</pre>}
      </div>
    </section>
  );
}
