# Phaser 4 微信小游戏适配器

为 Phaser **4.3.x** 在微信小游戏运行提供浏览器 API 兼容层，适配 Canvas、类 DOM 元素、触摸与生命周期事件、本地存储、音频、XHR 和 WebSocket 等能力。


## 安装

```sh
npm install phaser phaser4-adapter-wechat
```

包内已提供 ESM 和 CommonJS 两种构建产物：`import` 会解析到常见的 `.js` ESM 文件，`require` 会解析到 `.cjs` CommonJS 文件。适配器主入口只导出 API，不会自动修改全局对象。

微信开发者工具中也可以直接导入构建后的 JavaScript 文件：

```js
import { installAdapter } from './dist/index.js'
installAdapter()
```

Phaser 加载模块时会读取浏览器全局对象，因此必须先安装适配器。`/auto` 入口会在 Phaser 导入前自动完成安装：

```js
import 'phaser4-adapter-wechat/auto'
import Phaser from 'phaser'

const game = new Phaser.Game({
  type: Phaser.WEBGL,
  canvas: window.canvas,
  width: window.innerWidth,
  height: window.innerHeight,
  loader: {
    imageLoadType: 'HTMLImageElement'
  },
  scene: {
    create() {
      this.add.text(24, 24, 'Phaser 4 微信小游戏')
    }
  }
})
```

在 CommonJS 项目中可用 `require` 加载自动安装入口：

```js
require('phaser4-adapter-wechat/auto')
const Phaser = require('phaser')
```

如需手动控制安装时机，也可使用主入口：

```js
import { installAdapter } from 'phaser4-adapter-wechat'
installAdapter()
```

请将适配器和 Phaser 一起打包到微信小游戏项目中。本项目不包含 Phaser，也不提供微信小游戏构建流程。请选择目标微信客户端支持的渲染器；WebGL 和 Canvas 的可用性取决于客户端及其 Canvas API。

适配器会将 WebGL1 的 `OES_vertex_array_object` 扩展映射为 Phaser 4 使用的 VAO 方法；若目标环境没有 VAO 扩展，会使用空操作回退，部分 WebGL 功能可能受限。

XHR 由 `wx.request` 实现，JSON 响应会以文本形式交给 Phaser 解析。`wx.request` 不能通用地读取小游戏代码包内的任意本地文件；可通过开发服务器 URL 加载，真机使用可访问的 HTTPS 地址并配置合法域名。开发者工具中的 `localhost` 只代表开发机。

`installAdapter({ wx, globalObject, canvas })` 支持显式传入平台对象，适用于打包器、测试环境或未直接暴露相关全局对象的运行环境。不传入 `wx` 时会使用 `globalThis.wx`。函数返回已安装的 `window`、`document`、`canvas`、`navigator` 和 `wx` 对象。

## 支持范围与限制

本适配器提供常用 DOM API 兼容层，并不实现完整浏览器环境。微信小游戏不支持 DOM Element 游戏对象、同步 XHR、浏览器全屏与指针锁定、地理位置及部分浏览器媒体 API。资源 URL、服务器域名白名单和本地文件访问仍须遵循微信运行环境的规则。

## 开发与测试

```sh
npm install
npm run build
npm test
```

`npm run build` 会在 `dist/` 下生成 `index.js`、`index.cjs`、`auto.js` 和 `auto.cjs`。发布 npm 包时会自动执行构建。
