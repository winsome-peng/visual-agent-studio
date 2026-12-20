import ChatPanel from './components/ChatPanel';
import PreviewPanel from './components/PreviewPanel';
import CodePanel from './components/CodePanel';

export default function App() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <strong>Visual Agent Studio</strong>
            <span>可视化编程 Agent</span>
          </div>
        </div>
        <div className="topbar-meta">
          <span className="stage-badge">P0 · 阶段三</span>
          <span className="runtime-badge">React + TypeScript</span>
          <span className="status-badge"><i />点选源码映射已启用</span>
        </div>
      </header>

      <main className="workspace">
        <ChatPanel />
        <PreviewPanel />
        <CodePanel />
      </main>
    </div>
  );
}
