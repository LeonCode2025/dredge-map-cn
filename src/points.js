import { translate } from './copy.js'

export const seas = [
  ['The Marrows', 776, 740],
  ['Gale Cliffs', 1100, 1046],
  ['Stellar Basin', 449, 1094],
  ['Twisted Strand', 443, 388],
  ["Devil's Spine", 1123, 362],
  ['The Pale Reach', 676, 1192],
]

// [English key, chart x, chart y, sea, description]. Quests and books are
// attached to their giver / hand-in point, not to a separate pickup.
const ports = [
  ['Greater Marrow', 765, 589, 0, '启航的地方。到鱼贩处卖鱼，找造船匠修理船体，在干船坞升级渔船。'],
  ['Little Marrow', 863, 583, 0, '与大马罗隔水相望。打捞到的小饰品可以卖给这里的商贩。'],
  ['Blackstone Isle', 821, 670, 0, '前往岛上的废弃宅邸拜访收藏家，交付打捞到的遗物。'],
  ['Steel Point', 832, 452, 0, '马罗群岛北侧的小岛。为建筑工人运来木材和布卷，帮她在这里安家。'],
  ['Ingfell', 1004, 866, 1, '位于盖尔悬崖西侧。与退休捕鲸人交谈，了解如何取得炸药。'],
  ['Ruins', 1049, 901, 1, '在英格费尔东南边的废墟里寻找隐士。'],
  ['Old Fortress', 354, 793, 2, '斯特拉尔湾西北侧的旧要塞，研究员在此暂住。'],
  ['Research Outpost', 525, 872, 2, '探索研究前哨站，寻找研究设备。'],
  ['Camp', 441, 220, 3, '红树林中的营地。与飞行员交谈，了解飞机残骸和吸脑怪的线索。'],
  ['Ancient Temple', 1068, 268, 4, '与狂热信徒交谈，寻找三处祭坛，收集无底之焰。'],
  ['Ancient Ruins', 1089, 121, 4, '恶魔之脊北端的古代遗迹。航行时留意周围的火山岩。'],
  ['Central Camp', 677, 1432, 5, '从北面的浮码头向南进入冰区，在此调查探险队的下落。'],
  ['Western Bearing', 525, 1441, 5, '沿冰区西侧的水道寻找探险队的踪迹。'],
  ['Eastern Terminus', 761, 1554, 5, '沿东侧冰道向南航行，在此调查冰封的船员。'],
  ['Southern Locus', 565, 1624, 5, '位于冰区南部，留意冰层中封冻的船员。'],
]
const stores = [
  ['Dusty Pontoon', 1045, 834, 1], ['Starlight Pontoon', 405, 989, 2],
  ['Rickety Pontoon', 550, 271, 3], ['Charred Pontoon', 1198, 305, 4],
  ['Bleak Pontoon', 729, 1253, 5],
].map(p => [...p, '旅行商人停靠在这里。可以出售渔获、修理船体和添置装备。'])
const points = []
function add(category, [name, x, y, region, description], parent) {
  const id = name.toLowerCase().replaceAll("'", '').replace(/[^a-z0-9]+/g, '-')
  points.push({ id, name, title: translate(name), category, x, y, region, description, parent })
}
for (const item of ports) add('dock', item)
for (const item of stores) add('pontoon', item)
add('rig', ['The Iron Rig', 765, 103, 0, '钢铁钻井平台位于马罗群岛以北的公海。靠岸后与工头交谈，了解铁港公司货箱的用途。'])

