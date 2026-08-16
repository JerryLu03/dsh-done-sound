/**
 * dsh-done-sound — 构建脚本
 *
 * 与社区 dsh-notification 同款方案：
 * - host 端：单文件 ESM（Node），external 掉所有 @deepseek-ai/* 与 cordis
 *   （宿主在运行时提供；类型用 type-only import，编译后消失，零运行时依赖）；
 * - client 端：单文件 CJS（浏览器），包在 __ModuleLoader__ 手shake 里，
 *   @deepseek-ai/*、react 全家保持 external（宿主提供）；
 * - zod 是唯一运行时依赖，被打包进两个产物。
 *
 * 产出：lib/index.js（host）+ lib/client.js（client）
 */
import { build } from 'esbuild'
import { mkdirSync } from 'node:fs'

mkdirSync('lib', { recursive: true })

const dshExternal = ['@deepseek-ai/cordis', '@deepseek-ai/dsh-*']

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'lib/index.js',
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: ['node22'],
  sourcemap: true,
  external: dshExternal,
  logLevel: 'info',
})

await build({
  entryPoints: ['src/client/index.tsx'],
  outfile: 'lib/client.js',
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: ['es2022'],
  sourcemap: true,
  jsx: 'automatic',
  external: [...dshExternal, 'react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'scheduler'],
  banner: {
    js: "window.__ModuleLoader__.load({ id: 'dsh-done-sound', factory: (require) => { var module = { exports: {} }; var exports = module.exports;",
  },
  footer: {
    js: 'return module.exports; } });',
  },
  logLevel: 'info',
})

console.log('build done: lib/index.js + lib/client.js')
