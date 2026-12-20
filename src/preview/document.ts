import { INSPECTOR_SCRIPT, INSPECTOR_STYLES } from './inspector';

/**
 * iframe 用 srcDoc 渲染，文档地址是 about:srcdoc，相对路径的基准 URL 依赖浏览器实现。
 * 这里按当前页面地址解析成绝对地址，本地根路径和 Pages 子路径都能加载到运行时。
 */
function runtimeScriptURL() {
  return new URL(`${import.meta.env.BASE_URL}vendor/react-runtime.js`, window.location.href).href;
}

/** 把编译后的 JS、React 运行时和挂载逻辑拼成 iframe 文档。 */
export function buildPreviewDocument(compiledCode: string) {
  // 防止组件源码中的 </script> 提前结束宿主脚本。
  const serializedCode = JSON.stringify(compiledCode).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>React Preview</title>
  <style>
    #preview-error {
      display: none;
      margin: 16px;
      padding: 14px;
      border: 1px solid #d9b7b2;
      border-radius: 10px;
      background: #f8ecea;
      color: #895953;
      font: 12px/1.6 monospace;
      white-space: pre-wrap;
    }
    ${INSPECTOR_STYLES}
  </style>
</head>
<body>
  <div id="root"></div>
  <pre id="preview-error"></pre>
  <script>${INSPECTOR_SCRIPT}</script>
  <script src="${runtimeScriptURL()}"></script>
  <script>
    (function () {
      function showError(error) {
        var box = document.getElementById('preview-error');
        box.style.display = 'block';
        box.textContent = error && error.stack ? error.stack : String(error);
      }

      window.addEventListener('error', function (event) {
        showError(event.error || event.message);
      });

      try {
        if (!window.React || !window.ReactDOM) {
          throw new Error('React 预览运行时加载失败，请检查 vendor/react-runtime.js 是否能访问');
        }

        var module = { exports: {} };
        var requireModule = function (id) {
          if (id === 'react') return window.React;
          if (id === 'react-dom' || id === 'react-dom/client') return window.ReactDOM;
          throw new Error('预览暂不支持依赖：' + id);
        };
        var execute = new Function('React', 'ReactDOM', 'module', 'exports', 'require', ${serializedCode});
        execute(window.React, window.ReactDOM, module, module.exports, requireModule);

        var Component = module.exports.default || module.exports;
        if (typeof Component !== 'function') {
          throw new Error('App.tsx 需要 default export 一个 React 组件');
        }
        window.ReactDOM.createRoot(document.getElementById('root')).render(
          window.React.createElement(Component)
        );
      } catch (error) {
        showError(error);
      }
    })();
  </script>
</body>
</html>`;
}
