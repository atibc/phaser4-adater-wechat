var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/index.js
var src_exports = {};
__export(src_exports, {
  AdapterElement: () => AdapterElement,
  AdapterEvent: () => AdapterEvent,
  AdapterEventTarget: () => AdapterEventTarget,
  AudioElement: () => AudioElement,
  WebSocketAdapter: () => WebSocketAdapter,
  XMLHttpRequestAdapter: () => XMLHttpRequestAdapter,
  default: () => src_default,
  installAdapter: () => installAdapter
});
module.exports = __toCommonJS(src_exports);

// src/event-target.js
var AdapterEvent = class {
  constructor(type, properties = {}) {
    this.type = type;
    this.timeStamp = Date.now();
    this.defaultPrevented = false;
    this.cancelBubble = false;
    Object.assign(this, properties);
  }
  /** 标记默认行为已取消，供调用方读取 defaultPrevented。 */
  preventDefault() {
    this.defaultPrevented = true;
  }
  /** 设置取消冒泡标记；适配器不实现 DOM 树上的自动事件传播。 */
  stopPropagation() {
    this.cancelBubble = true;
  }
};
var AdapterEventTarget = class {
  constructor() {
    this._listeners = /* @__PURE__ */ new Map();
  }
  /**
   * 注册事件监听器。同一类型下重复注册同一监听器不会重复保存。
   * @param {string} type 事件类型。
   * @param {Function|{handleEvent: Function}} listener 事件监听器。
   * @param {boolean|object} options 布尔值或包含 once 属性的选项。
   */
  addEventListener(type, listener, options = {}) {
    if (typeof listener !== "function" && typeof (listener == null ? void 0 : listener.handleEvent) !== "function") {
      return;
    }
    const listeners = this._listeners.get(type) || [];
    if (!listeners.some((item) => item.listener === listener)) {
      listeners.push({ listener, once: options === true || (options == null ? void 0 : options.once) === true });
      this._listeners.set(type, listeners);
    }
  }
  /** 移除指定类型下与传入引用相同的监听器。 */
  removeEventListener(type, listener) {
    const listeners = this._listeners.get(type);
    if (!listeners) {
      return;
    }
    this._listeners.set(type, listeners.filter((item) => item.listener !== listener));
  }
  /**
   * 先调用 on<事件名> 属性处理器，再按注册顺序调用监听器快照。
   * 使用快照可避免监听器在分发期间增删时跳过后续监听器。
   * @param {AdapterEvent|object} event 至少包含字符串 type 的事件对象。
   * @returns {boolean} 若事件未调用 preventDefault 则返回 true。
   */
  dispatchEvent(event) {
    if (!event || typeof event.type !== "string") {
      throw new TypeError("Event must have a string type.");
    }
    if (!event.target) {
      event.target = this;
    }
    event.currentTarget = this;
    const propertyHandler = this[`on${event.type}`];
    if (typeof propertyHandler === "function") {
      propertyHandler.call(this, event);
    }
    const listeners = this._listeners.get(event.type) || [];
    for (const entry of [...listeners]) {
      if (entry.once) {
        this.removeEventListener(event.type, entry.listener);
      }
      if (typeof entry.listener === "function") {
        entry.listener.call(this, event);
      } else {
        entry.listener.handleEvent(event);
      }
    }
    return !event.defaultPrevented;
  }
};

