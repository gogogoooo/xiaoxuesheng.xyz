# 弹珠轨道工坊实施计划

目标：独立、离线可运行的儿童弹珠搭建游戏，加入网站工具入口。

- [x] 在 public/games/marble-workshop/ 实现无依赖经典脚本：physics.js 负责零件几何、碰撞、场景校验；game.js 负责绘制与交互；index.html 和 style.css 负责布局。
- [x] 八种零件、六个挑战、自由搭建；拖动吸附、旋转、复制、删除、撤销、放球与收球。
- [x] 本地保存、作品导入导出、声音开关、鼠标和触屏支持。
- [x] tests/marble.test.mjs 验证碰撞、完成判定和文件校验；用真实浏览器验证拖放、放球、保存与窄屏布局。
- [x] app/apps/page.tsx 增加入口；中文 README 记录玩法、维护与验证结果。

验证：64 项自动测试通过；桌面 1440px 与触屏 390px 的真实 Chrome 离线交互测试通过；vinext 静态生产构建通过。截图位于本地忽略目录 test-results/。

执行：在 codex/marble-workshop 独立分支内完成。本次不合入主线、不发布线上。
