# kikoeru-quasar Agent Guide

## 最高优先级：Quasar-first UI

本节对本仓库所有 Vue、页面、布局、组件、样式和交互修改具有最高优先级。任何 UI 任务在第一次编辑前必须先执行本节。

- **强制要求，不是建议。** 能用 Quasar 组件属性、布局能力、工具类或项目已有主题类实现时，禁止新增自定义 CSS。
- 优先级固定为：Quasar 组件属性 -> Quasar 工具类 -> 项目已有语义/主题类 -> 现有 scoped CSS -> 新增 scoped CSS。
- 禁止用新增 CSS 重复实现布局、flex、间距、尺寸、字体、字重、颜色、背景、边框、圆角、阴影、溢出、对齐或可见性；使用 `row`、`column`、`items-*`、`justify-*`、`q-pa-*`、`q-px-*`、`q-py-*`、`full-width`、`full-height`、`text-*`、`bg-*`、`rounded-borders`、`no-border`、`no-shadow`、`overflow-hidden` 等 Quasar 类。
- `q-date`、`q-menu`、`q-card`、`q-btn` 等组件优先通过组件属性配置。不要用 `:deep()` 覆盖 Quasar 内部结构，除非用户明确要求且没有公开属性或工具类可用。
- 如果确实没有等价能力，只允许添加最小范围 scoped CSS，并在代码旁注释说明为什么 Quasar 无法实现。不得用自定义类包装本可由现有 Quasar 类完成的一组声明。
- 修改已有 UI 时同步删除被替代的冗余 CSS、无引用类和只为旧结构存在的样式。
- 完成前检查本次 diff 中新增的 `<style>`、`:deep()`、硬编码颜色和像素值；能迁移到 Quasar 类或属性的必须迁移。
- **禁止使用任何 tooltip，包括 `q-tooltip`、HTML `title` 属性和自绘悬浮提示。** 图标按钮必须使用 `aria-label` 提供可访问名称；需要让用户直接理解的操作应显示可见文字，不得通过悬浮提示补充关键信息。

## 适用范围

本文件约束 `kikoeru-quasar` 仓库。开始修改前先阅读工作区根目录的 `AGENTS.md`；本文件补充前端实现细节。

## 项目定位

- Node.js >= 22、npm >= 10。
- Vue 3 + Quasar v2（Webpack）+ Vuex 4 + Vue Router 4。
- 构建 SPA 和 PWA，生产环境通常由后端 `dist/` 或 Nginx 同源提供。
- 后端固定为 `kikoeru-express`，开发服务器通过代理访问其 `/api` 和 Socket.IO。

## 常用命令

```powershell
npm ci
npm run dev
npm test
npm run build
```

- `npm run dev`：Quasar 开发服务器，默认 `8080`，自动打开浏览器。
- `npm test`：运行 ESLint 及 Node.js 播放器、最近播放回归测试。
- `npm run build`：执行 `quasar build && quasar build -m pwa`，生成 SPA 和 PWA。
- 开发时需要后端运行在 `http://localhost:8888`。

代理配置在 `quasar.config.js`：

- `/api` -> `http://localhost:8888`
- `/socket.io` -> `http://localhost:8888`（WebSocket）
- `/workbox` -> `http://localhost:8888`

## 目录职责

| 路径 | 职责 |
| --- | --- |
| `src/boot/` | Axios、播放器、Socket.IO 全局初始化 |
| `src/services/AudioEngine.js` | 单例播放引擎、媒体事件、歌词、历史、MediaSession |
| `src/services/session.js` | 统一退登和会话失效处理 |
| `src/services/userWorkRecord.js` | 用户评分/进度/短评的共享响应式缓存与 API |
| `src/store/module-AudioPlayer/` | 播放器状态和 mutation |
| `src/store/module-User/` | 当前用户和是否启用认证 |
| `src/store/module-WorkPanel/` | 作品详情面板开关和宽度 |
| `src/layouts/` | 主站布局和管理员控制台布局 |
| `src/pages/` | 路由页面 |
| `src/components/` | 列表、卡片、详情、播放器 UI |
| `src/router/` | 路由表和全局守卫 |
| `src-pwa/` | PWA Service Worker |

