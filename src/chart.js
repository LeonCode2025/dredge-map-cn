import L from 'leaflet'
import {
  ChevronLeft, ChevronRight, LocateFixed, Menu, Minus, Plus, Search, Share2,
  NotebookText, MapPinPlus, UserRound, X, createElement
} from 'lucide'
import { byId, groups, regions, categories, locations, gridRef } from './points.js'
import captions from '../data/captions.json' with {type:'json'}
import { drawChart } from './tiles.js'

const $ = selector => document.querySelector(selector)
const mobile = matchMedia('(max-width:760px)')
const icons = {
  menu:Menu, user:UserRound, search:Search, plus:Plus, minus:Minus, reset:LocateFixed, share:Share2,
  left:ChevronLeft, right:ChevronRight, note:NotebookText, add:MapPinPlus, x:X
}
function el(tag, parent, text, className) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  parent?.append(node)
  return node
}
function button(parent, label, handler, className) {
  const node = el('button',parent,label,className)
  node.onclick = handler
  return node
}
function decorate(node, name) {
  node.prepend(createElement(icons[name], { 'aria-hidden':'true' }))
  if (node.ariaLabel) node.title = node.ariaLabel
}
for (const node of document.querySelectorAll('[data-icon]')) decorate(node,node.dataset.icon)
let timer
function toast(msg) {
  $('#toast').textContent = msg
  clearTimeout(timer)
  timer = setTimeout(() => { $('#toast').textContent = '' },2600)
}
function dialog(title) {
  $('#heading').textContent = title
  $('#dialog-body').replaceChildren()
  $('#dialog').showModal()
  return $('#dialog-body')
}
function load(key) {
  try {
    const value = JSON.parse(localStorage.getItem('dredge-world:' + key))
    if (Array.isArray(value)) return value
  } catch { toast('无法读取本机记录') }
  return []
}
function save(key, list) {
  try { localStorage.setItem('dredge-world:' + key,JSON.stringify([...list])) }
  catch { toast('无法写入本机存储，记录仅本次有效') }
}
const found = new Set(load('found').filter(id => byId.has(id)))
const notes = load('notes').filter(n => n && typeof n.text==='string' && Array.isArray(n.ll) && n.ll.length===2 && n.ll.every(Number.isFinite))
const left = $('#left-sidebar'), right = $('#right-sidebar'), search = $('#search-input')
function sidebar(panel,open) {
  panel.classList.toggle('closed',!open)
  panel.querySelector('.panel').inert = !open
  const toggle = panel.querySelector('.sidebar-close')
  toggle.ariaLabel = toggle.title = (open?'收起':'展开') + (panel===left?'分类':'进度')
  toggle.ariaExpanded = String(open)
  $('#backdrop').hidden = !mobile.matches || [left,right].every(p => p.classList.contains('closed'))
}
function initPanels() {
  sidebar(left,!mobile.matches)
  sidebar(right,!mobile.matches && innerWidth>1050)
}
initPanels()
mobile.addEventListener('change',initPanels)
for (const panel of [left,right]) {
  const toggle = () => {
    if (mobile.matches) sidebar(panel===right?left:right,false)
    sidebar(panel,panel.classList.contains('closed'))
  }
  panel.querySelector('.sidebar-close').onclick = toggle
  $(panel===left?'#mobile-menu':'#mobile-user').onclick = toggle
}
$('#backdrop').onclick = () => { sidebar(left,false); sidebar(right,false) }
function startSearch() {
  if (mobile.matches) sidebar(right,false)
  sidebar(left,true)
  search.focus()
}
$('#mobile-search').onclick = startSearch

