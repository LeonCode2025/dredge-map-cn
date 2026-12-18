import assert from 'node:assert/strict'
import { load } from 'cheerio'
import coast from '../data/coastlines.json' with {type:'json'}
import { grid, labelLayout, names } from '../src/basemap.js'

const counts = {islands:69, islets:36, reach:20}
const cross = ([x,y],[a,b],[c,d]) => (a-x)*(d-y)-(b-y)*(c-x)
const bounds = points => {
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}
const overlaps = ([a,b,c,d],[x,y,u,v]) => a<=u && b<=v && c>=x && d>=y

// Check all rings, including different islands. Shared endpoints are only
// allowed between successive edges of the same ring.
export function verifyCoasts(data) {
  const edges=[], boxes=[]
  for (const [key,count] of Object.entries(counts)) {
    assert.equal(data[key].length,count,key)
    for (const [index,ring] of data[key].entries()) {
      const id=key+' '+index
      assert.ok(ring.length>=3 && new Set(ring.map(String)).size===ring.length, id+' 顶点无效')
      const box=bounds(ring)
      assert.ok(box[0]>=grid.left && box[1]>=grid.top && box[2]<=902 && box[3]<=1199,id+' 超出海图')
      boxes.push(box)
      let area=0
      for (const [i,a] of ring.entries()) {
        const b=ring[(i+1)%ring.length], rect=bounds([a,b])
        area+=cross([0,0],a,b)
        for (const edge of edges) {
          if (!overlaps(rect,edge.rect) || edge.b===a || edge.a===b) continue
          const {a:c,b:d}=edge
          if (cross(a,b,c)*cross(a,b,d)<=0 && cross(c,d,a)*cross(c,d,b)<=0) {
            assert.fail(id+' 与 '+edge.id+' 岸线相交 '+a+' — '+b+' / '+c+' — '+d)
          }
        }
        edges.push({id,a,b,rect})
      }
      assert.ok(area>0,id+' 面积或方向无效')
    }
  }
  assert.equal(data.ports.length,15)
  return boxes
}

export function verifyChart(svg) {
  const boxes=verifyCoasts(coast)
  const $=load(svg,{xml:true})
  assert.equal($('svg').length,1)
  assert.equal($('#sea-chart').attr('viewBox'),'0 0 1024 1280')
  // Reject masks, overlaid images, patch polygons and independently drawn rims.
  assert.equal($('*').not('svg,g,defs,linearGradient,stop,path,use,circle,text').length,0,'出现未批准的底图元素')
  assert.equal($('path').not('#paper > path,#grid > path,#polar-inset > path,defs > path').length,0)
  assert.deepEqual(['#paper','#grid','#polar-inset','defs'].map(s=>$(s+' > path').length),[5,3,2,3])
  assert.equal($('use').length,6)
  assert.equal($('circle').length,coast.ports.length)
  for (const [id,count] of Object.entries(counts)) {
    const path=$('#'+id+'-coast')
    assert.equal(path.attr('d').split('Z').length-1,count)
    const refs=$('#'+id+' > use').toArray()
    assert.equal(refs.length,2)
    for (const ref of refs) {
      assert.equal($(ref).attr('xlink:href'),'#'+id+'-coast')
      assert.equal($(ref).is('[x],[y],[transform]'),false)
    }
  }
  assert.deepEqual($('#sea-names text').toArray().map(node=>$(node).text()),names.map(n=>n[0]))
  for (const scale of [.4,1,1.99,2,3,4,5.65,8,11.5,16]) {
    for (const item of names) {
      const {x,y,size}=labelLayout(item,scale)
      const centers=x.split(' ').map(Number), cy=y-size*.345
      const half=size*.53*item[0].length/centers.length
      assert.ok(size*scale<=32 && half+1.12<grid.step/2)
      for (const cx of centers) {
        const text=[cx-half-3,cy-size*.55-3,cx+half+3,cy+size*.55+3]
        assert.ok(!boxes.some(box=>overlaps(text,box)),item[0]+' 可能遮住岸线')
      }
    }
  }
}
