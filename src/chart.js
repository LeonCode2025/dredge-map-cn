import L from 'leaflet'
import {
  ChevronLeft, ChevronRight, LocateFixed, Menu, Minus, Plus, Search, Share2,
  NotebookText, MapPinPlus, Layers, X, createElement
} from 'lucide'
import { byId, groups, regions, categories, locations, gridRef } from './points.js'
import captions from '../data/captions.json' with {type:'json'}
import { drawChart } from './tiles.js'
import { enableZoom } from './zoom.js'

const $ = selector => document.querySelector(selector)
const mobile = matchMedia('(max-width:760px)')
const icons = {
  menu:Menu, search:Search, plus:Plus, minus:Minus, reset:LocateFixed, share:Share2,
  left:ChevronLeft, right:ChevronRight, note:NotebookText, add:MapPinPlus, layers:Layers, x:X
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
const notes = load('notes').filter(n => n && typeof n.text==='string' && Array.isArray(n.ll) &&
  n.ll.length===2 && n.ll.every(Number.isFinite) && Math.abs(n.ll[0])<=90 && Math.abs(n.ll[1])<=180)
const left = $('#left-sidebar'), search = $('#search-input')
const sidebarToggle = left.querySelector('.sidebar-close')
function sidebar(open) {
  left.classList.toggle('closed',!open)
  $('#app').classList.toggle('with-sidebar',open && !mobile.matches)
  left.querySelector('.panel').inert = !open
  sidebarToggle.ariaLabel = sidebarToggle.title = open ? '收起分类' : '展开分类'
  sidebarToggle.ariaExpanded = $('#mobile-menu').ariaExpanded = String(open)
  $('#backdrop').hidden = !mobile.matches || !open
}
sidebar(!mobile.matches)
mobile.addEventListener('change',() => sidebar(!mobile.matches))
sidebarToggle.onclick = $('#mobile-menu').onclick = () => sidebar(left.classList.contains('closed'))
$('#backdrop').onclick = () => sidebar(false)
function startSearch() {
  sidebar(true)
  search.focus({preventScroll:true})
  left.querySelector('.panel').scrollTop = 0
  search.select()
}
$('#mobile-search').onclick = startSearch

const map = L.map('map',{
  zoomControl:false, attributionControl:false, minZoom:9, maxZoom:17, zoomSnap:0,
  zoomDelta:.5, maxBoundsViscosity:1, fadeAnimation:false, bounceAtZoomLimits:false,
  scrollWheelZoom:false, doubleClickZoom:false, zoomAnimation:false,
})
const limitsForView = drawChart(map)
const zoomInput = enableZoom(map, limitsForView)
const home = [.70398670982156,-.7015]
function center(ll,zoom) {
  zoomInput.finish()
  map.options.maxBounds = limitsForView(zoom)
  map.setView(ll,zoom,{animate:false})
}
function reset() {
  place(false)
  map.closePopup()
  center(home,mobile.matches ? 14 : 15)
}
function scalePins() {
  const scale = Math.min(1, Math.max(.5, .86 * (2 ** ((map.getZoom()-15) * .28))))
  $('#map').style.setProperty('--pin-scale',scale)
  $('#zoom-in').disabled = map.getZoom() >= map.getMaxZoom()
  $('#zoom-out').disabled = map.getZoom() <= map.getMinZoom()
}
let selected, placing = false
map.on('zoomend zoomlevelschange',scalePins)
map.on('zoomstart',()=>{
  map.closePopup()
  $('#map').classList.add('zooming')
})
map.on('zoomend',()=>$('#map').classList.remove('zooming'))
new ResizeObserver(()=>map.invalidateSize({animate:false})).observe($('#map'))
reset()
$('#reset').onclick = reset
$('#zoom-in').onclick = () => zoomInput.step(.5)
$('#zoom-out').onclick = () => zoomInput.step(-.5)
const visible = new Set(categories.keys())
const region = $('#region'), time = $('#time')
for (const [id,title] of regions) el('option',region,title).value = id
function included(p) {
  return visible.has(p.category_id) && (!region.value || p.region_id===Number(region.value)) &&
    (!time.value || !p.times.length || p.times.includes(Number(time.value)))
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
const clusters = L.layerGroup().addTo(map)
// Keep a buffer for dragging. Offscreen pins need no style updates during a
// pinch, and tabbing through the map should visit only the visible area.
let viewport
const Pin = L.Marker.extend({
  update() {
    const node = this.getElement()
    if (!node || !viewport) return L.Marker.prototype.update.call(this)
    const outside = !viewport.contains(this.getLatLng())
    if (outside !== node.classList.contains('offscreen')) node.classList.toggle('offscreen',outside)
    return outside ? this : L.Marker.prototype.update.call(this)
  }
})
function refreshViewport() {
  viewport = map.getBounds().pad(.2)
}
refreshViewport()
map.on('zoom viewreset',refreshViewport)
map.on('move',L.Util.throttle(()=>{
  if ($('#map').classList.contains('zooming')) return
  refreshViewport()
  for (const pin of pins.values()) {
    const node = pin.getElement()
    if (node && node.classList.contains('offscreen') === viewport.contains(pin.getLatLng())) pin.update()
  }
},80))
// Rebuild once after a zoom, never on each animation frame. Use projected
// map coordinates so panning doesn't reshuffle the groups.
function groupPins() {
  clusters.clearLayers()
  const zoom = map.getZoom()
  const groups = []
  for (const p of locations) {
    const node = pins.get(p.id).getElement()
    if (!node) continue
    if (node.hidden) node.hidden = false
    if (zoom >= 14) continue
    const pos = map.project(p.ll)
    const nearby = groups.find(g=>g.pos.distanceTo(pos)<40)
    if (nearby) nearby.points.push(p)
    else groups.push({pos,points:[p]})
  }
  for (const {points} of groups) {
    if (points.length === 1) continue
    for (const p of points) pins.get(p.id).getElement().hidden = true
    const count = String(points.length)
    const icon = L.divIcon({className:'cluster',html:count,iconSize:[32,32]})
    const marker = L.marker(points[0].ll,{icon,title:'放大查看 '+count+' 个地点'})
    marker.on('click',()=>{
      map.closePopup()
      const bounds = L.latLngBounds(points.map(p=>p.ll))
      center(bounds.getCenter(), Math.min(15,Math.max(14,zoom+1.5)))
    })
    marker.addTo(clusters)
    marker.getElement().ariaLabel=marker.options.title
  }
}
map.on('zoomend',groupPins)
for (const p of locations) {
  const icon = L.divIcon({ className:'pin', html:sprite(p.category), iconSize:[30,40],iconAnchor:[15,40] })
  const marker = new Pin(p.ll,{icon, riseOnHover:true,keyboard:true,autoPanOnFocus:false})
  marker.bindTooltip(p.title, {direction:'top',offset:[0,-39]})
  marker.on('click', () => {
    marker.closeTooltip()
    if (placing) { place(false); editNote(p.ll) }
    else openPoint(p)
  })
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
    if (included(p)) marker.addTo(map)
    else marker.remove()
  }
  groupPins()
  for (const b of document.querySelectorAll('.category-item')) b.ariaPressed=String(visible.has(Number(b.dataset.id)))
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
  for (const key of categories.keys()) visible.add(key)
  clearSearch()
  update()
}
$('#hide-all').onclick=() => { visible.clear();clearSearch();update() }
$('#filter-status').onclick=() => { clearFilters();update() }
time.onchange=update
region.onchange=() => {
  update()
  const list = locations.filter(p => p.region_id===Number(region.value))
  if (region.value && list.length) {
    if (mobile.matches) sidebar(false)
    zoomInput.finish()
    map.fitBounds(list.map(p=>p.ll),{paddingTopLeft:[28,58],paddingBottomRight:[53,30],maxZoom:15,animate:false})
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
function openPoint(p,focus=false,neighbors) {
  zoomInput.finish()
  place(false)
  map.closePopup()
  if (!included(p)) {
    visible.add(p.category_id)
    if (region.value && p.region_id!==Number(region.value)) region.value=''
    if (time.value && p.times.length && !p.times.includes(Number(time.value))) time.value=''
    update()
  }
  if (mobile.matches) sidebar(false)
  if (focus || map.getZoom()<14) center(p.ll,Math.max(map.getZoom(),15))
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
    const picker=button(nav,'附近地点 '+(i+1)+' / '+nearby.length,()=>{
      const body=dialog('附近地点')
      for (const q of nearby) {
        const item=button(body,'',()=>{
          $('#dialog').close()
          openPoint(q,false,nearby)
        },'result')
        item.append(sprite(q.category,'glyph'))
        el('span',item,q.title)
        el('em',item,q.category.title)
        if (q===p) item.setAttribute('aria-current','true')
      }
    },'nearby')
    picker.title='选择附近地点'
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
  button(actions,'笔记',()=>editNote(p.ll))
  button(actions,'分享',()=>copy(link(p.id)))
  // Reserve room for the toolbar only when the popup reaches it.
  const low = map.latLngToContainerPoint(p.ll).y > map.getSize().y - $('.controls').offsetHeight
  if (low) detail.classList.add('near-controls')
  const popup=L.popup({
    offset:[0,-34],maxWidth:330,
    autoPanPaddingTopLeft:[mobile.matches?10:18,$('#filter-status').hidden?25:52],
    autoPanPaddingBottomRight:[low?56:18,25],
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
  const grid=/^[a-s](?:-?[0-9]|1[0-5])$/.test(q)
  const list=locations.filter(p=>grid ? p.ref===q.toUpperCase() :
    [p.title,p.name,p.ref,p.category.title,p.region,p.description?.replace(/https:[^)]+/g,'')].some(t=>t?.toLowerCase().includes(q)))
  const exact=p=>Number(p.title.toLowerCase()===q || p.name.toLowerCase()===q)
  list.sort((a,b)=>exact(b)-exact(a))
  el('h2',box,list.length?'搜索结果 · '+list.length:'没有匹配结果')
  for (const p of list) {
    const item=button(box,'',()=>openPoint(p,true),'result')
    item.dataset.id=p.id
    item.ariaLabel=p.title
    item.append(sprite(p.category,'glyph'))
    el('span',item,p.title)
    el('em',item,p.category.title)
    el('small',item,p.ref)
  }
}
function clearSearch(){ search.value=''; listResults() }
search.oninput=listResults
$('#search-close').onclick=clearSearch
$('#search-wrapper').onsubmit=e=>{
  e.preventDefault()
  if (search.value.trim()) $('#search-results-wrapper .result')?.click()
  else search.focus()
}
function editNote(ll, existing) {
  place(false)
  const body=dialog([(existing?'编辑':'添加')+'笔记',gridRef(...ll)].filter(Boolean).join(' · '))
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
    marker.on('click',()=>{marker.closeTooltip();editNote(note.ll,note)})
  }
}
$('#notes').onclick=()=>{
  place(false)
  const body=dialog('我的笔记')
  if(!notes.length) el('p',body,'点击地图右下角的添加笔记按钮，再选择位置。也可以在地点详情里添加笔记。')
  for(const note of notes)button(body,[gridRef(...note.ll),note.text.slice(0,34)].filter(Boolean).join(' · '),()=>{
    center(note.ll,16)
    editNote(note.ll,note)
  },'result')
}
function place(state) {
  placing=state
  $('#map').classList.toggle('placing',state)
  $('#note').ariaPressed=String(state)
  if(state) {
    map.closePopup()
    toast('点击地图添加笔记，再按一次取消')
  } else if ($('#toast').textContent.startsWith('点击地图添加笔记')) toast('')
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
    '默认显示中文海图。点击右下角的图层按钮可对照原版英文海图，再点一次切回。切换时保留视野、筛选和笔记。',
    '点击分类或分组标题显示、隐藏地点。按 / 搜索中文、英文或网格坐标，回车定位第一条结果。',
    '拖动海图平移，使用滚轮、触摸板双指滚动或捏合缩放。点击数字可放大这片区域。图标重叠时，点击弹窗中的“附近地点”选择地点，也可以用箭头切换。',
    '按出没时间筛选时，优先采用地点说明中的时间，其次采用原站标签。没有时间信息的地点始终保留。',
    '右键点击地图空白处可添加笔记或复制坐标。右下角的工具栏可以添加和查看笔记。笔记只保存在本机浏览器。',
  ]) el('p',body,line)
}
document.addEventListener('keydown',e=>{
  if($('#dialog').open)return
  if(e.key==='/' && e.target!==search){e.preventDefault();startSearch()}
  if(e.key==='Enter' && e.target===$('#embed-button'))$('#embed-button').click()
  if(e.key==='Escape'){
    place(false)
    if (e.target===search && search.value) {e.preventDefault();clearSearch()}
    else if (mobile.matches) sidebar(false)
  }
})
function followLink(){
  const query=new URLSearchParams(location.search)
  const p=byId.get(Number(query.get('locationIds')?.split(',')[0]))
  if(p)return openPoint(p,true)
  const [lat,lng,z]=query.has('zoom')
    ? [Number(query.get('y')),Number(query.get('x')),Number(query.get('zoom'))+1]
    : location.hash.slice(1).split(',').map(Number)
  if(lat>.5&&lat<.9&&lng>-.9&&lng<-.5&&Number.isFinite(z)) {
    map.closePopup()
    center([lat,lng],Math.min(map.getMaxZoom(),Math.max(map.getMinZoom(),z)))
  }
}
update()
drawNotes()
followLink()
window.addEventListener('hashchange',followLink)