## 启动与全局对象

- `quasar.config.js` 的 boot 顺序是 `axios`、`player`、`socket.io`。新增全局能力时优先放入 boot，并在配置中登记。
- `boot/axios.js` 设置全局 JSON 头和 JWT。切换会话必须调用 `setAxiosHeaders(token)`；无 token 时删除 Authorization 头，不要留下 `Bearer ` 空值。
- `boot/player.js` 在应用启动时创建唯一 `AudioEngine`，页面组件不负责创建或销毁它。
- `boot/socket.io.js` 导出单例 Socket：
  - 生产环境连接 `window.location.origin`，开发环境连接 `localhost:8888`；
  - `autoConnect: false`；
  - transport 顺序必须是 `polling` 再 `websocket`，以便 WebSocket 被拦截时继续轮询；
  - 组件通过 `sockets: { EVENT (payload) {} }` 声明监听，boot 中的全局 mixin 自动绑定和清理。

## 状态与数据流

| 模块 | 主要内容 |
| --- | --- |
| `User` | `auth`、`name`、`group` |
| `AudioPlayer` | 队列、当前曲目/作品、播放意图、进度、歌词、睡眠定时器 |
| `WorkPanel` | 当前详情作品 ID、面板宽度 |

- 开发环境 Vuex 开启 strict mode；只能通过 mutation 修改状态。
- `AudioPlayer.playing` 表示用户“想不想播放”，`elementPlaying` 表示媒体元素“实际是否在出声”。不要用 `elementPlaying` 反向驱动播放逻辑。
- 整个队列属于同一作品：作品名、社团和 R18 信息放在 `queueWork`；每条 track 只保存自己的 `hash`、标题和媒体 URL。
- 播放器数据流是单向的：
  - UI commit mutation -> store；
  - `AudioEngine` watch store -> 操作 `<audio>`；
  - 媒体事件 -> `AudioEngine` -> commit mutation -> UI。
- 切换路由、进入管理员页面或卸载播放器 UI 都不能停止播放。只有退登、token 失效、账户被禁用/删除等认证边界调用 `AudioEngine.stop()`。
- `services/userWorkRecord.js` 用共享响应式对象缓存同一作品的评分、进度和短评。详情面板、卡片和进度页应复用这组函数，不要各自维护副本。

## 路由与页面

- 主站路由：`/works`、`/circles`、`/tags`、`/vas`、`/progress`、`/login`。旧的 `/settings` 链接会重定向到 `/works?password=1`，自动打开修改密码对话框。
- 管理路由：`/admin`（默认重定向到任务运行页）、`/admin/collection/run`、`/admin/collection/automations`、`/admin/collection/settings`、`/admin/folders`、`/admin/advanced`、`/admin/usermanage`；旧 `/admin/scanner` 重定向到任务运行页。
- 作品详情不是独立页面。访问 `/work/:id` 时，路由守卫打开 `WorkPanel`：
  - 应用内跳转取消原导航，只打开左侧/移动端面板；
  - 直接访问或刷新则回到 `/works` 并打开面板。
- 不要新增 `Work.vue` 独立详情页；继续使用 `WorkPanel` 和 `WorkPanel` 状态模块。
- `Works.vue` 被 `keep-alive` 缓存，拥有全局键盘和触摸监听器，必须在 `beforeUnmount()` 中对称清理。
- `Works.vue` 和 `Favourites.vue` 使用递增 `requestId` 丢弃过期响应；新增请求链路时保留竞态保护。
- `List.vue` 管理社团、标签、声优列表；这里的收藏操作针对社团/标签/声优，不是作品收藏。
- `Favourites.vue` 实际是“进度/评分”页面，通过 `/api/review` 查询，不要按文件名误认为标签收藏页。

## API 约定

