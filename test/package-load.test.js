import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import * as esmAdapter from 'phaser4-adapter-wechat'

const require = createRequire(import.meta.url)
const commonJsAdapter = require('phaser4-adapter-wechat')

test('ESM 构建产物可导入并公开安装方法', () => {
  assert.equal(typeof esmAdapter.installAdapter, 'function')
  assert.equal(typeof esmAdapter.default, 'function')
  assert.match(import.meta.resolve('phaser4-adapter-wechat'), /index\.js$/)
})

test('CommonJS 构建产物可通过 require 加载', () => {
  assert.equal(typeof commonJsAdapter.installAdapter, 'function')
  assert.equal(typeof commonJsAdapter.default, 'function')
  assert.match(require.resolve('phaser4-adapter-wechat'), /index\.cjs$/)
})

test('自动安装子路径分别解析到 ESM 和 CommonJS 构建产物', () => {
  assert.match(import.meta.resolve('phaser4-adapter-wechat/auto'), /auto\.js$/)
  assert.match(require.resolve('phaser4-adapter-wechat/auto'), /auto\.cjs$/)
})
