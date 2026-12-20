export const DEFAULT_COMPONENT_CODE = `import React, { useState } from 'react';

const styles = \`
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: grid;
    place-items: center;
    background: #f3f1ec;
    font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  }
  .user-card {
    width: 320px;
    padding: 28px;
    border: 1px solid #e0dbd1;
    border-radius: 18px;
    background: #fcfbf8;
    text-align: center;
    color: #43443f;
  }
  .avatar {
    width: 72px;
    height: 72px;
    margin: 0 auto 16px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: #dfe8e2;
    color: #607a68;
    font-size: 28px;
  }
  .follow-button {
    padding: 10px 26px;
    border: 0;
    border-radius: 10px;
    background: #7c9cbf;
    color: white;
    cursor: pointer;
  }
\`;

export default function App() {
  const [following, setFollowing] = useState(false);

  return (
    <>
      <style>{styles}</style>
      <main className="user-card">
        <div className="avatar">林</div>
        <h1>林小满</h1>
        <p>产品设计师 · 关注界面与交互细节</p>
        <button
          className="follow-button"
          type="button"
          onClick={() => setFollowing((value) => !value)}
        >
          {following ? '已关注' : '关注'}
        </button>
      </main>
    </>
  );
}
`;
