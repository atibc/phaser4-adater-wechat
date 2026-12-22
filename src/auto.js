import { installAdapter } from './index.js'

// 该入口作为副作用导入，确保在 Phaser 的模块代码运行前完成全局注入。
installAdapter()
