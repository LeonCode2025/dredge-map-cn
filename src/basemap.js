import coast from '../data/coastlines.json' with {type:'json'}

// Paper, grid, surveyed shorelines and markers all use zoom-13 chart pixels.
// No compensating paths are painted over a raster chart.
export const grid = {left:141.5, top:197.4, step:40.03}
const x = i => +(grid.left+i*grid.step).toFixed(3)
const y = i => +(grid.top+i*grid.step).toFixed(3)
const sequence = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('')

// One complete name per open cell in detail views. At overview scale use
// one glyph per cell to keep characters readable without crossing a rule.
export const names = [
  // Name, detail column, row, first overview column (zero-based).
  ['蜿蜒海岸',5,4,4], ['恶魔之脊',14,4,13], ['马罗群岛',9,9,9],
  ['斯特拉尔湾',4,14,2], ['盖尔悬崖',14,14,13], ['皓寒之渚',8,24,7]
]
export function labelLayout([name,col,row,start],scale) {
  const overview=scale<2
  const positions=overview ? Array.from(name,(_,i)=>x(start+i+.5)) : [x(col+.5)]
  const size=overview ? Math.min(16,24/scale) : Math.min(31/scale,34/(name.length*1.12))
  return {x:positions.join(' '),y:y(row+.5)+size*.345,size}
}

function rules() {
  const right=x(19),bottom=y(25)
  return `<g id="grid">
    <path fill="#73957b" d="M119 197H${x(0)}V${bottom}H119Z M${x(0)} ${bottom}H${right}V1238H${x(0)}Z"/>
    <path fill="none" stroke="#73957b" stroke-width="2.24" d="${sequence(20,i=>'M'+x(i)+' 199V'+bottom)}${sequence(25,i=>'M'+x(0)+' '+y(i+1)+'H'+right)}"/>
    <path fill="none" stroke="#74947d" stroke-width="3.6" stroke-dasharray="9 7" d="M149 1101Q514 1307 895 1100"/>
    <g fill="#332d23" font-weight="bold" font-family="Georgia,serif" text-anchor="middle" font-size="16">
      ${sequence(19,i=>`<text x="${x(i+.5)}" y="1229">${String.fromCharCode(65+i)}</text>`)}
      ${sequence(25,i=>`<text x="130" y="${y(i+.5)+5}">${15-i}</text>`)}
    </g>
  </g>`
}

function polygons(key) {
  return coast[key].map(points=>'M'+points.map(pair=>pair.join(' ')).join('L')+'Z').join('')
}

// Reuse each ring for all its stroke widths. These references are resolved
// in the same SVG coordinate system, including at fractional zoom.
function shores(key, water, rim, earth, width) {
  return `<g id="${key}" stroke-linejoin="round">
    <defs><path id="${key}-coast" d="${polygons(key)}"/></defs>
    <use xlink:href="#${key}-coast" fill="${water}" stroke="${water}" stroke-width="${width}"/>
    <use xlink:href="#${key}-coast" fill="${earth}" stroke="${rim}" stroke-width="1.45"/>
  </g>`
}

export function chartSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1024 1280"
      preserveAspectRatio="none" id="sea-chart" role="img" aria-label="渔帆暗涌简体中文海图">
    <defs>
      <linearGradient id="vellum" x2=".78" y2="1">
        <stop stop-color="#dbd1bd"/><stop offset=".6" stop-color="#d4c9b4"/><stop offset="1" stop-color="#cfc4ad"/>
      </linearGradient>
      <linearGradient id="ice-paper" x2="1" y2=".4">
        <stop stop-color="#b6a584"/><stop offset=".5" stop-color="#c3b496"/><stop offset="1" stop-color="#a49677"/>
      </linearGradient>
    </defs>
    <g id="paper">
      <path fill="url(#vellum)" d="M86 199L109 164H933L938 197V1252L917 1274H86Z"/>
      <path fill="none" stroke="#9ba38b" stroke-width="3.5" d="M111 186H915V1250H111Z"/>
      <path fill="none" stroke="#635740" stroke-width="2" d="M115 193H906V1243H115Z"/>
      <path fill="#847358" d="M86 199L118 200L109 164Z M916 1274L906 1246L938 1251Z"/>
      <path fill="#eee5d2" d="M86 199L115 186L109 164Z M916 1274L909 1237L938 1251Z"/>
    </g>
    ${rules()}
    ${shores('islets','#79967e','#e3d9c3','#a39882',5.7)}
    ${shores('islands','#75937c','#625841','#9c917a',4.8)}
    <g id="ports" stroke="#f6f2e9" stroke-width="1.15" fill="#262b27">
      ${coast.ports.map(([u,v])=>`<circle cx="${u}" cy="${v}" r="2.55"/>`).join('')}
    </g>
    <g id="polar-inset">
      <path fill="url(#ice-paper)" fill-opacity=".89" stroke="#8c7f67" stroke-width=".6" d="M341 854L628 882L600 1171L312 1146Z"/>
      <path fill="#c7b99a" opacity=".75" d="M330 856L372 847L373 859L331 868Z M599 865L641 888L635 898L594 876Z M406 1142L449 1153L446 1166L403 1155Z"/>
      ${shores('reach','#d9c9a8','#5b4133','#95815d',6)}
    </g>
    <g id="sea-names" fill="#375f4d" font-weight="bold" text-anchor="middle" font-family="Songti SC,SimSun,Noto Serif CJK SC,serif">
      ${names.map(item=>{
        const {x,y,size}=labelLayout(item,1)
        return `<text x="${x}" y="${y}" font-size="${size}">${item[0]}</text>`
      }).join('')}
    </g>
  </svg>`
}
