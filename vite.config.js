import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

/**
 * 组件使用 template 字符串（不引入 .vue 编译），
 * 因此必须把 vue 指向「带运行时编译器」的构建。
 */
export default defineConfig({
  // GitHub Pages 常部署在 /<repo>/ 子路径，相对路径最稳妥
  base: './',
  resolve: {
    alias: {
      vue: fileURLToPath(new URL('./node_modules/vue/dist/vue.esm-bundler.js', import.meta.url))
    }
  },
  define: {
    // 消除 esm-bundler 构建的特性开关提示
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false'
  },
  server: {
    port: 5173,
    open: false,
    // 本地模型代理（npm run server），避免浏览器直接接触 API Key
    proxy: {
      '/api': { target: 'http://localhost:8787', changeOrigin: true }
    }
  }
});