- 所有 HTTP 请求使用全局 Axios；默认同源，开发环境由代理转发。
- 登录：`POST /api/auth/me` 返回 `{ token }`；当前用户：`GET /api/auth/me` 返回 `{ user, auth }`。
- 作品列表响应：`{ works, pagination }`。
- 作品元数据字段包括：
  - `id`、`title`、`release`；
  - `circle: { id, name }`；
  - `tags: [{ id, name }]`、`vas: [{ id, name }]`；
  - `nsfw`、`subtitle` 布尔值；
  - `rate_count_detail` 数组；`rank` 为对象或 `null`。
- 作品筛选：
  - “全年齢”勾选时发送 `nsfw=false`；
  - “有字幕”勾选时发送 `subtitle=true`。
- 媒体封面、音频和下载链接会在 URL 查询参数中携带 `?token=`，因为浏览器媒体元素无法附加 Axios 头。
- 封面类型：`main`、`sam`、`240x240`。列表和播放器优先用 `sam`，进度页用 `240x240`；缺失回退由后端处理。
- RJ 号统一使用 `src/utils/rjCode.js` 的 `formatRJLabel()`，不要在各组件手写补零逻辑。

## 认证与会话

- JWT 保存在 LocalStorage 的 `jwt-token`。
- 登录成功后同时写入 token、调用 `setAxiosHeaders()`，再跳转主页。
- 主动退登、修改自己的密码、账户被禁用/删除、任意请求返回 401，都必须走 `services/session.js` 的 `endSession(vm)`：
  - 停止播放；
  - 清空 token 和 Axios 头；
  - 关闭 Socket；
  - 跳转 `/login`。
- 头像菜单里的「修改密码」通过 `ChangePasswordDialog` 打开，只修改当前账号密码（`PUT /api/credentials/password`）；成功后走 `endSession(vm)`。未启用用户验证时入口仍显示，对话框只显示说明、不显示密码表单。管理员在用户管理页只能把密码重置为随机字符串，不能再直接改密。
- 内容/分页（`page_size`、`list_page_size`、`recent_count`）和播放器跳跃秒数（`rewind_seek_time`、`forward_seek_time`）是 `/api/config/admin` 的全局设置。主布局从 `/api/config/shared` 的 `shared_config` 读取并映射到播放器内部状态；作品、分类列表的分页值以 `pagination.page_size` 为准，不读取个人设置。
- `endSession()` 返回调用前是否仍处于登录状态，用于避免 Socket 断开与 HTTP 401 同时到达时重复提示。
- 管理后台 Socket 在 `DashboardLayout.created()` 中把 token 写入 handshake query 后连接。`connect_error` 或服务端主动断开 `io server disconnect` 时按现有逻辑退回登录。
- 路由里的 `meta.auth` 目前没有全局认证守卫强制生效；不要假设未登录用户一定无法进入页面，实际边界是 API 401 和 Socket 鉴权错误。

## 播放器规则

- `AudioEngine` 是单例，`<audio>` 元素挂到 `document.body`，不随组件卸载。
- 新源要等 `canplay` 和断点决策都完成后才开始播放。短时等待历史；超时或手动跳转后忽略迟到结果。自动连播到下一首不读取断点。
- `play()` 的 Promise 可能因换源或 seek 被拒绝；沿用 `playSafely()`，不要恢复成未处理的 `media.play()`。
- 暂停事件可能来自换源、seek、缓冲、线控或用户操作。判断是否为用户暂停时必须保留现有 `stopping`、source readiness、`seeking` 和延迟确认逻辑。
- 进度条拖动期间只改组件本地 `seekValue`，松手后才 commit `SET_SEEKTIME`。
- 歌词只认可后端 `check-lrc` 找到的 `.lrc`。`lyricAvailable`、`lyricLoading`、`lyricsWanted` 三者含义不同，修改 UI 前先阅读 `AudioPlayer` 状态注释。
- 播放历史每 30 秒及暂停/切歌时写入；`hash` 为 `${workId}/${trackId}`。历史按稳定 `track_id` 匹配；旧记录仅在该作品有唯一同名音轨时续播，不能沿用排序下标猜测。
- MediaSession 锁屏封面受 NSFW 模式影响；R18 作品在 NSFW 模式下不提供锁屏 artwork。
- 当前目录的音频会组成播放队列；点击某个音频播放的是同目录下的音频列表，而不是整个作品的所有音频。

