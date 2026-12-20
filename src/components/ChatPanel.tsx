export default function ChatPanel() {
  return (
    <section className="panel chat-panel" aria-label="聊天区">
      <header className="panel-header">
        <div>
          <span className="panel-kicker">CHAT</span>
          <h2>对话</h2>
        </div>
        <span className="panel-tag">等待接入 Agent</span>
      </header>

      <div className="message-list">
        <article className="message agent-message">
          <span className="message-role">Agent</span>
          <p>你好，我会在这里根据你的描述生成界面。</p>
          <p>当前是项目骨架阶段，对话生成会在后续阶段接入。</p>
        </article>
        <article className="message user-message">
          <span className="message-role">示例需求</span>
          <p>做一个用户卡片，有头像、名字和关注按钮。</p>
        </article>
        <article className="message agent-message">
          <span className="message-role">Agent</span>
          <p>点击中间预览里的元素，右侧 Monaco 会定位并高亮对应源码。</p>
        </article>
      </div>

      <div className="composer">
        <label htmlFor="prompt">描述你想创建的界面</label>
        <textarea
          id="prompt"
          rows={4}
          placeholder="对话生成将在阶段四接入"
          disabled
        />
        <button type="button" disabled>发送</button>
      </div>
    </section>
  );
}
