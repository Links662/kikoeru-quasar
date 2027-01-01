# Kikoeru 前端

基于 Vue 3 和 Quasar v2 的音声播放器，支持 SPA 和 PWA。可按作品、进度、社团、标签或声优浏览，支持搜索、排序、收藏、详情面板和 R18 封面打码。播放器提供队列、拖动进度、LRC 歌词和锁屏控制。

## 本地开发

需要 Node.js 22+、npm 10+。先在 `http://localhost:8888` 启动 [kikoeru-express](https://github.com/kikoeru-project/kikoeru-express)。

```bash
npm ci
npm run dev
```

开发服务器默认监听 `8080`，将 `/api`、`/socket.io` 和 `/workbox` 代理到后端。代理和构建配置见 [quasar.config.js](quasar.config.js)。

## 检查与构建

```bash
npm test           # ESLint 和播放器回归测试
npm run test:player # 仅运行模拟媒体事件和网络请求的播放器测试
npm run build      # 同时构建 SPA 和 PWA
npm run build:spa  # 仅生成 dist/spa
npm run build:pwa  # 仅生成 dist/pwa
```

将所选产物目录的内容部署到后端 `dist/`，或参考 [Nginx 示例](docs/nginx/)配置反向代理。Docker 部署由 `kikoeru-deploy` 统一构建前后端。

## 代码入口

- `src/boot/`：主题、HTTP、播放器和 Socket.IO 初始化。
- `src/services/AudioEngine.js`：音频播放、歌词、历史与锁屏控制。
- `src/store/`：播放队列、用户和详情面板状态。
- `src/pages/`、`src/layouts/`、`src/components/`：页面、布局和组件。

## 感谢
本项目为开源项目 [kikoeru](https://github.com/nortonandrews/kikoeru) 的前端部分。

## 声明
本项目作为开源软件，本身不包含任何版权内容或其它违反法律的内容。项目中的程序是为了个人用户管理自己所有的合法数据资料而设计的。
程序作者并不能防止内容提供商（如各类网站）或其它用户使用本程序提供侵权或其它非法内容。程序作者与使用本程序的各类内容提供商并无联系，不为其提供技术支持，也不为其不当使用承担法律责任。

## 许可协议
GNU General Public License v3.0
