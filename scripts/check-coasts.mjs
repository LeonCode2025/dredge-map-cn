import assert from 'node:assert/strict'
import coast from '../data/coastlines.json' with {type:'json'}
import { grid } from '../src/basemap.js'

// Crops are in zoom-13 paper coordinates, independent of the viewport and DPR.
const areas = [
  ['临时码头',17,703,716,747,759,[273251,722.80,738.25]],
  ['马罗群岛东侧沉船',16.53,615,531,665,567,[273119,631.82,551.31]],
  ['蓝宝石耳环',16,527,708,590,762,[305843,560.67,727.81]],
  ['斯特拉尔湾东侧',16.75,427,704,475,747],
  ['马罗群岛西南侧',16.25,451,552,499,596],
  ['盖尔悬崖群岛',15,638,619,792,761],
  ['北部全图',13.14,148,202,896,831],
  ['皓寒之渚',14.2,306,868,634,1151]
]

// Compare the actual browser screenshot with an independent Canvas projection
// of the surveyed coordinates. Never use SVG paths or masks as the reference.
async function compare({png,clip,chart,coast,grid,zoom,polar}) {
  const image=new Image()
  image.src='data:image/png;base64,'+png
  await image.decode()
  const canvas=document.createElement('canvas')
  const w=canvas.width=image.naturalWidth, h=canvas.height=image.naturalHeight
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(image,0,0)
  const actual=ctx.getImageData(0,0,w,h).data
  const sx=w/clip.width, sy=h/clip.height
  ctx.fillStyle='#d4c9b4'
  ctx.fillRect(0,0,w,h)
  ctx.scale(sx,sy)
  ctx.translate(chart.x-clip.x,chart.y-clip.y)
  ctx.scale(chart.width/1024,chart.height/1280)
  const weight=Math.min(1,6/2**(zoom-13))
  ctx.beginPath()
  for (let i=0;i<=25;i++) {
    const x=grid.left+i*grid.step,y=grid.top+i*grid.step
    ctx.moveTo(x,199)
    ctx.lineTo(x,1198)
    ctx.moveTo(141.5,y)
    ctx.lineTo(902,y)
  }
  ctx.strokeStyle='#73957b'
  ctx.lineWidth=2.24*weight
  ctx.stroke()
  ctx.lineJoin='round'
  if (polar) {
    const paper=new Path2D('M341 854L628 882L600 1171L312 1146Z')
    const tint=ctx.createLinearGradient(312,854,628,981)
    tint.addColorStop(0,'#b6a584')
    tint.addColorStop(.5,'#c3b496')
    tint.addColorStop(1,'#a49677')
    ctx.fillStyle=tint
    ctx.globalAlpha=.89
    ctx.fill(paper)
    ctx.globalAlpha=1
    ctx.strokeStyle='#8c7f67'
    ctx.lineWidth=.6
    ctx.stroke(paper)
    ctx.fillStyle='rgba(199,185,154,.75)'
    ctx.fill(new Path2D('M599 865L641 888L635 898L594 876Z M406 1142L449 1153L446 1166L403 1155Z'))
  }
  const layers=polar ? [[coast.reach,6,'#d9c9a8','#5b4133','#95815d']] : [
    [coast.islets,5.7,'#79967e','#e3d9c3','#a39882'],
    [coast.islands,4.8,'#75937c','#625841','#9c917a']
  ]
  for (const [rings,width,water,rim,land] of layers) {
    ctx.beginPath()
    for (const ring of rings) {
      ctx.moveTo(...ring[0])
      for (const p of ring.slice(1)) ctx.lineTo(...p)
      ctx.closePath()
    }
    ctx.lineWidth=width*weight
    ctx.strokeStyle=water
    ctx.stroke()
    ctx.fillStyle=land
    ctx.fill()
    ctx.strokeStyle=rim
    ctx.lineWidth=1.45*weight
    ctx.stroke()
  }
  for (const [x,y] of coast.ports) {
    ctx.beginPath()
    ctx.arc(x,y,2.55*weight,0,2*Math.PI)
    ctx.fillStyle='#262b27'
    ctx.fill()
    ctx.strokeStyle='#f6f2e9'
    ctx.lineWidth=1.15*weight
    ctx.stroke()
  }
  // Font rasterization varies by platform. Only exclude actual glyph boxes
  // after checking their size, so a huge label cannot hide a missing coast.
  for (const label of document.querySelectorAll('#sea-names text')) {
    for (let i=0;i<label.getNumberOfChars();i++) {
      const {x,y,width,height}=label.getExtentOfChar(i)
      if (width*chart.width/1024>36 || height*chart.height/1280>50) throw Error(label.textContent+' 字号异常')
      ctx.clearRect(x-1,y-1,width+2,height+2)
    }
  }
  const expected=ctx.getImageData(0,0,w,h).data
  const different=(i,j)=>Math.abs(expected[i]-expected[j])>3 ||
    Math.abs(expected[i+1]-expected[j+1])>3 || Math.abs(expected[i+2]-expected[j+2])>3 ||
    expected[i+3]!==expected[j+3]
  let checked=0, wrong=0, first
  // Exclude antialiased boundaries only. Test sea, continuous grid lines,
  // shallow water, coastline and land interiors, not selected sample points.
  const pad=Math.ceil(1.5*sx)
  for (let y=pad;y<h-pad;y++) for (let x=pad;x<w-pad;x++) {
    const j=4*(y*w+x)
    // Small color variations within the polar paper gradient are not edges.
    if (expected[j+3]!==255 || different(j,j-pad*4) || different(j,j+pad*4) ||
        different(j,j-pad*w*4) || different(j,j+pad*w*4)) continue
    checked++
    if (Math.abs(expected[j]-actual[j])>13 || Math.abs(expected[j+1]-actual[j+1])>13 ||
        Math.abs(expected[j+2]-actual[j+2])>13) {
      wrong++
      first??={x,y,expected:[...expected.slice(j,j+3)],actual:[...actual.slice(j,j+3)]}
    }
  }
  return {checked,wrong,first,total:w*h}
}

