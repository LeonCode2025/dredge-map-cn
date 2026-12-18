import L from 'leaflet'
import {
  Anchor, BookOpen, CircleHelp, CircleCheck, ChevronLeft, ChevronRight, ClipboardList,
  Compass, Eye, EyeOff, Factory, Fish, Flag, Layers, LocateFixed, Menu, Minus, Plus,
  Search, Share2, ShoppingBag, UserRound, X, createElement,
} from 'lucide'
import { translate } from './copy.js'
import { gridRef, locations, seas } from './points.js'

const $ = selector => document.querySelector(selector)
const icons = {
  info: CircleHelp, search: Search, eye: Eye, eyeOff: EyeOff, checkCircle: CircleCheck,
  reset: LocateFixed, plus: Plus, minus: Minus, layers: Layers, share: Share2, x: X,
}
const filters = {
  dock: ['码头', Anchor, '#7bd8f4'], pontoon: ['浮码头', ShoppingBag, '#a9df91'],
  rig: ['钻井平台', Factory, '#fac281'], main: ['主线任务', Flag, '#ff947c'],
  side: ['支线任务', ClipboardList, '#f8cd7a'], figure: ['蒙面人', UserRound, '#d1afff'],
  fish: ['珍奇鱼类', Fish, '#5ee6c5'], book: ['书籍', BookOpen, '#f2aece'],
}
const icon = drawing => createElement(drawing, { 'aria-hidden': 'true' })
const mobile = matchMedia('(max-width:760px)')
function el(name, parent, text) {
  const element = document.createElement(name)
  if (text) element.textContent = text
  parent?.append(element)
  return element
}
function button(parent, title, drawing, handler) {
  const b = el('button', parent)
  b.setAttribute('aria-label', title)
  b.title = title
  b.append(icon(drawing))
  b.onclick = handler
  return b
}
for (const node of document.querySelectorAll('[data-icon]')) node.prepend(icon(icons[node.dataset.icon]))
for (const node of document.querySelectorAll('.control button')) node.title = node.getAttribute('aria-label')
let timer
function toast(text) {
  $('#toast').textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => { $('#toast').textContent = '' }, 2200)
}
function sidebar(open) {
  document.body.classList.toggle('collapsed', !open)
  const toggle = $('#sidebar')
  toggle.setAttribute('aria-expanded', String(open))
  toggle.setAttribute('aria-label', toggle.title = open ? '收起侧栏' : '展开侧栏')
  toggle.replaceChildren(icon(open ? ChevronLeft : Menu))
}
sidebar(!mobile.matches)
const map = L.map('chart', {
  crs: L.CRS.Simple, attributionControl: false, zoomControl: false, minZoom: -2.5,
  zoomSnap: 0, zoomDelta: .5, maxZoom: 2.5, maxBounds: [[-2150,-230], [230,1730]],
  maxBoundsViscosity: .85, fadeAnimation: false,
})
const bounds = [[-1920, 0], [0, 1500]]
const grid = L.imageOverlay('./grid.svg', bounds, { zIndex: 1 }).addTo(map)
L.imageOverlay('./atlas.svg', bounds, { zIndex: 2 }).addTo(map)
const labels = L.layerGroup().addTo(map)
for (const [name,x,y] of seas) {
  L.marker([-y,x], {
    icon: L.divIcon({ className: 'sea', html: translate(name), iconSize: [180,32] }),
    interactive: false, keyboard: false, zIndexOffset: -3000,
  }).addTo(labels)
}
function reset() {
  map.closePopup()
  const {x,y} = map.getSize()
  const scale = mobile.matches ? Math.min(x / 1190, y / 1250) : Math.min(x / 1440, y / 1150)
  map.setView(mobile.matches ? [-900, 770] : [-577, 756], Math.log2(scale), { animate:false })
}
function toggleSidebar(open) {
  sidebar(open)
  map.invalidateSize({animate:false})
}
$('#sidebar').onclick = () => toggleSidebar(document.body.classList.contains('collapsed'))
$('#mobile-title').onclick = () => { toggleSidebar(true); $('#search').focus() }
$('#backdrop').onclick = () => toggleSidebar(false)
mobile.addEventListener('change', () => toggleSidebar(!mobile.matches))
$('#zoom-in').onclick = () => map.zoomIn(.5)
$('#zoom-out').onclick = () => map.zoomOut(.5)
$('#reset').onclick = reset
$('#layers').onclick = () => {
  const panel = $('#options')
  panel.hidden = !panel.hidden
  $('#layers').setAttribute('aria-expanded', String(!panel.hidden))
}
map.on('click', () => { if (!$('#options').hidden) $('#layers').click() })
$('#grid').onchange = e => e.target.checked ? grid.addTo(map) : grid.remove()
$('#labels').onchange = e => e.target.checked ? labels.addTo(map) : labels.remove()
const coord = ({lat,lng}) => { $('#coordinate').textContent = gridRef(lng,-lat) }
map.on('mousemove', event => coord(event.latlng))
map.on('moveend', () => coord(map.getCenter()))
$('#help').onclick = $('#credits').onclick = () => $('#about').showModal()
reset()

