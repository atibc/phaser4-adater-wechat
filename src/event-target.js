/**
 * 适配器使用的基础事件对象，提供 Phaser 输入系统常用的事件字段和控制方法。
 * 它不具备浏览器事件的完整冒泡、捕获及默认行为模型。
 */
export class AdapterEvent {
  constructor(type, properties = {}) {
    this.type = type
    this.timeStamp = Date.now()
    this.defaultPrevented = false
    this.cancelBubble = false
    Object.assign(this, properties)
  }

  /** 标记默认行为已取消，供调用方读取 defaultPrevented。 */
  preventDefault() {
    this.defaultPrevented = true
  }

  /** 设置取消冒泡标记；适配器不实现 DOM 树上的自动事件传播。 */
  stopPropagation() {
    this.cancelBubble = true
  }
}

/**
 * 为 canvas、document 和模拟 DOM 元素提供事件订阅能力。
 * 支持函数监听器、handleEvent 对象和 once 选项。
 */
export class AdapterEventTarget {
  constructor() {
    this._listeners = new Map()
  }

  /**
   * 注册事件监听器。同一类型下重复注册同一监听器不会重复保存。
   * @param {string} type 事件类型。
   * @param {Function|{handleEvent: Function}} listener 事件监听器。
   * @param {boolean|object} options 布尔值或包含 once 属性的选项。
   */
  addEventListener(type, listener, options = {}) {
    if (typeof listener !== 'function' && typeof listener?.handleEvent !== 'function') {
      return
    }

    const listeners = this._listeners.get(type) || []
    if (!listeners.some((item) => item.listener === listener)) {
      listeners.push({ listener, once: options === true || options?.once === true })
      this._listeners.set(type, listeners)
    }
  }

  /** 移除指定类型下与传入引用相同的监听器。 */
  removeEventListener(type, listener) {
    const listeners = this._listeners.get(type)
    if (!listeners) {
      return
    }

    this._listeners.set(type, listeners.filter((item) => item.listener !== listener))
  }

  /**
   * 先调用 on<事件名> 属性处理器，再按注册顺序调用监听器快照。
   * 使用快照可避免监听器在分发期间增删时跳过后续监听器。
   * @param {AdapterEvent|object} event 至少包含字符串 type 的事件对象。
   * @returns {boolean} 若事件未调用 preventDefault 则返回 true。
   */
  dispatchEvent(event) {
    if (!event || typeof event.type !== 'string') {
      throw new TypeError('Event must have a string type.')
    }

    if (!event.target) {
      event.target = this
    }
    event.currentTarget = this

    const propertyHandler = this[`on${event.type}`]
    if (typeof propertyHandler === 'function') {
      propertyHandler.call(this, event)
    }

    const listeners = this._listeners.get(event.type) || []
    for (const entry of [...listeners]) {
      if (entry.once) {
        this.removeEventListener(event.type, entry.listener)
      }
      if (typeof entry.listener === 'function') {
        entry.listener.call(this, event)
      } else {
        entry.listener.handleEvent(event)
      }
    }
    return !event.defaultPrevented
  }
}
