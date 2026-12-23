import test from 'node:test'
import assert from 'node:assert/strict'
import { installAdapter, AdapterEventTarget, XMLHttpRequestAdapter } from '../src/index.js'

// 用可控的 wx 假对象验证适配逻辑，避免测试依赖真实微信客户端。
function createWx() {
  const callbacks = {}
  const requests = []
  const wx = {
    callbacks,
    requests,
    getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 3, platform: 'ios' }),
    createCanvas: () => ({
      width: 1,
      height: 1,
      getContext: (type) => type === '2d' || type.startsWith('webgl') || type === 'experimental-webgl'
        ? { type }
        : null
    }),
    createImage: () => ({ src: '', width: 1, height: 1 }),
    createInnerAudioContext: () => ({
      play() {},
      pause() {},
      seek() {},
      onCanplay() {},
      onPlay() {},
      onPause() {},
      onEnded() {},
      onError() {}
    }),
    getStorageInfoSync: () => ({ keys: [] }),
    getStorageSync: () => '',
    setStorageSync() {},
    removeStorageSync() {},
    clearStorageSync() {},
    request(options) {
      requests.push(options)
      return { abort() {} }
    }
  }
  for (const name of ['onTouchStart', 'onTouchMove', 'onTouchEnd', 'onTouchCancel', 'onWindowResize', 'onShow', 'onHide']) {
    wx[name] = (callback) => { callbacks[name] = callback }
  }
  return wx
}

// 提供定时器等全局能力，避免测试时修改 Node.js 进程的全局对象。
function createRoot(wx) {
  return {
    wx,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  }
}

test('安装 Phaser 全局对象并转发微信触摸事件', () => {
  const wx = createWx()
  const root = createRoot(wx)
  const adapter = installAdapter({ wx, globalObject: root })
  assert.equal(installAdapter({ wx, globalObject: root }), adapter)
  const touch = { identifier: 1, clientX: 12, clientY: 24 }
  let received
  let resized = 0

  adapter.canvas.addEventListener('touchstart', (event) => { received = event })
  root.addEventListener('resize', () => { resized += 1 })
  wx.callbacks.onTouchStart({ touches: [touch], changedTouches: [touch], timeStamp: 10 })
  wx.callbacks.onWindowResize({ size: { windowWidth: 400, windowHeight: 900 } })

  assert.equal(root.window, root)
  assert.equal(root.document, adapter.document)
  assert.equal(adapter.document.readyState, 'complete')
  assert.equal(adapter.document.elementFromPoint(12, 24), adapter.canvas)
  assert.equal(root.innerWidth, 400)
  assert.equal(resized, 1)
  assert.equal(adapter.window.innerWidth, 400)
  assert.equal(received.changedTouches[0].clientX, 12)
  assert.equal(received.target, adapter.canvas)
})

test('GameGlobal 与全局对象分离且 document 初始为空时仍安装 documentElement', () => {
  const wx = createWx()
  const runtime = {}
  const root = createRoot(wx)
  root.GameGlobal = runtime
  Object.defineProperty(root, 'document', {
    configurable: true,
    get: () => undefined
  })

  const adapter = installAdapter({ wx, globalObject: root })

  assert.equal(runtime.document, adapter.document)
  assert.equal(root.document, adapter.document)
  assert.ok(runtime.document.documentElement)
  assert.ok('ontouchstart' in runtime.document.documentElement)
})

test('装饰只读 Node Canvas 时保留原生 nodeType 并补齐事件接口', () => {
  const wx = createWx()
  wx.createCanvas = () => {
    const canvas = {
      width: 1,
      height: 1,
      getContext: () => null
    }
    Object.defineProperty(canvas, 'nodeType', {
      configurable: false,
      get: () => 1
    })
    return canvas
  }
  const adapter = installAdapter({ wx, globalObject: createRoot(wx) })
  let received = false

  adapter.canvas.addEventListener('touchstart', () => { received = true })
  adapter.canvas.dispatchEvent({ type: 'touchstart' })

  assert.equal(adapter.canvas.nodeType, 1)
  assert.equal(adapter.canvas.tagName, 'CANVAS')
  assert.equal(received, true)
})

test('安装时保留微信全局对象中不可重定义的 top 属性', () => {
  const wx = createWx()
  const root = createRoot(wx)
  const nativeTop = { hostProvided: true }
  Object.defineProperty(root, 'top', {
    configurable: false,
    get: () => nativeTop
  })

  const adapter = installAdapter({ wx, globalObject: root })

  assert.equal(root.top, nativeTop)
  assert.equal(root.document, adapter.document)
})

test('GameGlobal 的 document 只读时回退到可写的全局对象', () => {
  const wx = createWx()
  const runtime = {}
  Object.defineProperty(runtime, 'document', {
    configurable: false,
    get: () => undefined
  })
  const root = createRoot(wx)
  root.GameGlobal = runtime

  const adapter = installAdapter({ wx, globalObject: root })

  assert.equal(root.document, adapter.document)
  assert.equal(runtime.document, undefined)
})

test('document 全局属性只读但已有对象时补齐其 DOM 兼容接口', () => {
  const wx = createWx()
  const root = createRoot(wx)
  const nativeDocument = {}
  Object.defineProperty(root, 'document', {
    configurable: false,
    get: () => nativeDocument
  })

  const adapter = installAdapter({ wx, globalObject: root })

  assert.equal(adapter.document, nativeDocument)
  assert.ok(nativeDocument.documentElement)
  assert.ok('ontouchstart' in nativeDocument.documentElement)
  assert.equal(typeof nativeDocument.createElement, 'function')
})

