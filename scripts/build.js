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

// ESM 使用开发者工具常见的 .js 后缀，CommonJS 使用 .cjs 避免与 ESM 混淆。
await Promise.all([
  build({
    ...commonOptions,
    format: 'esm'
  }),
  build({
    ...commonOptions,
    format: 'cjs',
    outExtension: { '.js': '.cjs' }
  })
])
