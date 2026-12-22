import { AdapterElement } from './element.js'
import { AdapterEvent, AdapterEventTarget } from './event-target.js'
import { createCanvas, decorateCanvas } from './canvas.js'
import { createDocument } from './document.js'
import { AudioElement } from './audio.js'
import { XMLHttpRequestAdapter } from './xhr.js'
import { WebSocketAdapter } from './websocket.js'

export { AdapterElement, AdapterEvent, AdapterEventTarget, AudioElement, XMLHttpRequestAdapter, WebSocketAdapter }

// 部分浏览器能力在小游戏中不存在，以空操作保持 Phaser 的可选调用安全。
const noop = () => {}

/**
 * 优先读取新版视口 API；旧版微信客户端通过同步系统信息接口回退。
 * @param {object} wxApi 微信小游戏 API 对象。
 * @returns {object} 系统与屏幕信息。
 */
function getSystemInfo(wxApi) {
  return wxApi.getWindowInfo?.() || wxApi.getSystemInfoSync?.() || {}
}

/**
 * 给小游戏全局对象挂载浏览器兼容属性。
 * 赋值失败时尝试定义可配置属性，兼容部分运行环境的只读全局字段。
 */
function assignGlobal(target, key, value) {
  try {
    target[key] = value
  } catch {
    Object.defineProperty(target, key, { configurable: true, writable: true, value })
  }
}

/** 安装 getter 等属性描述符；若宿主不允许定义则退回普通赋值。 */
function installProperty(target, key, descriptor) {
  try {
    Object.defineProperty(target, key, { configurable: true, ...descriptor })
  } catch {
    assignGlobal(target, key, descriptor.value)
  }
}

/**
 * 在 Phaser 模块加载前安装小游戏所需的浏览器 API 兼容层。
 *
 * 适配器会注册微信触摸、窗口尺寸及前后台生命周期回调，并将浏览器全局对象
 * 安装到 GameGlobal（若存在）和当前全局对象上。重复调用会返回首次安装结果。
 *
 * @param {object} options.wx 可选的微信小游戏 API 对象，默认读取全局 wx。
 * @param {object} options.globalObject 可选的全局对象，便于测试和特殊打包环境注入。
 * @param {object} options.canvas 可选的游戏主 Canvas，默认读取现有全局 Canvas 或新建。
 * @returns {{window: object, document: object, canvas: object, navigator: object, wx: object}}
 * 安装后的平台对象集合。
 */
