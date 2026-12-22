import { AdapterEventTarget } from './event-target.js'

// Canvas 仍使用 wx 返回的原生对象，避免将其包装后无法传给原生绘图上下文。
const eventTargets = new WeakMap()

/**
 * 为微信原生 Canvas 补充 Phaser 所需的类 DOM 属性和事件接口。
 * 事件监听器单独存放，避免替换原生 Canvas 的原型或上下文实现。
 * @param {object} canvas wx.createCanvas 返回的原生对象。
 * @param {number} width 视口宽度，用作边界尺寸的回退值。
 * @param {number} height 视口高度，用作边界尺寸的回退值。
 * @returns {object} 已补充 DOM 兼容字段的原生 Canvas。
 */
export function decorateCanvas(canvas, width, height) {
  if (!canvas || (typeof canvas !== 'object' && typeof canvas !== 'function')) {
    throw new TypeError('wx.createCanvas() must return a canvas object.')
  }

  if (!eventTargets.has(canvas)) {
    eventTargets.set(canvas, new AdapterEventTarget())
    // 仅首次装饰时绑定事件方法，后续调用保留同一监听器列表。
    Object.assign(canvas, {
      nodeType: 1,
      nodeName: 'CANVAS',
      tagName: 'CANVAS',
      type: 'canvas',
      style: canvas.style || {},
      className: '',
      id: '',
      parentNode: null,
      parentElement: null,
      addEventListener: (...args) => eventTargets.get(canvas).addEventListener(...args),
      removeEventListener: (...args) => eventTargets.get(canvas).removeEventListener(...args),
      dispatchEvent: (...args) => eventTargets.get(canvas).dispatchEvent(...args),
      getBoundingClientRect: () => ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        width: canvas.clientWidth || canvas.width || width,
        height: canvas.clientHeight || canvas.height || height,
        right: canvas.clientWidth || canvas.width || width,
        bottom: canvas.clientHeight || canvas.height || height
      }),
      setAttribute(name, value) { this[name] = String(value) },
      getAttribute(name) { return this[name] ?? null }
    })
  }

  return canvas
}

/**
 * 创建独立 Canvas，并设置初始缓冲区尺寸。
 * 优先使用小游戏主 Canvas API；只有该 API 不可用时才尝试 OffscreenCanvas。
 * @param {object} wxApi 微信小游戏 API 对象。
 * @param {number} width Canvas 缓冲区宽度。
 * @param {number} height Canvas 缓冲区高度。
 * @param {boolean} preferOffscreen 是否允许回退到 OffscreenCanvas。
 * @returns {object} 可由 Phaser Canvas 池直接使用的 Canvas 对象。
 */
export function createCanvas(wxApi, width, height, preferOffscreen = true) {
  let canvas = wxApi.createCanvas?.()
  if (!canvas && preferOffscreen && typeof wxApi.createOffscreenCanvas === 'function') {
    canvas = wxApi.createOffscreenCanvas({ width, height })
  }
  if (!canvas) {
    throw new Error('The WeChat runtime does not provide a canvas creation API.')
  }
  canvas.width = width
  canvas.height = height
  return decorateCanvas(canvas, width, height)
}
