import { AdapterEventTarget } from './event-target.js'

// Canvas 仍使用 wx 返回的原生对象，避免将其包装后无法传给原生绘图上下文。
const eventTargets = new WeakMap()

/**
 * 在原生 Canvas 实例上定义适配属性，避免赋值触发宿主 Node 的只读属性 setter。
 * 仅当目标实例不可扩展或属性不可配置时才会失败。
 */
function defineCanvasProperty(canvas, name, value, preserveExisting = false) {
  if (preserveExisting && name in canvas) {
    return
  }

  try {
    Object.defineProperty(canvas, name, {
      configurable: true,
      enumerable: true,
      writable: true,
      value
    })
  } catch (error) {
    if (preserveExisting && name in canvas) {
      return
    }
    throw new TypeError(`无法为微信 Canvas 安装 ${name} 兼容属性。`, { cause: error })
  }
}

/**
 * 将 WebGL 1 的 OES_vertex_array_object 方法映射到 Phaser 4 使用的 WebGL 2 名称。
 * 目标运行时没有 VAO 扩展时提供安全空实现，避免上下文初始化阶段因方法缺失崩溃。
 */
function patchWebGLVAO(gl) {
  if (!gl || typeof gl !== 'object') {
    return gl
  }

  const methods = [
    ['bindVertexArray', 'bindVertexArrayOES', () => {}],
    ['createVertexArray', 'createVertexArrayOES', () => null],
    ['deleteVertexArray', 'deleteVertexArrayOES', () => {}],
    ['isVertexArray', 'isVertexArrayOES', () => false]
  ]
  const missingMethods = methods.filter(([name]) => typeof gl[name] !== 'function')
  if (missingMethods.length === 0) {
    return gl
  }

  const extension = typeof gl.getExtension === 'function'
    ? gl.getExtension('OES_vertex_array_object')
    : null

  for (const [webgl2Name, extensionName, fallback] of missingMethods) {
    const method = typeof extension?.[extensionName] === 'function'
      ? extension[extensionName].bind(extension)
      : fallback
    try {
      Object.defineProperty(gl, webgl2Name, {
        configurable: true,
        writable: true,
        value: method
      })
    } catch (error) {
      throw new TypeError(`无法为微信 WebGL 上下文安装 ${webgl2Name} VAO 兼容方法。`, { cause: error })
    }
  }

  return gl
}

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
    const target = new AdapterEventTarget()
    eventTargets.set(canvas, target)

    // 小游戏原生 Canvas 可能继承自 Node；已有的 nodeType 等只读字段必须保留。
    for (const [name, value] of Object.entries({
      nodeType: 1,
      nodeName: 'CANVAS',
      tagName: 'CANVAS',
      type: 'canvas',
      style: {},
      className: '',
      id: '',
      parentNode: null,
      parentElement: null
    })) {
      defineCanvasProperty(canvas, name, value, true)
    }

    // 用适配器事件目标接收由 wx.onTouch* 转换得到的 DOM 风格事件。
    for (const [name, value] of Object.entries({
      addEventListener: (...args) => target.addEventListener(...args),
      removeEventListener: (...args) => target.removeEventListener(...args),
      dispatchEvent: (...args) => target.dispatchEvent(...args),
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
    })) {
      defineCanvasProperty(canvas, name, value)
    }

    // Phaser 4 会直接从 getContext 获取 GL；在返回前将 WebGL1 VAO 扩展适配为 WebGL2 方法名。
    if (typeof canvas.getContext === 'function') {
      const getContext = canvas.getContext.bind(canvas)
      defineCanvasProperty(canvas, 'getContext', (type, ...args) => {
        const context = getContext(type, ...args)
        return typeof type === 'string' && (/^webgl/i.test(type) || type === 'experimental-webgl')
          ? patchWebGLVAO(context)
          : context
      })
    }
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