const map = L.map('map',{
  zoomControl:false, attributionControl:false, minZoom:9, maxZoom:17, zoomSnap:0,
  zoomDelta:.5, maxBounds:[[.535,-.86],[.82,-.55]], maxBoundsViscosity:1, fadeAnimation:false,
})
drawChart(map)
const home = [.70398670982156,-.7015]
function padding() {
  const width = p => mobile.matches || p.classList.contains('closed') ? 0 : p.offsetWidth
  return { paddingTopLeft:[width(left)+20,25], paddingBottomRight:[width(right)+20,25] }
}
function center(ll,zoom) {
  map.stop()
  const {paddingTopLeft:a,paddingBottomRight:b} = padding()
  const offset = L.point(b).subtract(a).divideBy(2)
  map.setView(map.unproject(map.project(ll,zoom).add(offset),zoom),zoom,{animate:false})
}
function reset() {
  map.closePopup()
  center(home,mobile.matches ? 14 : 15)
}
function scalePins() {
  const scale = Math.min(1, Math.max(.5, .86 * (2 ** ((map.getZoom()-15) * .28))))
  $('#map').style.setProperty('--pin-scale',scale)
}
map.on('zoomend',scalePins)
reset()
$('#reset').onclick = reset
$('#zoom-in').onclick = () => map.zoomIn()
$('#zoom-out').onclick = () => map.zoomOut()
const visible = new Set(categories.keys())
const region = $('#region'), time = $('#time')
for (const [id,title] of regions) el('option',region,title).value = id
function included(p) {
  return visible.has(p.category_id) && (!region.value || p.region_id===Number(region.value)) &&
    (!time.value || !p.times.length || p.times.includes(Number(time.value))) &&
    (!$('#hide-found').checked || !found.has(p.id))
}

function sprite(c, type) {
  const glyph = type==='glyph'
  const pos = glyph?c.glyph:c.sprite
  const unit = glyph?18/96:30/66
  const tag = el('span',null,'',glyph?'glyph':'marker-sprite')
  tag.style.backgroundPosition = -pos.x*unit+'px '+ -pos.y*unit+'px'
  tag.style.backgroundSize = (768*unit)+'px '+ (832*unit)+'px'
  return tag
}
const pins = new Map()
let selected, placing = false
for (const p of locations) {
  const icon = L.divIcon({ className:'pin', html:sprite(p.category), iconSize:[30,40],iconAnchor:[15,40] })
  const marker = L.marker(p.ll,{icon, riseOnHover:true,keyboard:true,autoPanOnFocus:false})
  marker.on('click', () => openPoint(p))
  marker.on('contextmenu', () => {
    toggleFound(p)
    toast((found.has(p.id)?'已找到 · ':'已取消标记 · ')+p.title)
  })
  marker.bindTooltip(p.title, {direction:'top',offset:[0,-39]})
  marker.on('add',() => {
    const node = marker.getElement()
    node.ariaLabel = [p.title,p.ref].filter(Boolean).join(' · ')
    node.dataset.id = p.id
  })
  pins.set(p.id,marker)
}
function update() {
  map.closePopup()
  for (const p of locations) {
    const marker = pins.get(p.id)
    if (included(p)) {
      marker.addTo(map)
      marker.getElement().classList.toggle('found',found.has(p.id))
    } else marker.remove()
  }
  for (const b of document.querySelectorAll('.category-item')) b.ariaPressed=String(visible.has(Number(b.dataset.id)))
  $('#count').textContent = found.size+' / '+locations.length
  $('progress').max=locations.length
  $('progress').value=found.size
  const active = [region,time].filter(n=>n.value).map(n=>n.selectedOptions[0].textContent)
  $('#filter-status').hidden=!active.length
  $('#filter-status').textContent = active.join(' · ')+' ×'
}
for (const g of groups) {
  const heading = el('h2',$('#categories'),'','group-heading')
  button(heading,g.title,() => {
    const all = g.categories.every(c => visible.has(c.id))
    for (const c of g.categories) all?visible.delete(c.id):visible.add(c.id)
    update()
  })
  const box = el('div',$('#categories'),'','group-categories')
  for (const c of g.categories) {
    const item = button(box,'',() => {
      if (visible.has(c.id)) visible.delete(c.id)
      else visible.add(c.id)
      update()
    },'category-item')
    item.dataset.id=c.id
    item.ariaLabel=c.title
    item.append(sprite(c,'glyph'))
    el('span',item,c.title,'title')
    el('span',item,String(c.locations_count),'bubble')
  }
}
function clearFilters() { region.value=time.value='' }
$('#show-all').onclick = () => {
  clearFilters()
  $('#hide-found').checked=false
  for (const key of categories.keys()) visible.add(key)
  clearSearch()
  update()
}
$('#hide-all').onclick=() => { visible.clear();clearSearch();update() }
$('#hide-found').onchange=update
$('#filter-status').onclick=() => { clearFilters();update() }
time.onchange=update
region.onchange=() => {
  update()
  const list = locations.filter(p => p.region_id===Number(region.value))
  if (region.value && list.length) {
    if (mobile.matches) sidebar(left,false)
    map.fitBounds(list.map(p=>p.ll),{...padding(),maxZoom:15})
  }
}

