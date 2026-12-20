import { PREVIEW_HTML } from '../constants/preview';

export default function PreviewPanel() {
  return (
    <section className="panel preview-panel" aria-label="实时预览区">
      <header className="panel-header">
        <div>
          <span className="panel-kicker">PREVIEW</span>
          <h2>实时预览</h2>
        </div>
        <span className="panel-tag">静态 HTML · srcDoc</span>
      </header>
      <div className="preview-body">
        <iframe
          title="用户卡片静态预览"
          className="preview-frame"
          srcDoc={PREVIEW_HTML}
          sandbox="allow-scripts"
        />
      </div>
    </section>
  );
}