## UI 与响应式约定

- 使用 Quasar 组件和 `src/css/quasar.variables.scss` 中的主题变量。
- 通知统一通过 `mixins/Notification.js` 的 `showSuccNotif`、`showWarnNotif`、`showErrNotif`。
- 手写组件优先沿用现有 Vue Options API 风格；服务层可以使用 Composition API 的 `reactive`。
- NSFW 打码由全局 CSS `body.nsfw-mode .cover-mask` 控制：
  - R18 封面节点按条件添加 `cover-mask`；
  - 最近播放列表按历史接口返回的 `nsfw` 判断，仅打码 R18 作品；
  - 普通文字、RJ 号和发售日不应被模糊。
- 移动端详情面板覆盖内容区，桌面端使用左侧抽屉；两者状态都来自 `WorkPanel`。
- 移动端详情面板和展开播放器会互相遮挡，保持现有“后打开者优先、另一方收起”的行为。
- 顶部导航只保留业务入口（音声、进度、分类）；播放定时、修改密码、控制台、退出登录以及封面打码、深色模式都在头像菜单 `UserMenu` 中。顶部导航高度保持 50px，不要因为头像或新增按钮把导航栏撑高。
- 头像菜单顶部是「封面打码」和主题模式两个无边框横向快捷按钮，保持现有按钮样式。主题按钮文字随当前模式显示为“深色模式 / 浅色模式 / 跟随系统”，单击切换浅/深、长按进入跟随系统；封面打码不显示状态文字、没有长按动作。主题按钮高亮表示当前实际为深色，封面打码的状态写在 `aria-label` 中；两者点击后菜单保持展开。「播放定时」位于下方操作列表第一项，排在「修改密码」之前，采用与「修改密码」一致的列表入口样式；点击后菜单先收起，再打开现有 `SleepMode` 弹窗；开启时只在条目右侧显示“已开启”，不显示结束时间（结束时间在弹窗内查看）。顶部快捷按钮高度约 36px、左右内边距 10px，图标列在 26px、文字列在 62px；下方入口使用 dense 行和 12px 文字（约 32px 高），图标列、文字列仍分别与顶部快捷按钮对齐。桌面端菜单宽 280px，刚好容纳两个快捷按钮；移动端仍按 100vw - 24px 铺开。播放定时、导航、修改密码和退出登录会先收起菜单。
- 头像菜单里的「控制台」只对用户组为 `administrator` 的账号展示；普通用户看不到入口。

## 本地持久化键

- LocalStorage：`jwt-token`、`nsfwMode`、`sortOption`、`workFilters`、`sortByFavourites`、`listMode`、`detailMode`、`showLabel`。
- SessionStorage：`sleepTime`、`sleepMode`。
- 修改键名时必须考虑旧用户本地状态；读取失败或非法 JSON 应回退默认值。

## 命名规则（与后端共用）

| 边界 | 规则 | 示例 |
| --- | --- | --- |
| 第一方 REST 请求、响应、查询参数、Socket 数据 | `snake_case`，包括嵌套字段和作为字段名使用的排序选项 | `updated_at`、`dl_count`、`review_text`、`page_size`、`track_id` |
| 第一方 URL 路径段 | `kebab-case` | `/api/history/by-track` |
| JavaScript 内部变量、函数、领域对象属性 | `camelCase`；类和 Vue 组件名用 `PascalCase` | `updatedAt`、`getWorkMetadata`、`AudioEngine` |
| 常量、Socket 事件、IPC 消息类型、Vuex mutation 名 | `UPPER_SNAKE_CASE` | `HISTORY_UPDATED`、`SET_QUEUE` |
| 新增数据库表、列、视图 | `snake_case` | `t_review.updated_at` |

