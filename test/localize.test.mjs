import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { load } from 'cheerio'
import { translate, dictionary, localizeData } from '../src/copy.js'
import { locations, gridRef } from '../src/points.js'
import { makePage, mapLiteral } from '../scripts/page.mjs'

const sample = readFileSync(new URL('sample.html', import.meta.url), 'utf8')
test('中文术语、拼写变体和组合标题', () => {
  for (const [en, zh] of [
    ['THE MARROWS','马罗群岛'], ['Devil’s Spine', '恶魔之脊'], ['Dredge Spot', '打捞点'],
    ['Research Part #10','研究部件 #10'], ['Figure in Blue', '蓝袍人'],
    ['Search...', '搜索…'], ['  Hide All  ', '  全部隐藏  '], ['Oarfish (Gale Cliffs)', '皇带鱼 (盖尔悬崖)'],
    ['4 Locations', '4 个地点'], ['**Reward:** 2x Lumber', '**奖励：** 2x 木材'],
  ]) assert.equal(translate(en), zh)
})

test('全部词条可重复处理，不产生二次翻译', () => {
  for (const [source, zh] of dictionary) {
    assert.equal(translate(source), zh, source)
    assert.equal(translate(zh), zh, source)
  }
})
test('不改写链接、代码、未知句子、个人笔记和定位字段', () => {
  const description = '**Location:** [Greater Marrow](https://mapgenie.io/dredge/maps/world?locationIds=42)'
  assert.equal(translate(description), description.replace('Greater Marrow','大马罗').replace('Location:', '地点：'))
  assert.equal(translate('Search for the fish near the rock.'),'Search for the fish near the rock.')
  assert.equal(translate('<a href="/dock" title="Dock">Dock</a>'), '<a href="/dock" title="Dock">码头</a>')
  const data = {title:'Dock', icon:'dock', slug:'dock', notes:[{title:'Dock'}], url:'https://mapgenie.io/dredge'}
  const before = structuredClone(data)
  localizeData(data)
  assert.deepEqual(data, {...before, title:'码头'})
})
test('仅解析 JSON，保留前后脚本与带引号的括号', () => {
  const obj = { title: '}"{', locations: [{id:123}] }
  const script = 'init(); window.mapData = ' + JSON.stringify(obj) + '; after();'
  const {data,start,end} = mapLiteral(script)
  assert.deepEqual(data,obj)
  assert.equal(script.slice(start,end),JSON.stringify(obj))
  assert.equal(script.slice(end),'; after();')
  assert.throws(() => mapLiteral('window.mapData = {x: run()}'))
})
test('生成页面时保留地图标识和坐标，移除左下广告，报告英文余项', () => {
  const {html,audit} = makePage(sample,'')
  const $ = load(html)
  assert.equal($('html').attr('lang'),'zh-CN')
  assert.equal($('title').text(),'渔帆暗涌互动地图 | MapGenie')
  assert.equal($('input').attr('placeholder'),'搜索…')
  assert.equal($('button').attr('title'),'全部显示')
  assert.equal($('#categories').text(),'地点')
  assert.equal($('.user-note').text(),'Greater Marrow')
  assert.equal($('#left-sidebar').attr('class'),'sticky')
  assert.equal($('#blobby-left,.billboard,meta[name=csrf-token]').length,0)
  assert.equal($('base').attr('href'),'https://mapgenie.io/dredge/maps/world')
  const { data } = mapLiteral($('script').last().html())
  assert.equal(data.map.slug,'world')
  assert.equal(data.groups[0].categories[0].icon,'dock')
  assert.equal(data.groups[0].categories[0].title,'码头')
  const p = data.locations[0]
  assert.deepEqual([p.title,p.id,p.category_id,p.latitude,p.longitude],['大马罗',42,4,'0.12','-0.32'])
  assert.equal(audit.locations,2)
  assert.deepEqual(audit.review.map(x => x.source),['Unreviewed sentence.'])
})
test('拒绝不完整页面和带用户信息的输入', () => {
  assert.throws(() => makePage('Access Denied',''))
  assert.throws(() => makePage('<title>DREDGE</title>',''))
  assert.throws(() => makePage(sample.replace('"map":','"user":{"id":1},"map":'),''))
})
test('独立地图的编号、坐标与简中文案', () => {
  assert.equal(new Set(locations.map(p => p.id)).size,locations.length)
  for (const p of locations) {
    assert.match(p.title,/\p{Script=Han}/u)
    assert.doesNotMatch(p.title + p.description,/[a-z]/i)
    assert.notEqual(gridRef(p.x,p.y),'—')
    if (p.parent) assert.ok(locations.some(point => point.name === p.parent))
  }
  const byName = name => locations.find(p => p.name === name)
  for (const [name, ref] of [['Greater Marrow','J8'],['Blackstone Isle','K7'],['Coelacanth','Q12'],['Oarfish','P3']]) {
    const {x,y} = byName(name)
    assert.equal(gridRef(x,y),ref)
  }
})
