import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

const outputDirectory = new URL('../public/vendor/', import.meta.url);
await mkdir(outputDirectory, { recursive: true });

await build({
  stdin: {
    contents: `
      import * as React from 'react';
      import { createRoot } from 'react-dom/client';
      globalThis.React = React;
      globalThis.ReactDOM = { createRoot };
    `,
    resolveDir: process.cwd(),
    sourcefile: 'preview-runtime.tsx',
    loader: 'tsx'
  },
  outfile: 'public/vendor/react-runtime.js',
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'silent'
});

console.log('React 预览运行时已生成：public/vendor/react-runtime.js');
