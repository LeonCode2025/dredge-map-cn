import { islands, ice } from '../src/islands.js'

// Generate a deterministic line drawing, including detail at high zoom levels.
let seed = 3482
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

function coastline(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  if (dx * dx + dy * dy < 15) return [a]
  const shift = (random() - 0.5) * .24
  const mid = [(a[0] + b[0]) / 2 + dy * shift, (a[1] + b[1]) / 2 - dx * shift]
  return [...coastline(a, mid), ...coastline(mid, b)]
}
function land(shapes) {
  return shapes.map(shape => {
    const points = shape.split(' ').map(p => p.split(',').map(Number))
    const coast = points.flatMap((p, i) => coastline(p, points[(i+1) % points.length]))
    return 'M' + coast.map(pair => pair.map(v => v.toFixed(1)).join(' ')).join(' ') + 'Z'
  }).join('')
}

function compass(x, y) {
  const ticks = Array.from({length: 72}, (_,i) =>
    '<path d="M0 -67 V-' + (i % 3 === 0 ? 60 : 64) + '" transform="rotate(' + i * 5 + ')"/>').join('')
  const rose = Array.from({ length: 8 }, (_,i) => {
    const radius = i % 2 ? 46 : 80
    return `<g transform="rotate(${i*45})"><path d="M0 0L-10 -10L0 -${radius} 10 -10Z" fill="#173b42"/>
      <path d="M0 0L-10 -10L0 -${radius}Z" fill="currentColor"/></g>`
  }).join('')
  return `<g transform="translate(${x} ${y})" color="#e2c695" stroke="currentColor" fill="none" opacity=".85">
    <circle r="69"/><circle r="57"/><circle r="54"/>${ticks}${rose}<circle r="8" fill="#16383f"/>
    <circle r="4" fill="currentColor"/><text y="-88" font-family="serif" font-size="21" stroke="none" text-anchor="middle" fill="currentColor">N</text>
  </g>`
}

function forest() {
  return Array.from({length: 130}, () => {
    const x = 327 + random() * 266, y = 87 + random() * 257
    return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="M-3 2L0 -5 3 2ZM0 2V5"/>`
  }).join('')
}

function waves() {
  return Array.from({length: 760}, () => {
    const x = Math.round(random()*1630-50), y = Math.round(random()*1950-60)
    return `<path transform="translate(${x} ${y})" d="M0 0q3 3 6 0q3 3 6 0m-15 4q3 3 6 0q3 3 6 0"/>`
  }).join('')
}

export function atlas() {
  seed = 3482
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1500" height="1920" viewBox="0 0 1500 1920">
    <defs>
      <pattern id="hatch" width="4.2" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
        <path d="M1 0V7" stroke="#513d21" opacity=".28" stroke-width="1.2"/>
      </pattern>
      <path d="${land(islands)}" id="coast"/>
      <path d="${land(ice)}" id="glacier"/>
      <g id="land"><use xlink:href="#coast"/><use xlink:href="#glacier"/></g>
      <clipPath id="woods"><use xlink:href="#coast"/></clipPath>
      <radialGradient id="shelf"><stop stop-color="#4a8c81" stop-opacity=".6"/><stop offset="1" stop-color="#4a8c81" stop-opacity="0"/></radialGradient>
    </defs>
    <g fill="url(#shelf)">
      <ellipse cx="460" cy="210" rx="295" ry="245"/><ellipse cx="1120" cy="200" rx="280" ry="225"/>
      <ellipse cx="800" cy="579" rx="297" ry="246"/><ellipse cx="442" cy="900" rx="285" ry="248"/>
      <ellipse cx="1090" cy="905" rx="235" ry="239"/><ellipse cx="680" cy="1490" rx="390" ry="417"/>
    </g>
    <g stroke="#92bcb2" opacity=".19" fill="none">${waves()}</g>
    <g stroke="#c8c299" stroke-width=".7" opacity=".25">
      <path d="M180 172L1330 945M180 172L1129 129M180 172L890 1682M180 172L423 972M180 172L1330 506M180 172L1253 1371M105 946L1358 176M108 1221L1175 225M62 783L1382 628M433 968L1234 233"/>
    </g>
    <g fill="none" stroke="#71ab99" stroke-linejoin="round">
      <use xlink:href="#land" opacity=".07" stroke-width="58"/>
      <use xlink:href="#land" opacity=".09" stroke-width="32"/>
      <use xlink:href="#land" opacity=".12" stroke-width="19"/>
      <use xlink:href="#land" opacity=".42" stroke-width="9"/>
      <use xlink:href="#land" stroke="#0b292d" stroke-width="4"/>
      <use xlink:href="#coast" stroke="#efdbac" fill="#c6b083" stroke-width="2.4"/>
      <use xlink:href="#glacier" stroke="#f0eee0" fill="#aecac5" stroke-width="2.4"/>
      <use xlink:href="#land" stroke="#826c4c" fill="url(#hatch)" stroke-width=".9"/>
      <g stroke="#4a5e48" stroke-width="1.2" clip-path="url(#woods)">${forest()}</g>
    </g>
    ${compass(216,183)}
  </svg>`
}

export function grid() {
  const col = i => 105 + i * 69.6
  const row = i => 67 + i * 69.6
  const lines = Array.from({length:20}, (_,i) => 'M'+col(i)+' 67V1807').join('') +
    Array.from({length:26}, (_,i) => 'M105 '+row(i)+'H1427.4').join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="1920" viewBox="0 0 1500 1920">
    <path d="${lines}" stroke="#c4dbbc" opacity=".26" stroke-width="1"/>
    <g fill="#ecddb6" font-family="Georgia,serif" font-size="17" text-anchor="middle">
      ${Array.from({length:19}, (_,i) => '<text x="'+col(i+.5)+'" y="55">'+String.fromCharCode(65+i)+'</text>').join('')}
      ${Array.from({length:25}, (_,i) => '<text x="84" y="'+(row(i+.5)+6)+'">'+(15-i)+'</text>').join('')}
    </g></svg>`
}
