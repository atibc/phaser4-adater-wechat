/**
 * 将 wx.connectSocket 的 SocketTask 转换为 Phaser 使用的 WebSocket 接口。
 * 采用浏览器 WebSocket 的数值状态常量，并通过 on* 属性转发平台事件。
 */
export class WebSocketAdapter {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3

  constructor(wxApi, url, protocols = []) {
    if (typeof url !== 'string' || !/^wss?:\/\//i.test(url)) {
      throw new TypeError(`Invalid WebSocket URL: ${url}`)
    }
    this._wx = wxApi
    this.url = url
    this.protocol = ''
    this.extensions = ''
    this.binaryType = 'arraybuffer'
    this.bufferedAmount = 0
    this.readyState = WebSocketAdapter.CONNECTING
    this.onopen = null
    this.onmessage = null
    this.onerror = null
    this.onclose = null

    // 微信通过 SocketTask 提供连接；连接状态及回调由下方监听器维护。
    this._task = wxApi.connectSocket({
      url,
      protocols: Array.isArray(protocols) ? protocols : [protocols]
    })
    this._task.onOpen((event) => {
      this.readyState = WebSocketAdapter.OPEN
      this.onopen?.(event)
    })
    this._task.onMessage((event) => this.onmessage?.(event))
    this._task.onError((event) => this.onerror?.(event))
    this._task.onClose((event) => {
      this.readyState = WebSocketAdapter.CLOSED
      this.onclose?.(event)
    })
  }

  /** 仅允许在连接打开后发送数据，由微信平台负责实际传输。 */
  send(data) {
    if (this.readyState !== WebSocketAdapter.OPEN) {
      throw new Error('WebSocket is not open.')
    }
    this._task.send({ data })
  }

  /** 开始关闭连接；最终 CLOSED 状态由平台的 onClose 回调设置。 */
  close(code, reason) {
    if (this.readyState === WebSocketAdapter.CLOSED) {
      return
    }
    this.readyState = WebSocketAdapter.CLOSING
    this._task.close({ code, reason })
  }
}