function renderText(parent, text) {
  // Only source location links and bold labels are interpreted; user text stays plain.
  for (const token of text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https:\/\/mapgenie\.io\/dredge\/maps\/world\?locationIds=\d+\))/g)) {
    const match = token.match(/^\[([^\]]+)\]\(.+locationIds=(\d+)\)$/)
    if (match && byId.has(+match[2])) {
      const a = el('a',parent,match[1])
      a.href=link(+match[2])
      a.onclick=e=>{ e.preventDefault();openPoint(byId.get(+match[2]),true) }
    } else if (token.startsWith('**')) el('b',parent,token.slice(2,-2))
    else parent.append(token)
  }
}
function toggleFound(p) {
  if (found.has(p.id)) found.delete(p.id)
  else found.add(p.id)
  save('found',found)
  update()
  listResults()
}
function openPoint(p,focus=false,neighbors) {
  map.closePopup()
  if (!included(p)) {
    visible.add(p.category_id)
    clearFilters()
    if (found.has(p.id)) $('#hide-found').checked=false
    update()
  }
  if (mobile.matches) sidebar(left,false)
  if (focus) center(p.ll,Math.max(map.getZoom(),15))
  const marker = pins.get(p.id)
  marker.closeTooltip()
  const node = marker.getElement()
  node.classList.add('active')
  selected=p
  const detail=el('article',null,'','detail')
  detail.dataset.id=p.id
  const point=map.latLngToLayerPoint(p.ll)
  const nearby=neighbors ?? locations.filter(q=>included(q) && point.distanceTo(map.latLngToLayerPoint(q.ll))<24)
  if (nearby.length>1) {
    const nav=el('nav',detail)
    const i=nearby.indexOf(p)
    function step(delta) { openPoint(nearby[(i+delta+nearby.length)%nearby.length],false,nearby) }
    const prev=button(nav,'',()=>step(-1))
    prev.ariaLabel='上一条'
    decorate(prev,'left')
    el('span',nav,'附近地点 '+(i+1)+' / '+nearby.length)
    const next=button(nav,'',()=>step(1))
    next.ariaLabel='下一条'
    decorate(next,'right')
  }
  el('h3',detail,p.title)
  el('small',detail,[p.category.title,p.region,p.ref].filter(Boolean).join(' · '))
  if (p.times.length && !p.description?.includes('出没时间')) {
    el('small',detail,' · '+(p.times.length === 2 ? '全天' : p.times[0] === 53 ? '白天' : '夜晚'))
  }
  if (p.description) renderText(el('div',detail,'','text'),p.description)
  if (p.category.info) renderText(el('div',detail,'','category-info'),p.category.info)
  if (p.ign_page_id) {
    const a=el('a',detail,'查看 IGN 英文攻略 ↗','guide')
    a.href='https://www.ign.com/wikis/dredge/'+p.ign_page_id
    a.rel='noopener noreferrer'
    a.target='_blank'
  }
  for (const file of p.media) {
    const path='./assets/media/'+file
    const photo = button(detail,'',() => {
      const body=dialog(p.title)
      const img=el('img',body)
      img.alt=p.title
      img.src=path
      el('p',body,captions[file],'caption')
    },'photo')
    const thumb=el('img',photo)
    thumb.alt=p.title+' · 查看大图'
    thumb.src=path
    thumb.height=145
  }
  const actions=el('div',detail,'','actions')
  const done=found.has(p.id)
  const check=button(actions,done?'已找到 · 取消标记':'标为已找到',() => {
    toggleFound(p)
    if (included(p)) openPoint(p)
  },'done')
  check.ariaPressed=String(done)
  button(actions,'笔记',()=>editNote(p.ll))
  button(actions,'分享',()=>copy(link(p.id)))
  const pad=padding()
  const popup=L.popup({
    offset:[0,-34],maxWidth:330,
    autoPanPaddingTopLeft:pad.paddingTopLeft,autoPanPaddingBottomRight:pad.paddingBottomRight,
  }).setLatLng(p.ll).setContent(detail).openOn(map)
  const close=popup.getElement().querySelector('.leaflet-popup-close-button')
  close.ariaLabel=close.title='关闭'
  popup.on('remove',()=>{ node.classList.remove('active');selected=null })
}

