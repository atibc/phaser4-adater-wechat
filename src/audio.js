import { AdapterElement } from './element.js'
import { AdapterEvent } from './event-target.js'

/**
 * 将小游戏 InnerAudioContext 包装成 Phaser HTML5 Audio 路径可使用的元素。
 * 浏览器音频事件由微信音频上下文回调转换并派发为适配器事件。
 */
export class AudioElement extends AdapterElement {
  constructor(wxApi, src = '') {
    super('audio')
    this._wx = wxApi
    this.HAVE_NOTHING = 0
    this.HAVE_METADATA = 1
    this.HAVE_CURRENT_DATA = 2
    this.HAVE_FUTURE_DATA = 3
    this.HAVE_ENOUGH_DATA = 4
    this.readyState = this.HAVE_NOTHING
    this._audio = wxApi.createInnerAudioContext()
    this._src = ''
    // 监听微信音频生命周期，并暴露 Phaser 检查的媒体事件。
    this._audio.onCanplay?.(() => {
      this.readyState = this.HAVE_ENOUGH_DATA
      this.dispatchEvent(new AdapterEvent('loadedmetadata'))
      this.dispatchEvent(new AdapterEvent('canplay'))
      this.dispatchEvent(new AdapterEvent('canplaythrough'))
    })
    this._audio.onPlay?.(() => this.dispatchEvent(new AdapterEvent('play')))
    this._audio.onPause?.(() => this.dispatchEvent(new AdapterEvent('pause')))
    this._audio.onEnded?.(() => {
      this.readyState = this.HAVE_ENOUGH_DATA
      this.dispatchEvent(new AdapterEvent('ended'))
    })
    this._audio.onError?.((error) => this.dispatchEvent(new AdapterEvent('error', { error })))
    if (src) {
      this.src = src
    }
  }

  get src() { return this._src }
  set src(value) { this._src = value; this._audio.src = value }
  get loop() { return this._audio.loop }
  set loop(value) { this._audio.loop = Boolean(value) }
  get autoplay() { return this._audio.autoplay }
  set autoplay(value) { this._audio.autoplay = Boolean(value) }
  get currentTime() { return this._audio.currentTime }
  set currentTime(value) { this._audio.seek(value) }
  get duration() { return this._audio.duration }
  get volume() { return this._audio.volume }
  set volume(value) { this._audio.volume = value }
  get paused() { return this._audio.paused }

  /** 以下播放方法直接委托给微信音频上下文。 */
  play() { return this._audio.play() }
  pause() { return this._audio.pause() }
  load() {}

  /** 只报告小游戏 InnerAudioContext 常用编码的粗略支持情况。 */
  canPlayType(type = '') { return /^audio\/(mpeg|mp4|aac|wav)/i.test(type) ? 'probably' : '' }

  /** 创建独立的原生音频上下文，并复制常用播放属性。 */
  cloneNode() {
    const clone = new AudioElement(this._wx, this.src)
    clone.loop = this.loop
    clone.autoplay = this.autoplay
    clone.volume = this.volume
    return clone
  }
}