const shown = new Set(Object.keys(filters))
const storageKey = 'dredge-cn:found:1'
const found = new Set()
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
  for (const p of locations) if (Array.isArray(saved) && saved.includes(p.id)) found.add(p.id)
} catch { toast('无法读取探索进度') }

function visible(p) {
  return shown.has(p.category) && (!$('#hide-found').checked || !found.has(p.id))
}
const markers = L.layerGroup().addTo(map)
const pins = new Map()
let selected = null
// Keep close markers selectable while retaining the coordinates for navigation.
function spreadPins() {
  const occupied = []
  const gap = mobile.matches ? 30 : 34
  for (const marker of markers.getLayers()) {
    const point = map.latLngToLayerPoint(marker.getLatLng())
    let offset = L.point(0,0)
    for (let i = 0; i < 80; i++) {
      if (occupied.every(pos => pos.distanceTo(point.add(offset)) >= gap)) break
      const radius = Math.ceil((i + 1) / 16) * 7
      offset = L.point(Math.cos(i*Math.PI/8)*radius, Math.sin(i*Math.PI/8)*radius)
    }
    occupied.push(point.add(offset))
    const node = marker.getElement()
    node.style.marginLeft = (offset.x - 17) + 'px'
    node.style.marginTop = (offset.y - 17) + 'px'
    marker.getTooltip().options.offset = offset.add([0,-16])
  }
}
map.on('zoomend', spreadPins)

function render() {
  map.closePopup()
  markers.clearLayers()
  pins.clear()
  const groups = new Map()
  for (const p of locations.filter(visible)) {
    const key = p.x + ',' + p.y
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(p)
  }
  for (const group of groups.values()) {
    const p = group[0]
    const complete = group.every(item => found.has(item.id))
    const [, drawing, color] = filters[p.category]
    const tag = el('span')
    tag.style.setProperty('--color', color)
    tag.append(icon(complete ? CircleCheck : drawing))
    if (group.length > 1) el('b', tag, String(group.length))
    const marker = L.marker([-p.y,p.x], {
      icon: L.divIcon({ className: 'pin' + (complete ? ' completed' : ''), html: tag, iconSize: [34,34] }),
      riseOnHover:true, keyboard:true,
    }).addTo(markers)
    marker.getElement().setAttribute('aria-label', group.map(item => item.title).join('、'))
    marker.bindTooltip(p.title, { direction:'top', offset:[0,-16] })
    marker.on('click', () => openPoint(p))
    for (const item of group) pins.set(item.id, { marker, group })
  }
  spreadPins()
  for (const b of document.querySelectorAll('.filter')) b.setAttribute('aria-pressed', String(shown.has(b.dataset.type)))
  $('#count').textContent = found.size + ' / ' + locations.length
  $('progress').max = locations.length
  $('progress').value = found.size
}

function openPoint(p, center = false) {
  if (!visible(p)) {
    shown.add(p.category)
    if (found.has(p.id)) $('#hide-found').checked = false
    render()
  }
  const { marker, group } = pins.get(p.id)
  if (mobile.matches) toggleSidebar(false)
  map.closePopup()
  if (center) map.setView([-p.y,p.x], Math.max(.5,map.getZoom()), { animate:false })
  marker.closeTooltip()
  marker.getElement().classList.add('active')
  selected = p.id
  const [kind, ,color] = filters[p.category]
  const detail = el('div')
  detail.className = 'detail'
  detail.style.setProperty('--color', color)
  if (group.length > 1) {
    const nav = el('nav', detail)
    const i = group.indexOf(p)
    const step = delta => openPoint(group[(i + delta + group.length) % group.length])
    button(nav, '上一条', ChevronLeft, () => step(-1))
    el('span', nav, '同一位置 ' + (i+1) + ' / ' + group.length)
    button(nav, '下一条', ChevronRight, () => step(1))
  }
  const zone = p.category === 'rig' ? '公海' : translate(p.parent || seas[p.region][0])
  el('small', detail, [kind, zone, gridRef(p.x,p.y)].join(' · '))
  el('h3', detail, p.title)
  el('p', detail, (['figure','fish'].includes(p.category) ? '参考位置。' : '') + p.description)
  const done = found.has(p.id)
  const label = done ? '已找到 · 取消标记' : '标为已找到'
  const check = button(detail, label, CircleCheck, () => {
    if (done) found.delete(p.id)
    else found.add(p.id)
    try { localStorage.setItem(storageKey, JSON.stringify([...found])) }
    catch { toast('无法保存，进度仅本次有效') }
    render()
    if (visible(p)) openPoint(p)
    search()
  })
  check.append(label)
  check.className = 'done'
  check.setAttribute('aria-pressed', String(done))
  const popup = L.popup({ offset: marker.getTooltip().options.offset.add([0,5]), closeButton:true, maxWidth:260, autoPanPadding:[16,24] })
    .setLatLng(marker.getLatLng()).setContent(detail).openOn(map)
  const close = popup.getElement().querySelector('.leaflet-popup-close-button')
  close.setAttribute('aria-label','关闭')
  close.title = '关闭'
  popup.on('remove', () => {
    marker.getElement()?.classList.remove('active')
    selected = null
  })
}

