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
  assert.equal(root.innerWidth, 400)
  assert.equal(resized, 1)
  assert.equal(adapter.window.innerWidth, 400)
  assert.equal(received.changedTouches[0].clientX, 12)
  assert.equal(received.target, adapter.canvas)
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
  request.success({ data: new ArrayBuffer(2), statusCode: 200, header: { 'content-type': 'application/octet-stream' } })

  assert.equal(xhr.readyState, XMLHttpRequestAdapter.DONE)
  assert.equal(xhr.status, 200)
  assert.equal(xhr.response.byteLength, 2)
  assert.deepEqual(events, ['load', 'loadend'])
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
