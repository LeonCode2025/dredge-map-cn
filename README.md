# 渔帆暗涌 · MapGenie 简体中文地图

目标页面为 [DREDGE World](https://mapgenie.io/dredge/maps/world)。这里有可在原页面加载的简中脚本、基于公开 HTML 的构建工具，以及一份能离线运行的独立示意图。

**当前状态**　开发环境访问原站时被网络策略拦截。原站路径只用测试样例做了验证，尚未取得真实网页、全量地点说明和游戏官方简中词库。不能将以下示意图或测试覆盖率视为原站复刻成果。详见[复核记录](REVIEW.md)。

## 在原页面使用简中脚本

下载 [dredge-cn.user.js](release/dredge-cn.user.js)。可以通过用户脚本管理器安装，在原网址打开地图。站点维护者也可直接在原页面的 `<head>` 内、首次赋值 `window.mapData` 和加载地图程序前引入脚本。下例假设已把构建出的文件部署到站点的 `/assets/`。

```html
<script src="/assets/dredge-cn.js"></script>
```

脚本在地图建立搜索索引前翻译显示字段，保留标识、坐标、图标和链接。后续弹窗、搜索提示和按钮由 DOM 观察器处理。脚本会移除匹配的左下角广告节点并取消相应留白。它不请求第三方翻译服务，也不修改账户、订阅或游戏存档。

## 从原页生成中文 HTML

安装 Node.js 22.13 以上版本和 npm。在项目根目录执行以下命令。联网构建另需 curl 和原站访问权限。

```sh
npm ci
npm run sync
npm start
```

也可以使用从原站取得的、未登录状态的原始 HTML。请使用包含 JSON 赋值 `window.mapData = {...}` 的网页源代码，勿提交带会话数据的网页、Cookie 或 HAR。

```sh
npm run sync -- ./world.local.html
npm start
```

- 输出页面为 `dist/index.html`。服务默认监听端口 3000，支持根路径和 `/dredge/maps/world`。可用 `PORT` 改端口。
- 该模式保留原站脚本和样式引用，借助原页基地址加载资源，依赖原站图块、API 和跨域配置。要保留登录、云同步等同源功能，优先在站点自己的模板中加载脚本。只处理自己信任的 HTML，输出页会执行其脚本。
- `.cache/review.json` 记录源数据地点数、翻译前后对比、匹配的广告节点数和仍含英文的条目。检查 `review` 列表，在 `src/translations.json` 中以英文原文为键添加经确认的完整译文，重新运行构建。该文件优先于通用词表。未匹配的完整句子保留原文。
- 当前工具对非地图页、缺失地点数据的页面和已识别的个人数据会停止构建。失败时不会用示意图冒充原页，也不会覆盖之前的 `dist/index.html`。请以命令退出状态和当次报告为准。
- 不要把爬取的 HTML 当作可直接公开发布的文件。发布前检查页面内的个人化设置、动态令牌和外部服务策略。

## 独立示意图

![独立中文海图桌面截图](docs/preview.jpg)

```sh
npm ci
npm run build
npm start
```

`npm run build` 会将独立海图写入 `dist/index.html`，覆盖同目录下先前生成的原页版本。独立海图的资源都在本地，也可以直接打开构建后的 HTML。保留同目录的样式、脚本、SVG 和许可文件。使用 HTTP 服务可以获得更稳定的进度存储与剪贴板体验。

- 收录 58 条记录，分布在 30 个参考位置。通过中文、英文或网格坐标搜索。按 `/` 聚焦搜索框，按回车定位首条结果。
- 点击带数字的标记，用左右箭头切换同地的任务、书籍和地点。进度通过 localStorage 保存，仅对当前浏览器的对应站点有效。
- 快速定位可切换海域。右上角可关闭网格、隐藏海域名、复制当前视野或已打开地点的链接。
- 独立数据见 `src/points.js`，轮廓与制图逻辑见 `src/islands.js` 和 `scripts/atlas.mjs`。Leaflet 和 Lucide 的许可见 [NOTICE](web/NOTICE.txt)。

## 验证和维护

```sh
npm run build
npm test
npm run test:browser
npm audit
```

浏览器测试使用本机 Chromium，默认路径为 `/usr/bin/chromium`，也可设置 `CHROMIUM_PATH`。测试自动启动临时静态服务器，输出桌面和手机截图到 `.cache/`。原站接入测试使用 [最小样例](test/sample.html)，不访问线上账户。

界面文案位于 `src/ui.js`，地名、任务和道具位于 `src/terms.js`，鱼名位于 `src/fish.js`。修改词表后重新运行 `npm run build` 并更新 `release/dredge-cn.user.js`。广告选择器集中在 `src/selectors.js`。
