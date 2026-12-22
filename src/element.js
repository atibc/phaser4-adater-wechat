import { AdapterEventTarget } from './event-target.js'

/**
 * 仅在内存中模拟 DOM 节点关系的元素类。
 * Phaser 的 Canvas 池、布局和资源检测会访问这些基础字段和方法。
 */
export class AdapterElement extends AdapterEventTarget {
  constructor(tagName = 'div') {
    super()
    // 这里的子节点列表不负责排版或渲染，只用于满足 DOM 结构查询。
    this.nodeType = 1
    this.tagName = tagName.toUpperCase()
    this.nodeName = this.tagName
    this.style = { cssText: '' }
    this.children = []
    this.childNodes = this.children
    this.parentNode = null
    this.parentElement = null
    this.attributes = Object.create(null)
    this.className = ''
    this.id = ''
    this.innerHTML = ''
    this.textContent = ''
  }

  /**
   * 将节点挂载到当前元素，并尽可能从原父节点移除。
   * @param {object} child 要挂载的对象。
   * @returns {object} 挂载后的对象。
   */
  appendChild(child) {
    if (!child || typeof child !== 'object') {
      throw new TypeError('The child must be an object.')
    }
    child.parentNode?.removeChild?.(child)
    child.parentNode = this
    child.parentElement = this
    this.children.push(child)
    return child
  }

  /**
   * 在现有子节点前插入节点；reference 为空时追加到末尾。
   * @param {object} child 要插入的对象。
   * @param {?object} reference 插入位置的子节点。
   * @returns {object} 插入后的对象。
   */
  insertBefore(child, reference) {
    if (!reference) {
      return this.appendChild(child)
    }
    const index = this.children.indexOf(reference)
    if (index === -1) {
      throw new Error('The reference node is not a child of this element.')
    }
    child.parentNode?.removeChild?.(child)
    child.parentNode = this
    child.parentElement = this
    this.children.splice(index, 0, child)
    return child
  }

  /**
   * 移除直接子节点，并清空其父级引用。
   * @param {object} child 要移除的对象。
   * @returns {object} 被移除的对象。
   */
  removeChild(child) {
    const index = this.children.indexOf(child)
    if (index === -1) {
      throw new Error('The node to be removed is not a child of this element.')
    }
    this.children.splice(index, 1)
    child.parentNode = null
    child.parentElement = null
    return child
  }

  /** 保存字符串化属性值，并同步到实例字段以兼容常见旧式 DOM 读取。 */
  setAttribute(name, value) {
    this.attributes[name] = String(value)
    this[name] = String(value)
  }

  /** 读取通过 setAttribute 保存的值；属性不存在时遵循 DOM 约定返回 null。 */
  getAttribute(name) {
    return Object.hasOwn(this.attributes, name) ? this.attributes[name] : null
  }

  /** 清理属性记录及对应实例字段。 */
  removeAttribute(name) {
    delete this.attributes[name]
    delete this[name]
  }

  /**
   * 返回输入映射所需的矩形数据。
   * 模拟元素没有浏览器布局，尺寸由 style 或元素自身的宽高字段提供。
   */
  getBoundingClientRect() {
    const width = Number.parseFloat(this.style.width) || this.width || 0
    const height = Number.parseFloat(this.style.height) || this.height || 0
    return { x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height }
  }

  // 小游戏没有 DOM 焦点系统；保留空方法以兼容 Phaser 的可选调用。
  focus() {}
  blur() {}
}