function listResults() {
  const q=search.value.trim().toLowerCase()
  const box=$('#search-results-wrapper')
  $('#categories').hidden=$('#filters').hidden=!!q
  $('#search-close').hidden=box.hidden=!q
  box.replaceChildren()
  if (!q) return
  const list=locations.filter(p=>[p.title,p.name,p.ref,p.category.title,p.region,p.description?.replace(/https:[^)]+/g,'')].some(t=>t?.toLowerCase().includes(q)))
  list.sort((a,b)=>Number(b.title===q)-Number(a.title===q))
  el('h2',box,list.length?'搜索结果 · '+list.length:'没有匹配结果')
  for (const p of list) {
    const item=button(box,'',()=>openPoint(p,true),'result')
    item.dataset.id=p.id
    item.ariaLabel=p.title
    item.append(sprite(p.category,'glyph'))
    el('span',item,(found.has(p.id)?'✓ ':'')+p.title)
    el('em',item,p.category.title)
    el('small',item,p.ref)
  }
}
function clearSearch(){ search.value=''; listResults() }
search.oninput=listResults
$('#search-close').onclick=clearSearch
$('#search-wrapper').onsubmit=e=>{
  e.preventDefault()
  if (search.value.trim()) $('.result')?.click()
  else search.focus()
}
function editNote(ll, existing) {
  const body=dialog((existing?'编辑':'添加')+'笔记 · '+gridRef(...ll))
  const input=el('textarea',body)
  input.value=existing?.text || ''
  input.placeholder='在此记录线索…'
  input.maxLength=500
  input.focus()
  button(body,'保存',()=>{
    if (!input.value.trim()) return input.focus()
    if (existing) existing.text=input.value.trim()
    else notes.push({ll,text:input.value.trim()})
    save('notes',notes)
    drawNotes()
    $('#dialog').close()
  },'action')
  if (existing) button(body,'删除',()=>{
    notes.splice(notes.indexOf(existing),1)
    save('notes',notes)
    drawNotes()
    $('#dialog').close()
  },'action')
}
const noteLayer=L.layerGroup().addTo(map)
function drawNotes(){
  noteLayer.clearLayers()
  for(const note of notes){
    const html=createElement(NotebookText)
    const marker=L.marker(note.ll,{icon:L.divIcon({className:'note-pin',html,iconSize:[28,28]})}).addTo(noteLayer)
    marker.bindTooltip(el('span',null,note.text.slice(0,50)))
    marker.getElement().ariaLabel='编辑笔记'
    marker.on('click',()=>editNote(note.ll,note))
  }
}
$('#notes').onclick=()=>{
  const body=dialog('我的笔记')
  if(!notes.length) el('p',body,'点击地图右下角的添加笔记按钮，再选择位置。也可以在地点详情里添加笔记。')
  for(const note of notes)button(body,gridRef(...note.ll)+' · '+note.text.slice(0,34),()=>{
    if(mobile.matches)sidebar(right,false)
    center(note.ll,16)
    editNote(note.ll,note)
  },'result')
}
function place(state) {
  placing=state
  $('#map').classList.toggle('placing',state)
  $('#note').ariaPressed=String(state)
  if(state)toast('点击地图添加笔记，再按一次取消')
}
$('#note').onclick=()=>place(!placing)
map.on('click',e=>{
  if(placing){place(false);editNote([e.latlng.lat,e.latlng.lng])}
})
map.on('contextmenu',e=>{
  place(false)
  const ll=[e.latlng.lat,e.latlng.lng]
  const ref=gridRef(...ll)
  const body=dialog(ref?'网格 '+ref:'地图选项')
  const options=el('div',body,'','map-options')
  const action=(title,fn)=>button(options,title,()=>{ $('#dialog').close();fn() },'action')
  action('添加笔记',()=>editNote(ll))
  action('复制此处的地图链接',()=>copy(link(null,e.latlng)))
  if(ref) action('复制网格坐标',()=>copy(ref))
})

