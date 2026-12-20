import { initialize, transform } from 'esbuild-wasm';
import * as Babel from '@babel/standalone';
import wasmURL from 'esbuild-wasm/esbuild.wasm?url';
import { injectSourceAttributes } from './babel-source-plugin';

let initialization: Promise<void> | null = null;

function ready() {
  if (!initialization) {
    initialization = initialize({ wasmURL, worker: false });
  }
  return initialization;
}

/** Babel 注入原始 JSX 位置，再由 esbuild-wasm 编译为可执行 JS。 */
export async function compileReactComponent(source: string) {
  const mapped = Babel.transform(source, {
    filename: 'App.tsx',
    sourceType: 'module',
    configFile: false,
    parserOpts: { plugins: ['jsx', 'typescript'] },
    plugins: [injectSourceAttributes]
  });
  if (!mapped?.code) throw new Error('Babel 未能生成代码');

  await ready();
  const result = await transform(mapped.code, {
    loader: 'tsx',
    jsx: 'transform',
    jsxFactory: 'React.createElement',
    jsxFragment: 'React.Fragment',
    format: 'cjs',
    target: 'es2020',
    sourcefile: 'App.tsx',
    sourcemap: 'inline'
  });
  return result.code;
}
