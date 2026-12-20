export const PREVIEW_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #f3f1ec;
      color: #43443f;
      font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
    }
    .user-card {
      width: min(340px, calc(100vw - 40px));
      padding: 28px;
      border: 1px solid #e0dbd1;
      border-radius: 18px;
      background: #fcfbf8;
      box-shadow: 0 12px 36px rgba(77, 73, 65, 0.08);
      text-align: center;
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
      font-weight: 600;
    }
    h1 { margin: 0 0 8px; font-size: 22px; font-weight: 600; }
    p { margin: 0 0 22px; color: #858177; font-size: 14px; line-height: 1.7; }
    .follow-button {
      padding: 10px 26px;
      border: 0;
      border-radius: 10px;
      background: #7c9cbf;
      color: white;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <main class="user-card">
    <div class="avatar">林</div>
    <h1>林小满</h1>
    <p>产品设计师 · 关注界面与交互细节</p>
    <button class="follow-button" type="button">关注</button>
  </main>
</body>
</html>`;