function link(id,position) {
  const url=new URL(location.href)
  url.search=url.hash=''
  if (id) url.searchParams.set('locationIds',id)
  else {
    const {lat,lng}=position || map.getCenter()
    url.searchParams.set('x',lng.toFixed(9))
    url.searchParams.set('y',lat.toFixed(9))
    // Original MapGenie URL zoom uses 512 px tiles, Leaflet uses 256 px.
    url.searchParams.set('zoom',(map.getZoom()-1).toString())
  }
  return url.href
}
async function copy(text) {
  try {await navigator.clipboard.writeText(text);toast('已复制')}
  catch {window.prompt('复制以下内容',text)}
}
$('#share').onclick=()=>copy(link(selected?.id))
$('#embed-button').onclick=()=>{
  const body=dialog('嵌入地图')
  el('p',body,'将下方代码粘贴到你的网站中即可嵌入这张地图。请先将地图部署到可访问的网址。')
  const code=el('textarea',body)
  code.readOnly=true
  code.value='<iframe title="渔帆暗涌互动地图" src="'+link(selected?.id)+'" width="100%" height="500"></iframe>'
  button(body,'复制嵌入代码',()=>copy(code.value),'action')
}
for (const anchor of document.querySelectorAll('.social a.social-item')) {
  const url=new URL(anchor.href)
  for (const [k,v] of url.searchParams) {
    if (v.startsWith('https://mapgenie.io/dredge/maps/world')) url.searchParams.set(k,location.href)
    else if (['title','text'].includes(k)) url.searchParams.set(k,'渔帆暗涌互动地图 | MapGenie')
  }
  if (url.hostname === 'bsky.app') url.searchParams.set('text','渔帆暗涌互动地图 | MapGenie '+location.href)
  anchor.href=url.href
}
$('#tutorial-button').onclick=()=>{
  const body=dialog('使用帮助')
  for (const line of [
    '点击分类或分组标题显示、隐藏地点。按 / 搜索中文、英文或网格坐标，回车定位第一条结果。',
    '滚轮或双指缩放，拖动海图平移。点击图标查看详情，位置接近时可用箭头切换。',
    '按出没时间筛选时，优先采用地点说明中的时间，其次采用原站标签。没有时间信息的地点始终保留。',
    '右键点击或长按地点可快速标记。在空白处打开右键菜单可添加笔记或复制坐标。笔记与探索进度仅保存在本机浏览器，登录和注册将打开原站，不会自动同步。',
  ]) el('p',body,line)
}
document.addEventListener('keydown',e=>{
  if($('#dialog').open)return
  if(e.key==='/' && e.target!==search){e.preventDefault();startSearch()}
  if(e.key==='Enter' && e.target===$('#embed-button'))$('#embed-button').click()
  if(e.key==='Escape'){
    place(false)
    if(mobile.matches && !search.value)$('#backdrop').click()
  }
})
function followLink(){
  const query=new URLSearchParams(location.search)
  const p=byId.get(Number(query.get('locationIds')?.split(',')[0]))
  if(p)return openPoint(p,true)
  const [lat,lng,z]=query.has('zoom')
    ? [Number(query.get('y')),Number(query.get('x')),Number(query.get('zoom'))+1]
    : location.hash.slice(1).split(',').map(Number)
  if(lat>.5&&lat<.9&&lng>-.9&&lng<-.5&&Number.isFinite(z))map.setView([lat,lng],z,{animate:false})
}
update()
drawNotes()
followLink()
window.addEventListener('hashchange',followLink)
