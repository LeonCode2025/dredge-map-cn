import L from 'leaflet'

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
  new TileLayer('./assets/tiles/{z}/{x}/{y}.jpg', {
    noWrap:true, minZoom:9, maxNativeZoom:16, maxZoom:17, keepBuffer:1,
  }).addTo(map)
  // A separate text layer follows the arcs on the original printed map.
  const pixel = (x,y) => map.unproject([4078*256+x,4078*256+y],13)
  L.imageOverlay('./regions.svg', [pixel(0,1280),pixel(1024,0)], {
    zIndex:2, alt:'蜿蜒海岸、恶魔之脊、马罗群岛、斯特拉尔湾、盖尔悬崖和皓寒之渚'
  }).addTo(map)
}
