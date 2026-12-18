import L from 'leaflet'
import { chartSVG, names, labelLayout } from './basemap.js'

// Only request tiles in the published chart rectangle. Outside is flat sea.
const limits = [
  [254,254,255,255], [509,509,510,510], [1019,1019,1020,1020], [2039,2039,2040,2041],
  [4078,4078,4081,4082], [8156,8156,8163,8165], [16312,16313,16327,16331],
  [32625,32627,32654,32663]
]
const TileLayer = L.TileLayer.extend({
  getTileUrl(coords) {
    const [west,north,east,south] = limits[coords.z-9]
    if (coords.x < west || coords.x > east || coords.y < north || coords.y > south) return L.Util.emptyImageUrl
    return L.TileLayer.prototype.getTileUrl.call(this, coords)
  }
})
export function drawChart(map) {
  const pixel = (x,y) => map.unproject([4078*256+x,4078*256+y],13)
  // The paper chart occupies x=86…938, y=164…1274. Leave room above
  // its northernmost pin (y=157) for the pin, tooltip and detail popup.
  function fitLimit() {
    const {x:w,y:h} = map.getSize()
    if (!w || !h) return
    const fit = 13 + Math.log2(Math.min((w-40)/852, (h-72)/1120))
    if (Number.isFinite(fit)) map.setMinZoom(Math.max(9,Math.min(14,fit)))
  }
  fitLimit()
  map.on('resize',fitLimit)
  function limitsForView(zoom) {
    const {x:w,y:h} = map.getSize()
    const unit = 2 ** (13-zoom)
    const margin = Math.min(1, Math.max(0,zoom-map.getMinZoom()))
    const side = w*.2*unit*margin
    const top = (h*.65+48)*unit*margin
    const bottom = h*.18*unit*margin
    return L.latLngBounds(pixel(86-side,1274+bottom),pixel(938+side,156-top))
  }
  map.setMaxBounds(limitsForView(15))
  map.on('zoom resize',()=>{map.options.maxBounds=limitsForView(map.getZoom())})
  const original = new TileLayer('./assets/tiles/{z}/{x}/{y}.jpg', {
    noWrap:true, minZoom:9, maxNativeZoom:16, maxZoom:17, keepBuffer:2,
    bounds:[pixel(84,1276),pixel(940,155)]
  })
  // Cover subpixel cracks on composited tile boundaries. Preserve the
  // native 1:1 sampling when the zoom and device scale are both integral.
  map.on('zoom resize',()=>{
    const scaled = !Number.isInteger(map.getZoom()) || !Number.isInteger(devicePixelRatio)
    map.getPane('tilePane').classList.toggle('scaled', scaled)
  })
  // A base map is a single source. The printed chart is available for
  // comparison, but must never show through the Chinese vector chart.
  const root = new DOMParser().parseFromString(chartSVG(),'image/svg+xml').documentElement
  const chart = L.svgOverlay(root,[pixel(0,1280),pixel(1024,0)]).addTo(map)
  const labels = root.querySelectorAll('#sea-names text')
  const widths = [...root.querySelectorAll('#grid path[stroke-width],use,#ports')]
    .map(node=>[node,Number(node.getAttribute('stroke-width'))])
  const ports = root.querySelectorAll('#ports circle')
  let lastWidth
  function resizeSymbols() {
    const scale = 2 ** (map.getZoom()-13)
    // Keep the same projected outlines while limiting their screen weight.
    const width = Math.min(1,6/scale)
    if (lastWidth!==width) {
      for (const [node,base] of widths) node.setAttribute('stroke-width',base*width)
      for (const port of ports) port.setAttribute('r',2.55*width)
      lastWidth=width
    }
    labels.forEach((label,i)=>{
      const {x,y,size}=labelLayout(names[i],scale)
      label.setAttribute('x',x)
      label.setAttribute('y',y)
      label.setAttribute('font-size',size)
    })
  }
  map.on('zoom',resizeSymbols)
  const toggle=document.querySelector('#basemap')
  toggle.onclick=()=>{
    const useOriginal = map.hasLayer(chart)
    if (useOriginal) {
      chart.remove()
      original.addTo(map)
    } else {
      original.remove()
      chart.addTo(map)
    }
    toggle.ariaPressed=String(useOriginal)
    toggle.title=toggle.ariaLabel=useOriginal?'切换到中文海图':'对照原版英文海图'
  }
  return limitsForView
}
