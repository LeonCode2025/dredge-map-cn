# 《渔帆暗涌》世界互动地图 · 简体中文

[MapGenie 世界地图](https://mapgenie.io/dredge/maps/world)的简中版本。收录 7 个分组、31 个分类、7 个区域和 575 个点位。海图切片、图标、地点说明和配图随工程提供。左下角广告容器及其占位已移除。

[打开在线地图](https://leoncode2025.github.io/dredge-map-cn/) · [逐项中英对照表](docs/locations.csv) · [复核记录与资料来源](REVIEW.md) · [手机截图](docs/mobile.jpg) · [原站简中脚本](release/dredge-cn.user.js)

![桌面地图，默认显示马罗群岛](docs/preview.jpg)

## 直接运行

需要 Node.js 22.13 以上版本和 npm。在仓库根目录执行以下命令。

```sh
npm ci
npm run build
npm start
```

访问 [本地世界地图](http://localhost:3000/dredge/maps/world)。服务也支持根路径和带尾斜杠的地图路径。用 `PORT` 环境变量更改端口。

部署到静态服务器时，将 `dist/` 内的文件一起发布，保持相对目录结构。部署在子目录时使用带尾斜杠的网址。站点打开后，浏览地图、筛选、搜索、查看配图和记笔记均不需要连接 MapGenie。访问 IGN 攻略或第三方分享平台需要联网。

## 使用地图

- 拖动海图平移。将光标移到想看的地点，用触摸板双指捏合或上下滚动即可缩放。鼠标滚轮和右下角的加减按钮也可缩放。
- 点击分类或分组标题切换对应地点。在分类下方按区域或出没时间筛选。
- 按 `/` 搜索中文、英文原名或网格编号。例如“大马罗”、`Oarfish`、`J8`。按回车定位第一项。
- 缩到远景时，圆圈中的数字为附近地点总数，点击即可放大。点击地点查看说明和关联点位。图标重叠时可点击弹窗顶部的“附近地点”直接选择，也可用两侧箭头切换。点击配图可看大图和中文图注。
- 右下角的图钉加号可添加笔记，笔记本图标可打开“我的笔记”。右键点击地图空白处也可添加笔记、复制地图链接或网格坐标。
- `?locationIds=272953` 打开鳕鱼神龛，`?locationIds=274027` 打开“痛苦的结局”。地图链接支持 `x`、`y` 和 `zoom` 参数。

独立版使用 Leaflet。笔记只保存在当前浏览器和站点，清除站点数据会删除笔记。新版已移除进度追踪，不再读取或修改旧版的“已找到”记录。

## 在原站模板中加载中文

可安装 [用户脚本](release/dredge-cn.user.js)，或把构建产物 `dist/dredge-cn.js` 放到原站的静态目录，并在首次设置 `window.mapData` 前加载。

```html
<script src="/assets/dredge-cn.js"></script>
```

脚本同时处理内嵌数据、异步点位、界面文本、提示和动态添加的左下角广告，并隐藏右上角的进度追踪面板及手机端入口。原站的图片与海图切片仍由原站提供。独立版额外提供中文海域名图层、截图图注和本机笔记。

## 复核和维护

```sh
npm test
npm run review
npm run test:browser
npm run test:zoom
```

浏览器检查使用 Chromium，默认路径为 `/usr/bin/chromium`，可设置 `CHROMIUM_PATH`。先运行构建命令。检查截图写入 `.cache/`，中英对照表写入 `docs/locations.csv`。

`test:zoom` 检查海岸遮挡、触摸板缩放、视野边界、标记聚合和重叠点位选择。设置 `WEBKIT_PATH` 为 Playwright 配套的 WebKit 可执行文件路径，可加测 WebKit。设置 `MAP_URL` 可以复测已部署的站点。

如果维护者有新的未登录页面和公开接口响应，可用下面的命令与已收录版本对照。

```sh
npm run sync -- /path/to/world.html /path/to/map-526.json
npm run review -- /path/to/world.html /path/to/map-526.json
npm run test:browser -- /path/to/world.html /path/to/map-526.json
```

- `sync` 在 `.cache/` 生成原页面复核副本和 `review.json`，不覆盖发布用首页。旧版内嵌点位的页面只需 HTML。无参数时会尝试直接读取公开页面。网页验证页、个人数据或数量不符会使复核中止。原页副本可能带有第三方脚本，不要公开部署或提交。
- `review` 检查每条译文、坐标、链接、图片和数量。给出原始文件时还会对照源数据检查差异。
- `test:browser` 验证桌面和手机界面。给出原始文件时还会移除归档脚本和联网资源，在浏览器内验证原侧栏及异步数据。

原始显示字段在 `data/world.json`，中文图注在 `data/captions.json`。地名与游戏术语、鱼类、界面分别维护在 `src/terms.js`、`src/fish.js` 和 `src/ui.js`。整段说明及特定词条维护在 `src/translations.json`。更新后重新构建并运行上述检查。

本次以公开归档为版本基准，实时站点仍显示访问验证页。页面、点位和游戏术语的核实范围见[复核记录](REVIEW.md)。第三方依赖声明见 [NOTICE.txt](web/NOTICE.txt)。
