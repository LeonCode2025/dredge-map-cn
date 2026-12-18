import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import captions from '../data/captions.json' with {type:'json'}
import world from '../data/world.json' with { type: 'json' }
import { translate } from '../src/copy.js'
import { byId, locations, groups, categories, regions } from '../src/points.js'
import { mapLiteral } from './page.mjs'

const linkPattern = /https:\/\/mapgenie\.io\/dredge\/maps\/world\?locationIds=(\d+)/g
const targets = text => [...(text || '').matchAll(linkPattern)].map(m=>Number(m[1])).sort((a,b)=>a-b)
const numbers = text => ((text || '').match(/\$\d+(?:\.\d+)?|[+]?\d+(?:\.\d+)?%|\b[A-S]-?\d+\b/g) || []).sort()
const display = text => (text || '').replace(linkPattern,'').replace(/\b[A-S]-?\d+\b/g,'')
const times = ids => ids.map(id=>translate(world.tags.find(t=>t.id===id).title)).join('、')
const rawCategories = new Map(world.groups.flatMap(g=>g.categories.map(c=>[c.id,c])))

export function reviewWorld() {
  assert.equal(world.map.id,526)
  assert.equal(groups.length,7)
  assert.equal(categories.size,31)
  assert.equal(regions.size,7)
  assert.equal(locations.length,575)
  assert.equal(byId.size,locations.length)
  const rows = [[
    '点位 ID','分类','网格','区域','英文标题','中文标题','原始说明','中文说明',
    '分类附注原文','分类附注译文','点位链接目标','配图文件','中文图注','IGN 攻略','原始时间标签','筛选时间','纬度','经度','复核备注'
  ]]
  const refs = new Set()
  const conflicts = []
  let links=0, values=0, extraLinks=0
  for (const label of [...groups,...categories.values(),...regions.values(),...world.tags.map(t=>translate(t.title))]) {
    assert.match(label.title ?? label,/\p{Script=Han}/u)
  }
  for (const c of categories.values()) {
    assert.equal(locations.filter(p=>p.category_id===c.id).length,c.locations_count,c.title)
    assert.doesNotMatch(display(c.info),/[a-z]/i,c.title)
    assert.deepEqual(targets(c.info),targets(rawCategories.get(c.id).info))
  }
  for (const source of world.locations) {
    const p=byId.get(source.id)
    const note=[]
    assert.ok(p?.category, String(source.id))
    assert.equal(p.category_id,source.category_id)
    assert.deepEqual(p.ll,[Number(source.latitude),Number(source.longitude)])
    assert.ok(p.ll.every(Number.isFinite))
    assert.ok(p.region || p.region_id===null)
    assert.deepEqual(p.media,source.media)
    assert.equal(p.name,source.title)
    assert.equal(Boolean(p.description),Boolean(source.description))
    assert.doesNotMatch(display(p.title)+display(p.description),/[a-z]/i,String(p.id))
    if (p.id===274044) assert.equal(p.title,'???')
    else assert.match(p.title,/\p{Script=Han}/u,String(p.id))
    const ids=targets(p.description)
    assert.deepEqual(ids,targets(source.description),String(p.id))
    assert.deepEqual(numbers(p.description),numbers(source.description),String(p.id))
    for(const id of [...ids,...targets(p.category.info)]) assert.ok(byId.has(id),p.id+' → '+id)
    links+=ids.length
    values+=numbers(p.description).length
    extraLinks+=targets(p.category.info).length
    for(const file of p.media) {
      assert.match(file,/^[a-z0-9-]+\.(?:png|jpg|jpeg)$/)
      refs.add(file)
    }
    if (!p.description) note.push('原说明为空')
    if (!p.ref) note.push('超出印刷网格')
    if (!p.region) note.push('原站未指定区域')
    if (p.title==='???') note.push('保留原题')
    if (p.title.includes('未知') || p.description?.includes('未知')) note.push('原站未提供确切信息')
    if (p.tags.length && times(p.tags)!==times(p.times)) {
      conflicts.push(p.id)
      note.push('时间标签与说明不同，按说明筛选')
    } else if (p.times.length && !p.tags.length) note.push('按说明补足筛选时间')
    if ([272958,272960].includes(p.id)) note.push('捕捞速度沿用原站，游戏截图有差异')
    if ([272948,272949,272950,272952].includes(p.id)) note.push('补充 1.1.0 版变更')
    rows.push([p.id,p.category.title,p.ref,p.region,p.name,p.title,source.description,p.description,
      rawCategories.get(p.category_id).info,p.category.info,ids.join('、'),p.media.join('、'),p.media.map(file=>captions[file]).join(' '),
      p.ign_page_id && 'https://www.ign.com/wikis/dredge/'+p.ign_page_id,
      times(p.tags),times(p.times),p.latitude,p.longitude,note.join('。')])
  }
  const photos = readdirSync('web/assets/media')
  assert.deepEqual(new Set(photos),refs)
  assert.deepEqual(new Set(Object.keys(captions)),refs)
  for (const caption of Object.values(captions)) assert.match(caption,/\p{Script=Han}/u)
  const tiles = readdirSync('web/assets/tiles',{recursive:true}).filter(f=>f.endsWith('.jpg'))
  assert.equal(tiles.length,1532)
  for (const path of [...tiles.map(f=>'tiles/'+f),...photos.map(f=>'media/'+f)]) {
    const bytes=readFileSync('web/assets/'+path)
    // The media server currently sends JPEG data even for .png file names.
    assert.ok(bytes.readUInt16BE(0)===0xffd8 && bytes.readUInt16BE(bytes.length-2)===0xffd9,path)
  }
  const desc=world.locations.map(p=>p.description).filter(Boolean)
  const stats={
    locations:locations.length, titles:new Set(world.locations.map(p=>p.title)).size,
    descriptions:desc.length, distinctDescriptions:new Set(desc).size,
    empty:locations.length-desc.length, links, extraLinks, values,
    guides:locations.filter(p=>p.ign_page_id).length,
    withMedia:locations.filter(p=>p.media.length).length, photos:refs.size, tiles:tiles.length,
    conflicts
  }
  return {stats, rows}
}