for (const [section, kinds] of [
  ['地点',['dock','pontoon','rig']], ['任务',['main','side','figure']], ['收集',['fish','book']],
]) {
  el('h2',$('#filters'),section)
  const group = el('div',$('#filters'))
  group.className = 'group'
  for (const key of kinds) {
    const [name,drawing,color] = filters[key]
    const filter = button(group, name, drawing, () => {
      if (shown.has(key)) shown.delete(key)
      else shown.add(key)
      render()
    })
    filter.style.setProperty('--color',color)
    filter.className = 'filter'
    filter.dataset.type = key
    filter.append(name)
    el('small', filter, String(locations.filter(p => p.category === key).length))
  }
}
$('#show').onclick = () => { Object.keys(filters).forEach(key => shown.add(key)); render() }
$('#hide').onclick = () => { shown.clear(); render() }
$('#hide-found').onchange = render
for (const [i,[name,x]] of seas.entries()) {
  const title = translate(name)
  button($('#regions'), title, Compass, () => {
    if (mobile.matches) toggleSidebar(false)
    map.closePopup()
    const y = [578,900,897,221,221,1475][i]
    map.setView([-y,x], Math.min(1, Math.log2(Math.min(map.getSize().x,map.getSize().y) / 495)))
  }).append(title)
}
function search() {
  const query = $('#search').value.trim().toLowerCase()
  $('#categories').hidden = !!query
  const results = $('#results')
  results.hidden = !query
  results.replaceChildren()
  if (!query) return
  const list = locations.filter(p => [p.name,p.title,filters[p.category][0],gridRef(p.x,p.y),translate(p.parent || ''),p.description]
    .some(s => s.toLowerCase().includes(query)))
  el('h2',results,list.length ? '搜索结果 · ' + list.length : '没有匹配结果')
  for (const p of list) {
    const [type,drawing,color] = filters[p.category]
    const result = button(results,p.title, found.has(p.id) ? CircleCheck : drawing, () => openPoint(p, true))
    result.className = 'result'
    result.style.setProperty('--color',color)
    el('span',result,p.title)
    el('em',result,type)
    el('small',result,gridRef(p.x,p.y))
  }
}
$('#search').oninput = search
document.addEventListener('keydown', e => {
  if ($('#about').open) return
  if (e.key === '/' && e.target !== $('#search')) {
    e.preventDefault()
    toggleSidebar(true)
    $('#search').focus()
  }
  if (e.key === 'Enter' && e.target === $('#search')) $('.result')?.click()
  if (e.key === 'Escape') {
    if (!$('#options').hidden) $('#layers').click()
    if (mobile.matches && !$('#search').value) toggleSidebar(false)
  }
})
$('#share').onclick = async () => {
  const {lat,lng} = map.getCenter()
  const link = new URL(location.href)
  link.hash = selected || [lng, -lat, map.getZoom()].map(n => n.toFixed(3)).join(',')
  try {
    await navigator.clipboard.writeText(link.href)
    toast('地图链接已复制')
  } catch { window.prompt('复制地图链接',link.href) }
}
function followLink() {
  const hash = location.hash.slice(1)
  const p = locations.find(item => item.id === hash)
  if (p) return openPoint(p, true)
  const [x,y,z] = hash.split(',').map(Number)
  if (x >= -230 && x <= 1730 && y >= -230 && y <= 2150 && Number.isFinite(z)) {
    map.closePopup()
    map.setView([-y,x], z)
  }
}
render()
followLink()
window.addEventListener('hashchange', followLink)
