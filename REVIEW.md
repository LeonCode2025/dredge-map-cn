# 中文版复核记录

## 已检查

| 范围 | 检查结果 |
| --- | --- |
| 词表 | 867 个归一化键。检查大小写、弯引号、复合标题、数量、重复处理和 Markdown 链接。 |
| 独立地图 | 58 条记录均有中文标题和中文说明，编号唯一，坐标在网格内，所有关联地点均存在。 |
| 桌面与手机 | 在 Chromium 的 1366 × 850 和 390 × 844 视口检查首屏、图标间距和地点弹窗。验证分类筛选、中英文搜索、聚合点位切换、标记完成、刷新后进度、图层与指定地点链接。 |
| 原页处理样例 | 测试中两个地点的标识、图标和坐标保留，中文搜索可用。左栏广告容器和嵌套广告节点被移除，重新插入时也会删除。故意留出的英文句子进入报告。 |
| 范围保护 | 输入缺少地图数据时终止。测试中的个人笔记、脚本、链接和内部标识保留。 |

## 译法复核

| 原文 | 目前用词 | 处理方式 |
| --- | --- | --- |
| DREDGE / Dredge Spot | 渔帆暗涌 / 打捞点 | 区分游戏名和地图操作，按完整词条匹配。 |
| Greater Marrow / Little Marrow | 大马罗 / 小马罗 | 两个港口分别对应 J8 和 K8，避免混写为整个马罗群岛。 |
| Research Part / Research Assistant | 研究部件 / 研究助理 | 区分升级材料和任务。 |
| Oarfish / Gulper Eel / Goliath Tigerfish / Coelacanth | 皇带鱼 / 吞噬鳗 / 巨型虎鱼 / 腔棘鱼 | 四个珍奇鱼类条目按 P3、F4、E12、Q12 分列，说明中标明参考位置。 |
| Found / Hide Found | 已找到 / 隐藏已找到的地点 | 地图记录和游戏存档分开表述。 |

英文名称和网格位置参考了公开的 [Dredge Matey Map 数据目录](https://github.com/HPfan26/dredge-matey-map/tree/main/src/data) 和[游戏海图参考](https://github.com/HPfan26/dredge-matey-map/blob/main/public/assets/dredge-map.png)。独立版只标示部分地点，任务与书籍通常归在委托人或领取处，蒙面人与鱼类按参考网格标示。原站集成依据公开的 [MapGenie 数据格式示例](https://github.com/WakeUpMrAnderson/gta6-map-tools/blob/HEAD/src/lib/scrape.mjs) 和[左栏结构示例](https://github.com/longht021189/game-maps/blob/HEAD/src/inject/mapgenie/styles.css)，不能据此认定目标页使用了完全相同的结构。

## 发布前待核验

1. 当前云环境对目标页的连接返回 HTTP 403。尚未核对原页截图、地图切片、分类数量、地点总数、弹窗全文及左下角广告的实际选择器。独立地图采用单独绘制的 SVG 示意图。
2. 目前的中文术语是人工初译。任务和书名、变异鱼名、扩展内容地名及装备名需在游戏简中版的图鉴、任务日志和港口界面中逐条比对。词表测试不能证明译名与官方版本完全一致。
3. 取得原页后运行 `npm run sync`。对照原数据检查编号、经纬度、分类、搜索与地图缩放。复核 `.cache/review.json` 中的余项，以及动态弹窗和嵌入图片内无法通过 DOM 抽取的文字。
4. 在原站域名下检查样式、地图切片、外部服务与登录状态。切换到手机布局，展开和收起筛选面板，确认广告节点及其占位没有再次出现。