export async function checkCoasts(page) {
  await page.evaluate(()=>document.querySelector('#hide-all').click())
  let pixels=0
  for (const [name,zoom,x,y,right,bottom,pin] of areas) {
    const lng=((4078*256+(x+right)/2)/2**21-.5)*360
    const lat=Math.atan(Math.sinh(Math.PI*(1-2*(4078*256+(y+bottom)/2)/2**21)))*180/Math.PI
    await page.evaluate(hash=>{location.hash=hash},[lat,lng,zoom].join(','))
    await page.waitForFunction(z=>Math.abs(document.querySelector('#sea-chart').getBoundingClientRect().width-1024*2**(z-13))<2,zoom)
    const chart=await page.locator('#sea-chart').boundingBox()
    if (pin) {
      await page.evaluate(()=>document.querySelector('#show-all').click())
      const [id,u,v]=pin
      const marker=await page.locator('.pin[data-id="'+id+'"]').boundingBox()
      assert.ok(Math.abs(marker.x+15-chart.x-u*chart.width/1024)<2,name+' 图钉横向偏移')
      assert.ok(Math.abs(marker.y+40-chart.y-v*chart.height/1280)<2,name+' 图钉纵向偏移')
      await page.evaluate(()=>document.querySelector('#hide-all').click())
    }
    const clip={x:Math.round(chart.x+x*chart.width/1024),y:Math.round(chart.y+y*chart.height/1280),
      width:Math.round((right-x)*chart.width/1024),height:Math.round((bottom-y)*chart.height/1280)}
    assert.equal(await page.locator('.leaflet-tile').count(),0)
    const png=(await page.screenshot({clip})).toString('base64')
    const result=await page.evaluate(compare,{png,clip,chart,coast,grid,zoom,polar:y>=854})
    assert.ok(result.checked>result.total*.6 && result.wrong===0,name+' '+JSON.stringify(result))
    pixels+=result.checked
  }
  console.log(areas.length+' 个海图视野，核对 '+pixels+' 个像素')
}