// src/element.js
var AdapterElement = class extends AdapterEventTarget {
  constructor(tagName = "div") {
    super();
    this.nodeType = 1;
    this.tagName = tagName.toUpperCase();
    this.nodeName = this.tagName;
    this.style = { cssText: "" };
    this.children = [];
    this.childNodes = this.children;
    this.parentNode = null;
    this.parentElement = null;
    this.attributes = /* @__PURE__ */ Object.create(null);
    this.className = "";
    this.id = "";
    this.innerHTML = "";
    this.textContent = "";
  }
  /**
   * 将节点挂载到当前元素，并尽可能从原父节点移除。
   * @param {object} child 要挂载的对象。
   * @returns {object} 挂载后的对象。
   */
  appendChild(child) {
    var _a, _b;
    if (!child || typeof child !== "object") {
      throw new TypeError("The child must be an object.");
    }
    (_b = (_a = child.parentNode) == null ? void 0 : _a.removeChild) == null ? void 0 : _b.call(_a, child);
    child.parentNode = this;
    child.parentElement = this;
    this.children.push(child);
    return child;
  }
  /**
   * 在现有子节点前插入节点；reference 为空时追加到末尾。
   * @param {object} child 要插入的对象。
   * @param {?object} reference 插入位置的子节点。
   * @returns {object} 插入后的对象。
   */
  insertBefore(child, reference) {
    var _a, _b;
    if (!reference) {
      return this.appendChild(child);
    }
    const index = this.children.indexOf(reference);
    if (index === -1) {
      throw new Error("The reference node is not a child of this element.");
    }
    (_b = (_a = child.parentNode) == null ? void 0 : _a.removeChild) == null ? void 0 : _b.call(_a, child);
    child.parentNode = this;
    child.parentElement = this;
    this.children.splice(index, 0, child);
    return child;
  }
  /**
   * 移除直接子节点，并清空其父级引用。
   * @param {object} child 要移除的对象。
   * @returns {object} 被移除的对象。
   */
  removeChild(child) {
    const index = this.children.indexOf(child);
    if (index === -1) {
      throw new Error("The node to be removed is not a child of this element.");
    }
    this.children.splice(index, 1);
    child.parentNode = null;
    child.parentElement = null;
    return child;
  }
  /** 保存字符串化属性值，并同步到实例字段以兼容常见旧式 DOM 读取。 */
  setAttribute(name, value) {
    this.attributes[name] = String(value);
    this[name] = String(value);
  }
  /** 读取通过 setAttribute 保存的值；属性不存在时遵循 DOM 约定返回 null。 */
  getAttribute(name) {
    return Object.hasOwn(this.attributes, name) ? this.attributes[name] : null;
  }
  /** 清理属性记录及对应实例字段。 */
  removeAttribute(name) {
    delete this.attributes[name];
    delete this[name];
  }
  /**
   * 返回输入映射所需的矩形数据。
   * 模拟元素没有浏览器布局，尺寸由 style 或元素自身的宽高字段提供。
   */
  getBoundingClientRect() {
    const width = Number.parseFloat(this.style.width) || this.width || 0;
    const height = Number.parseFloat(this.style.height) || this.height || 0;
    return { x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height };
  }
  // 小游戏没有 DOM 焦点系统；保留空方法以兼容 Phaser 的可选调用。
  focus() {
  }
  blur() {
  }
};

// src/canvas.js
var eventTargets = /* @__PURE__ */ new WeakMap();
function defineCanvasProperty(canvas, name, value, preserveExisting = false) {
  if (preserveExisting && name in canvas) {
    return;
  }
  try {
    Object.defineProperty(canvas, name, {
      configurable: true,
      enumerable: true,
      writable: true,
      value
    });
  } catch (error) {
    if (preserveExisting && name in canvas) {
      return;
    }
    throw new TypeError(`\u65E0\u6CD5\u4E3A\u5FAE\u4FE1 Canvas \u5B89\u88C5 ${name} \u517C\u5BB9\u5C5E\u6027\u3002`, { cause: error });
  }
}
function patchWebGLVAO(gl) {
  if (!gl || typeof gl !== "object") {
    return gl;
  }
  const methods = [
    ["bindVertexArray", "bindVertexArrayOES", () => {
    }],
    ["createVertexArray", "createVertexArrayOES", () => null],
    ["deleteVertexArray", "deleteVertexArrayOES", () => {
    }],
    ["isVertexArray", "isVertexArrayOES", () => false]
  ];
  const missingMethods = methods.filter(([name]) => typeof gl[name] !== "function");
  if (missingMethods.length === 0) {
    return gl;
  }
  const extension = typeof gl.getExtension === "function" ? gl.getExtension("OES_vertex_array_object") : null;
  for (const [webgl2Name, extensionName, fallback] of missingMethods) {
    const method = typeof (extension == null ? void 0 : extension[extensionName]) === "function" ? extension[extensionName].bind(extension) : fallback;
    try {
      Object.defineProperty(gl, webgl2Name, {
        configurable: true,
        writable: true,
        value: method
      });
    } catch (error) {
      throw new TypeError(`\u65E0\u6CD5\u4E3A\u5FAE\u4FE1 WebGL \u4E0A\u4E0B\u6587\u5B89\u88C5 ${webgl2Name} VAO \u517C\u5BB9\u65B9\u6CD5\u3002`, { cause: error });
    }
  }
  return gl;
}
function decorateCanvas(canvas, width, height) {
  if (!canvas || typeof canvas !== "object" && typeof canvas !== "function") {
    throw new TypeError("wx.createCanvas() must return a canvas object.");
  }
  if (!eventTargets.has(canvas)) {
    const target = new AdapterEventTarget();
    eventTargets.set(canvas, target);
    for (const [name, value] of Object.entries({
      nodeType: 1,
      nodeName: "CANVAS",
      tagName: "CANVAS",
      type: "canvas",
      style: {},
      className: "",
      id: "",
      parentNode: null,
      parentElement: null
    })) {
      defineCanvasProperty(canvas, name, value, true);
    }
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
      setAttribute(name2, value2) {
        this[name2] = String(value2);
      },
      getAttribute(name2) {
        var _a;
        return (_a = this[name2]) != null ? _a : null;
      }
    })) {
      defineCanvasProperty(canvas, name, value);
    }
    if (typeof canvas.getContext === "function") {
      const getContext = canvas.getContext.bind(canvas);
      defineCanvasProperty(canvas, "getContext", (type, ...args) => {
        const context = getContext(type, ...args);
        return typeof type === "string" && (/^webgl/i.test(type) || type === "experimental-webgl") ? patchWebGLVAO(context) : context;
      });
    }
  }
  return canvas;
}
function createCanvas(wxApi, width, height, preferOffscreen = true) {
  var _a;
  let canvas = (_a = wxApi.createCanvas) == null ? void 0 : _a.call(wxApi);
  if (!canvas && preferOffscreen && typeof wxApi.createOffscreenCanvas === "function") {
    canvas = wxApi.createOffscreenCanvas({ width, height });
  }
  if (!canvas) {
    throw new Error("The WeChat runtime does not provide a canvas creation API.");
  }
  canvas.width = width;
  canvas.height = height;
  return decorateCanvas(canvas, width, height);
}