test('devtools 中 GameGlobal 和 globalThis 的 document 只读时注入到 window', () => {
  const wx = createWx()
  wx.getSystemInfoSync = () => ({ platform: 'devtools' })
  wx.getWindowInfo = () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 3 })
  const runtime = {}
  const root = createRoot(wx)
  const windowHost = { setTimeout, clearTimeout, setInterval, clearInterval }
  root.GameGlobal = runtime
  root.window = windowHost
  for (const target of [runtime, root]) {
    Object.defineProperty(target, 'document', {
      configurable: false,
      get: () => undefined
    })
  }

  const adapter = installAdapter({ wx, globalObject: root })

  assert.equal(windowHost.document, adapter.document)
  assert.ok('ontouchstart' in windowHost.document.documentElement)
  assert.equal(adapter.window, windowHost)
})

test('WebGL1 VAO 扩展映射为 Phaser 4 的 WebGL2 方法名', () => {
  const wx = createWx()
  const calls = []
  const extension = {
    bindVertexArrayOES: (vao) => calls.push(['bind', vao]),
    createVertexArrayOES: () => 'vao',
    deleteVertexArrayOES: (vao) => calls.push(['delete', vao]),
    isVertexArrayOES: (vao) => vao === 'vao'
  }
  const gl = {
    getExtension: (name) => name === 'OES_vertex_array_object' ? extension : null
  }
  wx.createCanvas = () => ({
    width: 1,
    height: 1,
    getContext: (type) => type === 'webgl' ? gl : null
  })

  const adapter = installAdapter({ wx, globalObject: createRoot(wx) })
  const context = adapter.canvas.getContext('webgl')

  context.bindVertexArray(null)
  const vao = context.createVertexArray()
  context.deleteVertexArray(vao)
  assert.equal(context, gl)
  assert.deepEqual(calls, [['bind', null], ['delete', 'vao']])
  assert.equal(context.isVertexArray(vao), true)
})

test('缺少 WebGL VAO 扩展时仍提供可调用的安全回退方法', () => {
  const wx = createWx()
  const gl = { getExtension: () => null }
  wx.createCanvas = () => ({
    width: 1,
    height: 1,
    getContext: (type) => type === 'webgl' ? gl : null
  })

  const adapter = installAdapter({ wx, globalObject: createRoot(wx) })
  const context = adapter.canvas.getContext('webgl')

  assert.equal(context.bindVertexArray(null), undefined)
  assert.equal(context.createVertexArray(), null)
  assert.equal(context.deleteVertexArray(null), undefined)
  assert.equal(context.isVertexArray(null), false)
})

test('XHR 适配器转发请求参数和响应事件', () => {
  const wx = createWx()
  const xhr = new XMLHttpRequestAdapter(wx)
  const events = []
  xhr.open('GET', 'https://assets.example/game.json')
  xhr.responseType = 'arraybuffer'
  xhr.addEventListener('load', () => events.push('load'))
  xhr.addEventListener('loadend', () => events.push('loadend'))
  xhr.send()

  const request = wx.requests[0]
  assert.equal(request.url, 'https://assets.example/game.json')
  assert.equal(request.responseType, 'arraybuffer')
  assert.equal(request.dataType, 'other')
  request.success({ data: new ArrayBuffer(2), statusCode: 200, header: { 'content-type': 'application/octet-stream' } })

  assert.equal(xhr.readyState, XMLHttpRequestAdapter.DONE)
  assert.equal(xhr.status, 200)
  assert.equal(xhr.response.byteLength, 2)
  assert.deepEqual(events, ['load', 'loadend'])
})

test('XHR 原样转发 JSON 路径并以文本接收响应', () => {
  const wx = createWx()
  const xhr = new XMLHttpRequestAdapter(wx)
  const json = '{"layers":[{"name":"ground"}]}'
  xhr.open('GET', '/assets/maps/map1.json')
  xhr.responseType = 'text'
  xhr.send()

  const request = wx.requests[0]
  assert.equal(request.url, '/assets/maps/map1.json')
  assert.equal(request.dataType, 'text')
  assert.equal(request.responseType, 'text')
  request.success({ data: json, statusCode: 200, header: { 'content-type': 'application/json' } })
  assert.equal(xhr.responseText, json)
  assert.equal(JSON.parse(xhr.responseText).layers[0].name, 'ground')
})

test('XHR 拒绝对象 URL，避免请求到 [object Object]', () => {
  const xhr = new XMLHttpRequestAdapter(createWx())
  assert.throws(() => xhr.open('GET', { url: 'assets/maps/map1.json' }), /URL must be a string/)
})

test('XHR 取消请求后不会重复派发结束事件', () => {
  const wx = createWx()
  const xhr = new XMLHttpRequestAdapter(wx)
  const events = []
  xhr.open('GET', '/slow')
  xhr.addEventListener('abort', () => events.push('abort'))
  xhr.addEventListener('loadend', () => events.push('loadend'))
  xhr.send()
  xhr.abort()
  wx.requests[0].fail({ errMsg: 'request:fail abort' })

  assert.deepEqual(events, ['abort', 'loadend'])
  assert.equal(xhr.readyState, XMLHttpRequestAdapter.UNSENT)
})

test('事件目标支持 once 监听器和监听器移除', () => {
  const target = new AdapterEventTarget()
  let count = 0
  const listener = () => { count += 1 }
  target.addEventListener('ready', listener, { once: true })
  target.dispatchEvent({ type: 'ready' })
  target.dispatchEvent({ type: 'ready' })
  target.addEventListener('ready', listener)
  target.removeEventListener('ready', listener)
  target.dispatchEvent({ type: 'ready' })
  assert.equal(count, 1)
})

test('缺少 wx API 时安装会给出明确错误', () => {
  assert.throws(
    () => installAdapter({ globalObject: {} }),
    /wx API is required/
  )
})