export function installAdapter(options = {}) {
  const root = options.globalObject || globalThis
  const wxApi = options.wx || root.wx
  if (!wxApi) {
    throw new Error('The WeChat Mini Game wx API is required to install this adapter.')
  }

  const runtime = root.GameGlobal || root
  if (runtime.__phaser4WechatAdapter) {
    return runtime.__phaser4WechatAdapter
  }

  // 尺寸统一保存在可变对象中，resize 回调更新后 window 尺寸 getter 会立即反映新值。
  const systemInfo = getSystemInfo(wxApi)
  const dimensions = {
    width: systemInfo.windowWidth || systemInfo.screenWidth || 375,
    height: systemInfo.windowHeight || systemInfo.screenHeight || 667,
    pixelRatio: systemInfo.pixelRatio || systemInfo.devicePixelRatio || 1
  }
  dimensions.createAudio = () => new AudioElement(wxApi)

  const gameCanvas = options.canvas || runtime.canvas || root.canvas || createCanvas(wxApi, dimensions.width, dimensions.height)
  decorateCanvas(gameCanvas, dimensions.width, dimensions.height)
  const document = createDocument(wxApi, dimensions)
  document.defaultView = runtime
  // Phaser 的默认查询通常指向小游戏画布，而其余简单节点仍由模拟 document 提供。
  document.getElementById = (id) => id === gameCanvas.id ? gameCanvas : null
  const originalQuerySelector = document.querySelector
  document.querySelector = (selector) => selector === 'canvas' || selector === `#${gameCanvas.id}`
    ? gameCanvas
    : originalQuerySelector(selector)
  document.querySelectorAll = (selector) => selector === 'canvas' ? [gameCanvas] : originalQuerySelector(selector) ? [originalQuerySelector(selector)] : []
  document.getElementsByTagName = (name) => String(name).toLowerCase() === 'canvas'
    ? [gameCanvas]
    : String(name).toLowerCase() === 'head' ? [document.head] : String(name).toLowerCase() === 'body' ? [document.body] : []
  document.documentElement.ontouchstart = null
  document.documentElement.ontouchmove = null
  document.documentElement.ontouchend = null

  // 优先沿用运行时的帧调度；缺少时以约 60Hz 定时器提供兼容回退。
  const rafHost = typeof root.requestAnimationFrame === 'function' ? root : wxApi
  const requestFrame = typeof rafHost.requestAnimationFrame === 'function'
    ? rafHost.requestAnimationFrame.bind(rafHost)
    : (callback) => root.setTimeout(() => callback(Date.now()), 16)
  const cancelFrame = typeof rafHost.cancelAnimationFrame === 'function'
    ? rafHost.cancelAnimationFrame.bind(rafHost)
    : (id) => root.clearTimeout(id)
  const navigator = {
    platform: systemInfo.platform || 'wechat',
    language: systemInfo.language || 'zh-CN',
    appVersion: systemInfo.system || '',
    userAgent: `WeChat Mini Game (${systemInfo.platform || 'unknown'}; ${systemInfo.system || ''})`,
    onLine: true,
    maxTouchPoints: 10,
    getGamepads: undefined,
    geolocation: {
      getCurrentPosition: noop,
      watchPosition: noop,
      clearWatch: noop
    },
    vibrateShort: wxApi.vibrateShort?.bind(wxApi)
  }

  // 将微信同步存储接口包装为 localStorage 的字符串键值约定。
  const localStorage = {
    get length() { return wxApi.getStorageInfoSync?.().keys.length || 0 },
    key(index) { return wxApi.getStorageInfoSync?.().keys[index] ?? null },
    getItem(key) {
      const value = wxApi.getStorageSync(key)
      return value === '' || value === undefined ? null : String(value)
    },
    setItem(key, value) { wxApi.setStorageSync(key, String(value)) },
    removeItem(key) { wxApi.removeStorageSync(key) },
    clear() { wxApi.clearStorageSync() }
  }

  const windowProperties = {
    window: runtime,
    self: runtime,
    top: runtime,
    parent: runtime,
    document,
    navigator,
    location: document.location,
    localStorage,
    canvas: gameCanvas,
    devicePixelRatio: dimensions.pixelRatio,
    screen: { width: dimensions.width, height: dimensions.height, availWidth: dimensions.width, availHeight: dimensions.height },
    innerWidth: dimensions.width,
    innerHeight: dimensions.height,
    outerWidth: dimensions.width,
    outerHeight: dimensions.height,
    orientation: systemInfo.orientation === 'landscape' ? 90 : 0,
    performance: wxApi.getPerformance?.() || root.performance || { now: () => Date.now() },
    Image: function Image() { return wxApi.createImage() },
    Audio: class Audio extends AudioElement {
      constructor(src) { super(wxApi, src) }
    },
    HTMLAudioElement: AudioElement,
    HTMLElement: AdapterElement,
    HTMLImageElement: function HTMLImageElement() { return wxApi.createImage() },
    HTMLCanvasElement: function HTMLCanvasElement() { return createCanvas(wxApi, dimensions.width, dimensions.height) },
    XMLHttpRequest: class XMLHttpRequest extends XMLHttpRequestAdapter {
      constructor() { super(wxApi) }
    },
    WebSocket: class WebSocket extends WebSocketAdapter {
      constructor(url, protocols) { super(wxApi, url, protocols) }
    },
    requestAnimationFrame: requestFrame,
    cancelAnimationFrame: cancelFrame,
    focus: noop,
    blur: noop,
    setTimeout: root.setTimeout.bind(root),
    clearTimeout: root.clearTimeout.bind(root),
    setInterval: root.setInterval.bind(root),
    clearInterval: root.clearInterval.bind(root),
    addEventListener: runtime.addEventListener?.bind(runtime) || ((...args) => windowEvents.addEventListener(...args)),
    removeEventListener: runtime.removeEventListener?.bind(runtime) || ((...args) => windowEvents.removeEventListener(...args)),
    dispatchEvent: runtime.dispatchEvent?.bind(runtime) || ((...args) => windowEvents.dispatchEvent(...args))
  }
  const windowEvents = new AdapterEventTarget()

  // 只声明 Phaser 用于能力检测的构造器标记；具体是否支持由 Phaser 实际创建上下文验证。
  if (typeof wxApi.createCanvas === 'function' || typeof wxApi.createOffscreenCanvas === 'function') {
    windowProperties.CanvasRenderingContext2D = function CanvasRenderingContext2D() {}
    windowProperties.WebGLRenderingContext = function WebGLRenderingContext() {}
  }

  for (const [key, value] of Object.entries(windowProperties)) {
    assignGlobal(runtime, key, value)
    if (root !== runtime) {
      assignGlobal(root, key, value)
    }
  }
  // 视口尺寸会改变，因此通过 getter 暴露共享状态，而不是固定安装初始数值。
  installProperty(runtime, 'innerWidth', { get: () => dimensions.width })
  installProperty(runtime, 'innerHeight', { get: () => dimensions.height })
  installProperty(runtime, 'screen', { get: () => ({ width: dimensions.width, height: dimensions.height, availWidth: dimensions.width, availHeight: dimensions.height }) })

  // wx 触摸对象已包含 touches/changedTouches；包装成 DOM 风格事件后分发给三个目标。
  for (const [name, handler] of Object.entries({
    touchstart: 'onTouchStart',
    touchmove: 'onTouchMove',
    touchend: 'onTouchEnd',
    touchcancel: 'onTouchCancel'
  })) {
    wxApi[handler]?.((source) => {
      const event = new AdapterEvent(name, {
        touches: source.touches || [],
        targetTouches: source.touches || [],
        changedTouches: source.changedTouches || [],
        timeStamp: source.timeStamp || Date.now(),
        target: gameCanvas,
        currentTarget: gameCanvas
      })
      gameCanvas.dispatchEvent(event)
      document.dispatchEvent(event)
      windowEvents.dispatchEvent(event)
    })
  }

  // 小游戏旋转或窗口变化时同步尺寸，并通知 Phaser 的 Scale Manager。
  wxApi.onWindowResize?.((result) => {
    const info = result.size || result
    dimensions.width = info.windowWidth || info.screenWidth || dimensions.width
    dimensions.height = info.windowHeight || info.screenHeight || dimensions.height
    dimensions.pixelRatio = info.pixelRatio || dimensions.pixelRatio
    const event = new AdapterEvent('resize', { size: info })
    windowEvents.dispatchEvent(event)
    document.dispatchEvent(event)
  })
  // 前后台切换对应 document 可见性及 window 焦点事件。
  wxApi.onShow?.((result) => {
    document.hidden = false
    document.visibilityState = 'visible'
    document.dispatchEvent(new AdapterEvent('visibilitychange', { detail: result }))
    windowEvents.dispatchEvent(new AdapterEvent('focus', { detail: result }))
  })
  wxApi.onHide?.((result) => {
    document.hidden = true
    document.visibilityState = 'hidden'
    document.dispatchEvent(new AdapterEvent('visibilitychange', { detail: result }))
    windowEvents.dispatchEvent(new AdapterEvent('blur', { detail: result }))
  })

  const adapter = { window: runtime, document, canvas: gameCanvas, navigator, wx: wxApi }
  runtime.__phaser4WechatAdapter = adapter
  runtime.__phaser4WechatAdapterInstalled = true
  return adapter
}

export default installAdapter
