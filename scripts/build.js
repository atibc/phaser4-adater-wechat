import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const commonOptions = {
  absWorkingDir: projectRoot,
  entryPoints: {
    index: 'src/index.js',
    auto: 'src/auto.js'
  },
  bundle: true,
  outdir: 'dist',
  platform: 'neutral',
  target: ['es2018']
}

// 分别生成 ESM 和 CommonJS，供微信开发者工具按 import / require 入口选择。
await Promise.all([
  build({
    ...commonOptions,
    format: 'esm',
    outExtension: { '.js': '.mjs' }
  }),
  build({
    ...commonOptions,
    format: 'cjs',
    outExtension: { '.js': '.cjs' }
  })
])
