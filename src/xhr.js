import { AdapterEvent, AdapterEventTarget } from './event-target.js'

/**
 * 基于 wx.request 实现 Phaser 资源加载器需要的异步 XMLHttpRequest 子集。
 * 不支持同步请求；事件顺序和状态变化尽量遵循浏览器 XHR 约定。
 */
export class XMLHttpRequestAdapter extends AdapterEventTarget {
  static UNSENT = 0
  static OPENED = 1
  static HEADERS_RECEIVED = 2
  static LOADING = 3
  static DONE = 4

  constructor(wxApi) {
    super()
    this._wx = wxApi
    this._headers = {}
    this._responseHeaders = {}
    this._task = null
    this._finished = false
    this.readyState = XMLHttpRequestAdapter.UNSENT
    this.response = null
    this.responseText = ''
    this.responseType = ''
    this.status = 0
    this.statusText = ''
    this.timeout = 0
    this.withCredentials = false
    this.upload = new AdapterEventTarget()
  }

  /**
   * 配置请求方法和地址，并进入 OPENED 状态。
   * 微信小游戏只支持异步网络请求，因此明确拒绝 async=false。
   */
  open(method, url, async = true) {
    if (async === false) {
      throw new Error('Synchronous requests are not supported by WeChat Mini Game.')
    }
    if (typeof url !== 'string') {
      throw new TypeError(`XMLHttpRequest URL must be a string; received ${Object.prototype.toString.call(url)}.`)
    }
    this._method = method
    this._url = url
    this._headers = { 'content-type': 'application/x-www-form-urlencoded' }
    this._finished = false
    this.response = null
    this.responseText = ''
    this.status = 0
    this.statusText = ''
    this._setReadyState(XMLHttpRequestAdapter.OPENED)
  }

  /** 设置发送请求的 HTTP 首部；仅允许在 open 后、send 前调用。 */
  setRequestHeader(name, value) {
    if (this.readyState !== XMLHttpRequestAdapter.OPENED) {
      throw new Error('Request headers can only be set after open().')
    }
    this._headers[name] = value
  }

  /** 按大小写不敏感的首部名称读取响应首部。 */
  getResponseHeader(name) {
    const key = Object.keys(this._responseHeaders).find((header) => header.toLowerCase() === name.toLowerCase())
    return key ? this._responseHeaders[key] : null
  }

  /** 将响应首部格式化为标准 XHR 使用的多行文本。 */
  getAllResponseHeaders() {
    return Object.entries(this._responseHeaders).map(([key, value]) => `${key}: ${value}`).join('\r\n')
  }

  /**
   * 通过 wx.request 发起请求，并将平台 success/fail 回调转换为 XHR 状态及事件。
   * ArrayBuffer 响应使用微信支持的 arraybuffer 类型，其余请求按文本接收。
   */
  send(data = null) {
    if (this.readyState !== XMLHttpRequestAdapter.OPENED) {
      throw new Error("Failed to execute 'send': request must be OPENED.")
    }

    this._finished = false
    this.dispatchEvent(new AdapterEvent('loadstart'))
    this._task = this._wx.request({
      url: this._url,
      method: this._method,
      data,
      header: this._headers,
      // wx.request 默认可能尝试 JSON 解析；XHR 需要保留文本响应供 Phaser 解析。
      dataType: this.responseType === 'arraybuffer' ? 'other' : 'text',
      responseType: this.responseType === 'arraybuffer' ? 'arraybuffer' : 'text',
      timeout: this.timeout || undefined,
      success: (result) => {
        // abort 或另一个已完成回调之后到达的回调不应再次完成请求。
        if (this._finished) {
          return
        }
        this._finished = true
        this.status = result.statusCode
        this.statusText = result.errMsg || ''
        this._responseHeaders = result.header || {}
        this._setReadyState(XMLHttpRequestAdapter.HEADERS_RECEIVED)
        this._setReadyState(XMLHttpRequestAdapter.LOADING)
        this.response = result.data
        this.responseText = typeof result.data === 'string'
          ? result.data
          : result.data instanceof ArrayBuffer
            ? ''
            : JSON.stringify(result.data)
        this._setReadyState(XMLHttpRequestAdapter.DONE)
        this.dispatchEvent(new AdapterEvent('load'))
        this.dispatchEvent(new AdapterEvent('loadend'))
      },
      fail: (error) => {
        if (this._finished) {
          return
        }
        this._finished = true
        const message = error?.errMsg || ''
        const type = /abort/i.test(message) ? 'abort' : /timeout/i.test(message) ? 'timeout' : 'error'
        this._setReadyState(XMLHttpRequestAdapter.DONE)
        this.dispatchEvent(new AdapterEvent(type, { error }))
        this.dispatchEvent(new AdapterEvent('loadend'))
      }
    })
  }

  /** 取消未完成请求，并阻止随后到达的平台回调重复派发结束事件。 */
  abort() {
    if (this.readyState === XMLHttpRequestAdapter.UNSENT || this.readyState === XMLHttpRequestAdapter.DONE) {
      return
    }
    this._task?.abort?.()
    this._finished = true
    this._setReadyState(XMLHttpRequestAdapter.UNSENT)
    this.dispatchEvent(new AdapterEvent('abort'))
    this.dispatchEvent(new AdapterEvent('loadend'))
  }

  /** 更新 readyState 并同步触发 readystatechange。 */
  _setReadyState(state) {
    this.readyState = state
    this.dispatchEvent(new AdapterEvent('readystatechange'))
  }
}