// src/document.js
function createDocument(wxApi, dimensions) {
  const document = new AdapterEventTarget();
  document.readyState = "complete";
  document.visibilityState = "visible";
  document.hidden = false;
  document.location = { href: "game.js", reload() {
  } };
  document.documentElement = new AdapterElement("html");
  document.head = new AdapterElement("head");
  document.body = new AdapterElement("body");
  document.documentElement.appendChild(document.head);
  document.documentElement.appendChild(document.body);
  document.createElement = (tagName) => {
    switch (String(tagName).toLowerCase()) {
      case "canvas":
        return createCanvas(wxApi, dimensions.width, dimensions.height);
      case "img":
      case "image":
        return wxApi.createImage();
      case "audio":
        return dimensions.createAudio();
      default:
        return new AdapterElement(tagName);
    }
  };
  document.createElementNS = (_namespace, tagName) => document.createElement(tagName);
  document.createTextNode = (text) => {
    const node = { nodeType: 3, nodeName: "#text", textContent: String(text), parentNode: null };
    return node;
  };
  document.getElementById = (id) => findElement(document.documentElement, (node) => node.id === id);
  document.getElementsByTagName = (name) => {
    const results = [];
    walk(document.documentElement, (node) => {
      var _a;
      if (((_a = node.tagName) == null ? void 0 : _a.toLowerCase()) === String(name).toLowerCase()) {
        results.push(node);
      }
    });
    return results;
  };
  document.getElementsByName = (name) => {
    const results = [];
    walk(document.documentElement, (node) => {
      var _a;
      if (((_a = node.getAttribute) == null ? void 0 : _a.call(node, "name")) === name) {
        results.push(node);
      }
    });
    return results;
  };
  document.querySelector = (selector) => document.querySelectorAll(selector)[0] || null;
  document.querySelectorAll = (selector) => {
    const match = selector.match(/^#([\w-]+)$/);
    if (match) {
      const element = document.getElementById(match[1]);
      return element ? [element] : [];
    }
    return document.getElementsByTagName(selector);
  };
  document.createEvent = (type) => new AdapterEvent(type);
  document.hasFocus = () => true;
  return document;
}
function walk(root, visit) {
  for (const child of root.children || []) {
    visit(child);
    walk(child, visit);
  }
}
function findElement(root, predicate) {
  let found = null;
  walk(root, (node) => {
    if (!found && predicate(node)) {
      found = node;
    }
  });
  return found;
}

// src/audio.js
var AudioElement = class _AudioElement extends AdapterElement {
  constructor(wxApi, src = "") {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
    super("audio");
    this._wx = wxApi;
    this.HAVE_NOTHING = 0;
    this.HAVE_METADATA = 1;
    this.HAVE_CURRENT_DATA = 2;
    this.HAVE_FUTURE_DATA = 3;
    this.HAVE_ENOUGH_DATA = 4;
    this.readyState = this.HAVE_NOTHING;
    this._audio = wxApi.createInnerAudioContext();
    this._src = "";
    (_b = (_a = this._audio).onCanplay) == null ? void 0 : _b.call(_a, () => {
      this.readyState = this.HAVE_ENOUGH_DATA;
      this.dispatchEvent(new AdapterEvent("loadedmetadata"));
      this.dispatchEvent(new AdapterEvent("canplay"));
      this.dispatchEvent(new AdapterEvent("canplaythrough"));
    });
    (_d = (_c = this._audio).onPlay) == null ? void 0 : _d.call(_c, () => this.dispatchEvent(new AdapterEvent("play")));
    (_f = (_e = this._audio).onPause) == null ? void 0 : _f.call(_e, () => this.dispatchEvent(new AdapterEvent("pause")));
    (_h = (_g = this._audio).onEnded) == null ? void 0 : _h.call(_g, () => {
      this.readyState = this.HAVE_ENOUGH_DATA;
      this.dispatchEvent(new AdapterEvent("ended"));
    });
    (_j = (_i = this._audio).onError) == null ? void 0 : _j.call(_i, (error) => this.dispatchEvent(new AdapterEvent("error", { error })));
    if (src) {
      this.src = src;
    }
  }
  get src() {
    return this._src;
  }
  set src(value) {
    this._src = value;
    this._audio.src = value;
  }
  get loop() {
    return this._audio.loop;
  }
  set loop(value) {
    this._audio.loop = Boolean(value);
  }
  get autoplay() {
    return this._audio.autoplay;
  }
  set autoplay(value) {
    this._audio.autoplay = Boolean(value);
  }
  get currentTime() {
    return this._audio.currentTime;
  }
  set currentTime(value) {
    this._audio.seek(value);
  }
  get duration() {
    return this._audio.duration;
  }
  get volume() {
    return this._audio.volume;
  }
  set volume(value) {
    this._audio.volume = value;
  }
  get paused() {
    return this._audio.paused;
  }
  /** 以下播放方法直接委托给微信音频上下文。 */
  play() {
    return this._audio.play();
  }
  pause() {
    return this._audio.pause();
  }
  load() {
  }
  /** 只报告小游戏 InnerAudioContext 常用编码的粗略支持情况。 */
  canPlayType(type = "") {
    return /^audio\/(mpeg|mp4|aac|wav)/i.test(type) ? "probably" : "";
  }
  /** 创建独立的原生音频上下文，并复制常用播放属性。 */
  cloneNode() {
    const clone = new _AudioElement(this._wx, this.src);
    clone.loop = this.loop;
    clone.autoplay = this.autoplay;
    clone.volume = this.volume;
    return clone;
  }
};

// src/xhr.js
var _XMLHttpRequestAdapter = class _XMLHttpRequestAdapter extends AdapterEventTarget {
  constructor(wxApi) {
    super();
    this._wx = wxApi;
    this._headers = {};
    this._responseHeaders = {};
    this._task = null;
    this._finished = false;
    this.readyState = _XMLHttpRequestAdapter.UNSENT;
    this.response = null;
    this.responseText = "";
    this.responseType = "";
    this.status = 0;
    this.statusText = "";
    this.timeout = 0;
    this.withCredentials = false;
    this.upload = new AdapterEventTarget();
  }
  /**
   * 配置请求方法和地址，并进入 OPENED 状态。
   * 微信小游戏只支持异步网络请求，因此明确拒绝 async=false。
   */
  open(method, url, async = true) {
    if (async === false) {
      throw new Error("Synchronous requests are not supported by WeChat Mini Game.");
    }
    if (typeof url !== "string") {
      throw new TypeError(`XMLHttpRequest URL must be a string; received ${Object.prototype.toString.call(url)}.`);
    }
    this._method = method;
    this._url = url;
    this._headers = { "content-type": "application/x-www-form-urlencoded" };
    this._finished = false;
    this.response = null;
    this.responseText = "";
    this.status = 0;
    this.statusText = "";
    this._setReadyState(_XMLHttpRequestAdapter.OPENED);
  }
  /** 设置发送请求的 HTTP 首部；仅允许在 open 后、send 前调用。 */
  setRequestHeader(name, value) {
    if (this.readyState !== _XMLHttpRequestAdapter.OPENED) {
      throw new Error("Request headers can only be set after open().");
    }
    this._headers[name] = value;
  }
  /** 按大小写不敏感的首部名称读取响应首部。 */
  getResponseHeader(name) {
    const key = Object.keys(this._responseHeaders).find((header) => header.toLowerCase() === name.toLowerCase());
    return key ? this._responseHeaders[key] : null;
  }
  /** 将响应首部格式化为标准 XHR 使用的多行文本。 */
  getAllResponseHeaders() {
    return Object.entries(this._responseHeaders).map(([key, value]) => `${key}: ${value}`).join("\r\n");
  }
  /**
   * 通过 wx.request 发起请求，并将平台 success/fail 回调转换为 XHR 状态及事件。
   * ArrayBuffer 响应使用微信支持的 arraybuffer 类型，其余请求按文本接收。
   */
  send(data = null) {
    if (this.readyState !== _XMLHttpRequestAdapter.OPENED) {
      throw new Error("Failed to execute 'send': request must be OPENED.");
    }
    this._finished = false;
    this.dispatchEvent(new AdapterEvent("loadstart"));
    this._task = this._wx.request({
      url: this._url,
      method: this._method,
      data,
      header: this._headers,
      // wx.request 默认可能尝试 JSON 解析；XHR 需要保留文本响应供 Phaser 解析。
      dataType: this.responseType === "arraybuffer" ? "other" : "text",
      responseType: this.responseType === "arraybuffer" ? "arraybuffer" : "text",
      timeout: this.timeout || void 0,
      success: (result) => {
        if (this._finished) {
          return;
        }
        this._finished = true;
        this.status = result.statusCode;
        this.statusText = result.errMsg || "";
        this._responseHeaders = result.header || {};
        this._setReadyState(_XMLHttpRequestAdapter.HEADERS_RECEIVED);
        this._setReadyState(_XMLHttpRequestAdapter.LOADING);
        this.response = result.data;
        this.responseText = typeof result.data === "string" ? result.data : result.data instanceof ArrayBuffer ? "" : JSON.stringify(result.data);
        this._setReadyState(_XMLHttpRequestAdapter.DONE);
        this.dispatchEvent(new AdapterEvent("load"));
        this.dispatchEvent(new AdapterEvent("loadend"));
      },
      fail: (error) => {
        if (this._finished) {
          return;
        }
        this._finished = true;
        const message = (error == null ? void 0 : error.errMsg) || "";
        const type = /abort/i.test(message) ? "abort" : /timeout/i.test(message) ? "timeout" : "error";
        this._setReadyState(_XMLHttpRequestAdapter.DONE);
        this.dispatchEvent(new AdapterEvent(type, { error }));
        this.dispatchEvent(new AdapterEvent("loadend"));
      }
    });
  }
  /** 取消未完成请求，并阻止随后到达的平台回调重复派发结束事件。 */
  abort() {
    var _a, _b;
    if (this.readyState === _XMLHttpRequestAdapter.UNSENT || this.readyState === _XMLHttpRequestAdapter.DONE) {
      return;
    }
    (_b = (_a = this._task) == null ? void 0 : _a.abort) == null ? void 0 : _b.call(_a);
    this._finished = true;
    this._setReadyState(_XMLHttpRequestAdapter.UNSENT);
    this.dispatchEvent(new AdapterEvent("abort"));
    this.dispatchEvent(new AdapterEvent("loadend"));
  }
  /** 更新 readyState 并同步触发 readystatechange。 */
  _setReadyState(state) {
    this.readyState = state;
    this.dispatchEvent(new AdapterEvent("readystatechange"));
  }
};
__publicField(_XMLHttpRequestAdapter, "UNSENT", 0);
__publicField(_XMLHttpRequestAdapter, "OPENED", 1);
__publicField(_XMLHttpRequestAdapter, "HEADERS_RECEIVED", 2);
__publicField(_XMLHttpRequestAdapter, "LOADING", 3);
__publicField(_XMLHttpRequestAdapter, "DONE", 4);
var XMLHttpRequestAdapter = _XMLHttpRequestAdapter;

// src/websocket.js
var _WebSocketAdapter = class _WebSocketAdapter {
  constructor(wxApi, url, protocols = []) {
    if (typeof url !== "string" || !/^wss?:\/\//i.test(url)) {
      throw new TypeError(`Invalid WebSocket URL: ${url}`);
    }
    this._wx = wxApi;
    this.url = url;
    this.protocol = "";
    this.extensions = "";
    this.binaryType = "arraybuffer";
    this.bufferedAmount = 0;
    this.readyState = _WebSocketAdapter.CONNECTING;
    this.onopen = null;
    this.onmessage = null;
    this.onerror = null;
    this.onclose = null;
    this._task = wxApi.connectSocket({
      url,
      protocols: Array.isArray(protocols) ? protocols : [protocols]
    });
    this._task.onOpen((event) => {
      var _a;
      this.readyState = _WebSocketAdapter.OPEN;
      (_a = this.onopen) == null ? void 0 : _a.call(this, event);
    });
    this._task.onMessage((event) => {
      var _a;
      return (_a = this.onmessage) == null ? void 0 : _a.call(this, event);
    });
    this._task.onError((event) => {
      var _a;
      return (_a = this.onerror) == null ? void 0 : _a.call(this, event);
    });
    this._task.onClose((event) => {
      var _a;
      this.readyState = _WebSocketAdapter.CLOSED;
      (_a = this.onclose) == null ? void 0 : _a.call(this, event);
    });
  }
  /** 仅允许在连接打开后发送数据，由微信平台负责实际传输。 */
  send(data) {
    if (this.readyState !== _WebSocketAdapter.OPEN) {
      throw new Error("WebSocket is not open.");
    }
    this._task.send({ data });
  }
  /** 开始关闭连接；最终 CLOSED 状态由平台的 onClose 回调设置。 */
  close(code, reason) {
    if (this.readyState === _WebSocketAdapter.CLOSED) {
      return;
    }
    this.readyState = _WebSocketAdapter.CLOSING;
    this._task.close({ code, reason });
  }
};
__publicField(_WebSocketAdapter, "CONNECTING", 0);
__publicField(_WebSocketAdapter, "OPEN", 1);
__publicField(_WebSocketAdapter, "CLOSING", 2);
__publicField(_WebSocketAdapter, "CLOSED", 3);
var WebSocketAdapter = _WebSocketAdapter;

// src/index.js
var noop = () => {
};
function getSystemInfo(wxApi) {
  var _a, _b;
  const systemInfo = ((_a = wxApi.getSystemInfoSync) == null ? void 0 : _a.call(wxApi)) || {};
  const windowInfo = ((_b = wxApi.getWindowInfo) == null ? void 0 : _b.call(wxApi)) || {};
  return { ...systemInfo, ...windowInfo, platform: systemInfo.platform || windowInfo.platform };
}
function assignGlobal(target, key, value) {
  try {
    target[key] = value;
  } catch (e) {
  }
  if (target[key] === value) {
    return true;
  }
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  if (descriptor && descriptor.configurable === false) {
    return false;
  }
  try {
    Object.defineProperty(target, key, { configurable: true, writable: true, value });
    return target[key] === value;
  } catch (e) {
    return false;
  }
}
function installDocument(target, adapterDocument) {
  if (assignGlobal(target, "document", adapterDocument)) {
    return adapterDocument;
  }
  const existingDocument = target.document;
  if (!existingDocument || typeof existingDocument !== "object" && typeof existingDocument !== "function") {
    return null;
  }
  const existingElement = existingDocument.documentElement;
  const documentElement = existingElement && typeof existingElement === "object" ? existingElement : adapterDocument.documentElement;
  if (documentElement !== existingElement && !assignGlobal(existingDocument, "documentElement", documentElement)) {
    return null;
  }
  for (const key of Reflect.ownKeys(adapterDocument)) {
    const value = key === "documentElement" ? documentElement : adapterDocument[key];
    assignGlobal(existingDocument, key, value);
  }
  for (const method of ["addEventListener", "removeEventListener", "dispatchEvent"]) {
    assignGlobal(existingDocument, method, adapterDocument[method].bind(adapterDocument));
  }
  for (const [name, value] of Object.entries({
    ontouchstart: null,
    ontouchmove: null,
    ontouchend: null
  })) {
    assignGlobal(documentElement, name, value);
  }
  return existingDocument.documentElement ? existingDocument : null;
}
function installProperty(target, key, descriptor) {
  try {
    Object.defineProperty(target, key, { configurable: true, ...descriptor });
  } catch (e) {
    assignGlobal(target, key, descriptor.value);
  }
}
function installAdapter(options = {}) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
  const root = options.globalObject || globalThis;
  const wxApi = options.wx || root.wx;
  if (!wxApi) {
    throw new Error("The WeChat Mini Game wx API is required to install this adapter.");
  }
  const runtime = root.GameGlobal || root;
  const installedAdapter = runtime.__phaser4WechatAdapter;
  if ((_a = installedAdapter == null ? void 0 : installedAdapter.document) == null ? void 0 : _a.documentElement) {
    return runtime.__phaser4WechatAdapter;
  }
  const systemInfo = getSystemInfo(wxApi);
  const isDevtools = systemInfo.platform === "devtools";
  const windowHost = isDevtools && root.window && (typeof root.window === "object" || typeof root.window === "function") ? root.window : runtime;
  const dimensions = {
    width: systemInfo.windowWidth || systemInfo.screenWidth || 375,
    height: systemInfo.windowHeight || systemInfo.screenHeight || 667,
    pixelRatio: systemInfo.pixelRatio || systemInfo.devicePixelRatio || 1
  };
  dimensions.createAudio = () => new AudioElement(wxApi);
  const gameCanvas = options.canvas || runtime.canvas || root.canvas || windowHost.canvas || createCanvas(wxApi, dimensions.width, dimensions.height);
  decorateCanvas(gameCanvas, dimensions.width, dimensions.height);
  let document = createDocument(wxApi, dimensions);
  assignGlobal(document, "defaultView", windowHost);
  document.elementFromPoint = () => gameCanvas;
  document.getElementById = (id) => id === gameCanvas.id ? gameCanvas : null;
  const originalQuerySelector = document.querySelector;
  document.querySelector = (selector) => selector === "canvas" || selector === `#${gameCanvas.id}` ? gameCanvas : originalQuerySelector(selector);
  document.querySelectorAll = (selector) => selector === "canvas" ? [gameCanvas] : originalQuerySelector(selector) ? [originalQuerySelector(selector)] : [];
  document.getElementsByTagName = (name) => String(name).toLowerCase() === "canvas" ? [gameCanvas] : String(name).toLowerCase() === "head" ? [document.head] : String(name).toLowerCase() === "body" ? [document.body] : [];
  assignGlobal(document.documentElement, "ontouchstart", null);
  assignGlobal(document.documentElement, "ontouchmove", null);
  assignGlobal(document.documentElement, "ontouchend", null);
  const rafHost = typeof windowHost.requestAnimationFrame === "function" ? windowHost : wxApi;
  const requestFrame = typeof rafHost.requestAnimationFrame === "function" ? rafHost.requestAnimationFrame.bind(rafHost) : (callback) => root.setTimeout(() => callback(Date.now()), 16);
  const cancelFrame = typeof rafHost.cancelAnimationFrame === "function" ? rafHost.cancelAnimationFrame.bind(rafHost) : (id) => root.clearTimeout(id);
  const navigator = {
    platform: systemInfo.platform || "wechat",
    language: systemInfo.language || "zh-CN",
    appVersion: systemInfo.system || "",
    userAgent: `WeChat Mini Game (${systemInfo.platform || "unknown"}; ${systemInfo.system || ""})`,
    onLine: true,
    maxTouchPoints: 10,
    getGamepads: void 0,
    geolocation: {
      getCurrentPosition: noop,
      watchPosition: noop,
      clearWatch: noop
    },
    vibrateShort: (_b = wxApi.vibrateShort) == null ? void 0 : _b.bind(wxApi)
  };
  const localStorage = {
    get length() {
      var _a2;
      return ((_a2 = wxApi.getStorageInfoSync) == null ? void 0 : _a2.call(wxApi).keys.length) || 0;
    },
    key(index) {
      var _a2, _b2;
      return (_b2 = (_a2 = wxApi.getStorageInfoSync) == null ? void 0 : _a2.call(wxApi).keys[index]) != null ? _b2 : null;
    },
    getItem(key) {
      const value = wxApi.getStorageSync(key);
      return value === "" || value === void 0 ? null : String(value);
    },
    setItem(key, value) {
      wxApi.setStorageSync(key, String(value));
    },
    removeItem(key) {
      wxApi.removeStorageSync(key);
    },
    clear() {
      wxApi.clearStorageSync();
    }
  };
  const timerHost = typeof windowHost.setTimeout === "function" ? windowHost : root;
  const windowProperties = {
    window: windowHost,
    self: windowHost,
    top: windowHost,
    parent: windowHost,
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
    orientation: systemInfo.orientation === "landscape" ? 90 : 0,
    performance: ((_c = wxApi.getPerformance) == null ? void 0 : _c.call(wxApi)) || root.performance || { now: () => Date.now() },
    Image: function Image() {
      return wxApi.createImage();
    },
    Audio: class Audio extends AudioElement {
      constructor(src) {
        super(wxApi, src);
      }
    },
    HTMLAudioElement: AudioElement,
    HTMLElement: AdapterElement,
    HTMLImageElement: function HTMLImageElement() {
      return wxApi.createImage();
    },
    HTMLCanvasElement: function HTMLCanvasElement() {
      return createCanvas(wxApi, dimensions.width, dimensions.height);
    },
    XMLHttpRequest: class XMLHttpRequest extends XMLHttpRequestAdapter {
      constructor() {
        super(wxApi);
      }
    },
    WebSocket: class WebSocket extends WebSocketAdapter {
      constructor(url, protocols) {
        super(wxApi, url, protocols);
      }
    },
    requestAnimationFrame: requestFrame,
    cancelAnimationFrame: cancelFrame,
    focus: noop,
    blur: noop,
    setTimeout: timerHost.setTimeout.bind(timerHost),
    clearTimeout: timerHost.clearTimeout.bind(timerHost),
    setInterval: timerHost.setInterval.bind(timerHost),
    clearInterval: timerHost.clearInterval.bind(timerHost),
    addEventListener: ((_d = runtime.addEventListener) == null ? void 0 : _d.bind(runtime)) || ((...args) => windowEvents.addEventListener(...args)),
    removeEventListener: ((_e = runtime.removeEventListener) == null ? void 0 : _e.bind(runtime)) || ((...args) => windowEvents.removeEventListener(...args)),
    dispatchEvent: ((_f = runtime.dispatchEvent) == null ? void 0 : _f.bind(runtime)) || ((...args) => windowEvents.dispatchEvent(...args))
  };
  const windowEvents = new AdapterEventTarget();
  if (typeof wxApi.createCanvas === "function" || typeof wxApi.createOffscreenCanvas === "function") {
    windowProperties.CanvasRenderingContext2D = function CanvasRenderingContext2D() {
    };
    windowProperties.WebGLRenderingContext = function WebGLRenderingContext() {
    };
  }
  const globalTargets = [.../* @__PURE__ */ new Set([runtime, root, windowHost])];
  let documentInstalled = false;
  for (const [key, value] of Object.entries(windowProperties)) {
    if (key === "document") {
      let installedDocument = null;
      for (const target of globalTargets) {
        installedDocument = installDocument(target, installedDocument || value) || installedDocument;
      }
      if (installedDocument) {
        document = installedDocument;
        windowProperties.document = document;
        documentInstalled = true;
      }
      continue;
    }
    for (const target of globalTargets) {
      assignGlobal(target, key, value);
    }
  }
  if (!documentInstalled) {
    throw new Error("\u65E0\u6CD5\u5B89\u88C5 document\uFF1B\u8BF7\u786E\u8BA4 GameGlobal\u3001globalThis \u6216\u5F00\u53D1\u8005\u5DE5\u5177 window \u81F3\u5C11\u4E00\u4E2A\u5B58\u5728\u53EF\u5199 document \u5BF9\u8C61\u3002");
  }
  installProperty(runtime, "innerWidth", { get: () => dimensions.width });
  installProperty(runtime, "innerHeight", { get: () => dimensions.height });
  installProperty(runtime, "screen", { get: () => ({ width: dimensions.width, height: dimensions.height, availWidth: dimensions.width, availHeight: dimensions.height }) });
  for (const [name, handler] of Object.entries({
    touchstart: "onTouchStart",
    touchmove: "onTouchMove",
    touchend: "onTouchEnd",
    touchcancel: "onTouchCancel"
  })) {
    (_g = wxApi[handler]) == null ? void 0 : _g.call(wxApi, (source) => {
      const event = new AdapterEvent(name, {
        touches: source.touches || [],
        targetTouches: source.touches || [],
        changedTouches: source.changedTouches || [],
        timeStamp: source.timeStamp || Date.now(),
        target: gameCanvas,
        currentTarget: gameCanvas
      });
      gameCanvas.dispatchEvent(event);
      document.dispatchEvent(event);
      windowEvents.dispatchEvent(event);
    });
  }
  (_h = wxApi.onWindowResize) == null ? void 0 : _h.call(wxApi, (result) => {
    const info = result.size || result;
    dimensions.width = info.windowWidth || info.screenWidth || dimensions.width;
    dimensions.height = info.windowHeight || info.screenHeight || dimensions.height;
    dimensions.pixelRatio = info.pixelRatio || dimensions.pixelRatio;
    const event = new AdapterEvent("resize", { size: info });
    windowEvents.dispatchEvent(event);
    document.dispatchEvent(event);
  });
  (_i = wxApi.onShow) == null ? void 0 : _i.call(wxApi, (result) => {
    document.hidden = false;
    document.visibilityState = "visible";
    document.dispatchEvent(new AdapterEvent("visibilitychange", { detail: result }));
    windowEvents.dispatchEvent(new AdapterEvent("focus", { detail: result }));
  });
  (_j = wxApi.onHide) == null ? void 0 : _j.call(wxApi, (result) => {
    document.hidden = true;
    document.visibilityState = "hidden";
    document.dispatchEvent(new AdapterEvent("visibilitychange", { detail: result }));
    windowEvents.dispatchEvent(new AdapterEvent("blur", { detail: result }));
  });
  const adapter = { window: windowHost, document, canvas: gameCanvas, navigator, wx: wxApi };
  runtime.__phaser4WechatAdapter = adapter;
  runtime.__phaser4WechatAdapterInstalled = true;
  return adapter;
}
var src_default = installAdapter;