for (const [category, start, name, hint] of [
  ['main', 'Greater Marrow', 'A Fresh Start', '与镇长交谈。出海捕鱼，把渔获卖给鱼贩，逐步偿还船款。'],
  ['main', 'Greater Marrow', 'Grotesque Fish', '留意泛着彩光的钓鱼点，把捕到的变异鱼交给鱼贩。'],
  ['main', 'Blackstone Isle', 'The Collector', '到废弃宅邸接受委托，使用打捞设备寻找五件遗物。'],
  ['main', 'Ruins', 'Hermitage', '与隐士交谈，进入峡湾打捞家徽。'],
  ['main', 'Old Fortress', 'Research Assistant', '先为研究员捕捉极光水母、发光章鱼和萤火鱿。夜间在海湾内使用拖网捕捞水母。'],
  ['main', 'Camp', 'The Bitter End', '帮助飞行员从坠机地点找回零件，再准备鱼饵引出吸脑怪。'],
  ['main', 'Ancient Temple', 'Flames of the Deep', '按三座祭坛的要求献上渔获，把得到的火焰带回古代神庙。'],
  ['side', 'Greater Marrow', 'Package Delivery', '接受镇长的委托，把包裹交给小马罗的码头工人。'],
  ['side', 'Greater Marrow', 'Caught to Order', '向鱼贩询问订单，按要求交付指定渔获。'],
  ['side', 'Greater Marrow', 'A Place to Rest', '与建筑工人交谈，在钢铁角交付两份木材和两卷布，再送她上岛。'],
  ['side', 'Little Marrow', 'Lost at Sea', '向悲痛的父亲了解失踪孩子的事，寻找一件能让他留作纪念的物品。'],
  ['side', 'Ingfell', 'Best Before', '准备一条康吉鳗，等它不再新鲜、但还没腐烂时交给居民。'],
  ['side', 'Little Marrow', 'Stone Tablets', '从恶魔之脊打捞石碑，带到小马罗交给商贩拼合。'],
  ['side', 'Starlight Pontoon', 'Recording Rarities', '在任何一处浮码头向旅行商人打听珍奇鱼类。捕获后向她报告即可，无需保留鱼。'],
  ['side', 'Bleak Pontoon', 'Icebreaker', '找旅行商人了解破冰器的制作方法，再到冰区寻找零件。'],
  ['side', 'Central Camp', 'Under the Ice', '调查冰封的探险队，寻找能凿开冰层的工具。'],
  ['book', 'Little Marrow', 'Sustainable Fishing', '完成运送包裹的委托后获得。'],
  ['book', 'Greater Marrow', 'Rods, Reels, and Rigs', '与大马罗的鱼贩交谈后获得。'],
  ['book', 'Greater Marrow', 'Correct Engine Operation', '与造船匠交谈后获得。'],
  ['book', 'Steel Point', "The Engineer's Companion", '帮建筑工人在钢铁角安家后，再回来与她交谈。'],
  ['book', 'Little Marrow', 'The Relaxed Mind', '与小马罗的商贩交谈后获得。'],
  ['book', 'Old Fortress', 'Plan for the Future', '完成研究助理任务后获得。'],
  ['book', 'Dusty Pontoon', 'Art of the Silver Tongue', '与旅行商人交谈后获得，其他浮码头也可以。'],
]) {
  const {x,y,region} = points.find(p => p.name === start)
  add(category, [name,x,y,region,hint],start)
}

for (const item of [
  ['Oarfish', 1152, 933, 1, '在盖尔悬崖东南的瀑布后方寻找。需要能在深海捕鱼的钓竿。'],
  ['Gulper Eel', 504, 889, 2, '在研究前哨站附近的深水区寻找。需要能在海沟捕鱼的钓竿。'],
  ['Goliath Tigerfish', 421, 306, 3, '在蜿蜒海岸南部的红树林里寻找。带上炸药清理障碍，并装备红树林钓竿。'],
  ['Coelacanth', 1240, 314, 4, '在恶魔之脊东侧寻找被岩石封住的水道。准备炸药和深海钓竿。'],
]) add('fish', item)
for (const [name,x,y,region,items,book] of [
  ['Figure in Blue', 966, 677, 0, '蓝鲭、虎鲭、蛇鲭', 'Haggling and Bartering: A Guide'],
  ['Figure in Gold', 838, 1004, 1, '红鲷鱼、尖牙鱼、蓝蟹', 'Advanced Fishing'],
  ['Figure in Purple', 402, 466, 3, '大海鲢、鲎、管眼鱼', 'Pushing the Limit: Engines'],
  ['Figure in Red', 897, 167, 4, '鼬鳚、旗鱼、皱鳃鲨', 'Nautical Engineering'],
  ['Figure in White', 822, 1496, 5, '分形冰鱼、陨落群星、苍白攫取者', 'Book of Astral Symbols'],
]) {
  add('figure', [name,x,y,region,'按顺序向蒙面人交付' + items + '。奖励为《' + translate(book) + '》。'])
  add('book', [book,x,y,region,'满足' + translate(name) + '的要求后获得。'],name)
}
export const locations = points

export function gridRef(x,y) {
  const column = Math.floor((x-105)/69.6)
  const row = 15 - Math.floor((y-67)/69.6)
  return column >= 0 && column < 19 && row <= 15 && row >= -9 ? String.fromCharCode(65 + column) + row : '—'
}