- 前后端共享的字段只定义一种拼写；例如进度排序和响应都叫 `updated_at`，按原始时间排序、显示时格式化。不要增加旧字段别名或同时接受两种拼写。
- 携带 API 数据的对象保留 `snake_case`；仅在进入内部模型（例如播放器 Vuex 状态）时显式映射，不递归改整份对象。ID 字典键、用户文本、Vue/Quasar 和外部接口规定的字段不是要重命名的字段。
- 已有浏览器存储键、数据库对象、持久化配置键及第三方协议不因代码命名整理自动迁移。失效排序偏好按当前默认值处理，不把旧 API 字段翻译成新字段。
- 修改跨端契约时，同步修改生产方、消费方和测试；已有实现改名不通过同时输出旧名兜底。

## 编码约定

- ES modules、2 空格缩进，无 TypeScript。
- 使用 `jsconfig.json` 别名：`src/*`、`components/*`、`layouts/*`、`pages/*`、`assets/*`、`boot/*`。
- 组件设置稳定的 `name`，尤其是依赖 `keep-alive include="Works"` 的页面。
- 新增 Quasar 插件、boot 文件或全局 CSS 时同步修改 `quasar.config.js`。
- 事件监听器、计时器、Socket 监听和工作区全局监听必须在卸载时清理。
- 对外请求失败时沿用现有做法：401 交给会话边界，其他错误通过通知展示；不要吞掉用户可见错误。
- UI 样式必须执行文件顶部的“最高优先级：Quasar-first UI”；不得再用模糊的“尽量”降低约束。
- 所有的代码修改不要考虑迁移问题，如有需要直接告诉我手动迁移的方法即可

## 验证清单

- 修改前端代码后运行 `npm test`。
- 每次 UI 修改都检查样式 diff，确认新增 CSS 无法由 Quasar 组件属性、工具类或项目现有主题类替代。
- 涉及构建配置、路由、PWA、Nginx 或依赖时运行 `npm run build`，确认 SPA 和 PWA 都能生成。
- 临时启动 `kikoeru-express`，至少手动验证：登录、作品列表、详情面板、播放/暂停/seek、歌词、历史、管理后台扫描状态。
- 涉及认证变更时验证：401 退登、主动退登、修改自己密码、账户禁用后的 Socket 断开。
- 涉及移动端 UI 时检查窄屏、触摸、软键盘和播放器/详情面板互斥。
- `npm test` 的播放器测试用模拟媒体与网络，不替代真实浏览器的端到端播放验证。

## 易踩坑

- 不要改回 Socket 默认仅尝试 WebSocket；当前顺序是为了代理环境下的轮询兜底。
- 不要用 `elementPlaying` 直接写入 `playing`；否则缓冲、seek、换源会被误判为用户暂停。
- 不要在路由切换或播放器组件卸载时调用 `stop()`。
- 退出登录必须清 Axios 头和 Socket，不能只删除 LocalStorage。
- 媒体和封面 URL 必须带 token 查询参数。
- `WorkPanel` 加载元数据和曲目树是两次请求；切换作品后要检查 `workid` 是否仍匹配，避免旧响应覆盖新作品。
- `Works.vue` 被 keep-alive 缓存，`mounted` 不等于每次进入页面；需要每次进入执行的逻辑放在 `activated()`。
- `q-menu` 的内容会被 teleport 到 `body`，`q-menu` 根节点不会带父组件的 scoped `data-v` 属性；不要用 scoped 选择器给 `q-menu` 根节点设置宽度、圆角等样式，应使用 `:global(.q-menu.xxx)` 或组件的公开属性。`UserMenu` 的移动端宽度就是靠 `:global(.q-menu.user-menu)` 生效的。
- 不要直接编辑 `node_modules/`、`dist/` 或 `.quasar/`。
