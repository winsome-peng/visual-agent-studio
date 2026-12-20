import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import monacoEditorPluginImport from 'vite-plugin-monaco-editor';

// 该插件是 CommonJS 包，经 Vite 配置转译后函数位于 default.default。
const monacoEditorPlugin = (
  monacoEditorPluginImport as unknown as { default: typeof monacoEditorPluginImport }
).default;

export default defineConfig({
  // GitHub Pages 部署在仓库子路径下，资源使用相对路径。
  base: './',
  plugins: [
    react(),
    monacoEditorPlugin({
      languageWorkers: ['editorWorkerService', 'html', 'css', 'json', 'typescript']
    })
  ],
  server: {
    port: 5173,
    open: false,
    proxy: {
      '/api': { target: 'http://localhost:8787', changeOrigin: true }
    }
  }
});