// Optional independent comparison with the original public HTML and API payload.
function compareSources(htmlFile,dataFile) {
  const meta=mapLiteral(readFileSync(htmlFile,'utf8')).data
  const api=JSON.parse(readFileSync(dataFile,'utf8'))
  assert.equal(api.map.id,world.map.id)
  assert.equal(meta.map.id,world.map.id)
  assert.deepEqual(meta.groups.map(g=>g.id),world.groups.map(g=>g.id))
  for(const group of meta.groups) {
    const stored=world.groups.find(g=>g.id===group.id)
    assert.equal(stored.title,group.title)
    assert.deepEqual(group.categories.map(c=>c.id),stored.categories.map(c=>c.id))
    for(const c of group.categories) {
      const item=rawCategories.get(c.id)
      for(const field of ['title','icon','locations_count','info']) assert.equal(c[field]??null,item[field]??null)
    }
  }
  for (const key of ['regions','tags']) {
    assert.deepEqual(api[key].map(p=>[p.id,p.title]),world[key].map(p=>[p.id,p.title]))
  }
  const raw=new Map(api.locations.map(p=>[p.id,p]))
  assert.equal(raw.size,world.locations.length)
  for (const p of world.locations) {
    const src=raw.get(p.id)
    for (const field of ['title','description','latitude','longitude','region_id','category_id','tags','ign_page_id']) {
      assert.deepEqual(src[field]??null,p[field]??null,p.id+' '+field)
    }
    assert.deepEqual(src.media.map(m=>m.file_name),p.media)
  }
  console.log('已与原始页面和接口逐项比对。')
}
function quote(value) {
  let s=String(value??'').replace(/\s*\r?\n/g,' ↵ ')
  if (/^\s*[=+@-]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv[2]) compareSources(process.argv[2],process.argv[3])
  const { stats, rows }=reviewWorld()
  mkdirSync('docs',{recursive:true})
  writeFileSync('docs/locations.csv','\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\n')+'\n')
  console.log(stats)
}
