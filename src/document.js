import { AdapterElement } from './element.js'
import { AdapterEvent, AdapterEventTarget } from './event-target.js'
import { createCanvas } from './canvas.js'

/**
 * 构造 Phaser 初始化和资源加载阶段需要的 document 兼容对象。
 * 查询和节点操作仅覆盖小游戏中常见的简单用法，不提供完整 CSS/DOM 语义。
 * @param {object} wxApi 微信小游戏 API 对象。
 * @param {object} dimensions 当前视口尺寸及音频元素工厂。
 * @returns {AdapterEventTarget & object} 模拟 document 对象。
 */
export function createDocument(wxApi, dimensions) {
  const document = new AdapterEventTarget()
  document.readyState = 'complete'
  document.visibilityState = 'visible'
  document.hidden = false
  document.location = { href: 'game.js', reload() {} }
  document.documentElement = new AdapterElement('html')
  document.head = new AdapterElement('head')
  document.body = new AdapterElement('body')
  document.documentElement.appendChild(document.head)
  document.documentElement.appendChild(document.body)

  // Phaser 的 Canvas 池通过 createElement 创建离屏或纹理 Canvas。
  document.createElement = (tagName) => {
    switch (String(tagName).toLowerCase()) {
      case 'canvas':
        return createCanvas(wxApi, dimensions.width, dimensions.height)
      case 'img':
      case 'image':
        return wxApi.createImage()
      case 'audio':
        return dimensions.createAudio()
      default:
        return new AdapterElement(tagName)
    }
  }
  // SVG 与文本节点只提供最小结构；小游戏环境没有可供这些节点渲染的浏览器 DOM。
  document.createElementNS = (_namespace, tagName) => document.createElement(tagName)
  document.createTextNode = (text) => {
    const node = { nodeType: 3, nodeName: '#text', textContent: String(text), parentNode: null }
    return node
  }
  document.getElementById = (id) => findElement(document.documentElement, (node) => node.id === id)
  document.getElementsByTagName = (name) => {
    const results = []
    walk(document.documentElement, (node) => {
      if (node.tagName?.toLowerCase() === String(name).toLowerCase()) {
        results.push(node)
      }
    })
    return results
  }
  document.getElementsByName = (name) => {
    const results = []
    walk(document.documentElement, (node) => {
      if (node.getAttribute?.('name') === name) {
        results.push(node)
      }
    })
    return results
  }
  document.querySelector = (selector) => document.querySelectorAll(selector)[0] || null
  document.querySelectorAll = (selector) => {
    const match = selector.match(/^#([\w-]+)$/)
    if (match) {
      const element = document.getElementById(match[1])
      return element ? [element] : []
    }
    return document.getElementsByTagName(selector)
  }
  document.createEvent = (type) => new AdapterEvent(type)
  document.hasFocus = () => true
  return document
}

/** 深度遍历模拟节点树，并对每个后代执行回调。 */
function walk(root, visit) {
  for (const child of root.children || []) {
    visit(child)
    walk(child, visit)
  }
}

/** 在 documentElement 的后代中查找首个符合条件的节点。 */
function findElement(root, predicate) {
  let found = null
  walk(root, (node) => {
    if (!found && predicate(node)) {
      found = node
    }
  })
  return found
}
