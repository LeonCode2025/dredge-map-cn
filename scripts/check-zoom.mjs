import { chromium, webkit } from 'playwright-core'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { locations } from '../src/points.js'
import { checkCoasts } from './check-coasts.mjs'

const near = (actual, expected, tolerance = .002) =>
  assert.ok(Math.abs(actual-expected) <= tolerance, actual+' ≠ '+expected)

async function exercise(page, url) {
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if (r.status()>=400) errors.push(r.url())})
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('#sea-chart')
  assert.equal(await page.locator('.leaflet-tile').count(),0)
  const view = async () => {
    await page.waitForSelector('#map:not(.zooming)')
    return page.evaluate(()=>{
      const chart = document.querySelector('.leaflet-image-layer').getBoundingClientRect()
      const pin = document.querySelector('.pin[data-id="272843"]').getBoundingClientRect()
      const map = document.querySelector('#map').getBoundingClientRect()
      return {zoom:13+Math.log2(chart.width/1024), x:pin.x+15, y:pin.y+40,
        dx:pin.x+15-(map.left+map.width/2), dy:pin.y+40-(map.top+map.height/2)}
    })
  }
  const start = await view()
  near(start.zoom,15)
  // Off-center anchor, with the left panel open. Measure a real marker's
  // displacement against the independent projected width of the SVG.
  const cursor = {clientX:start.x+122,clientY:start.y-54}
  async function checkZoom(expected) {
    const v = await view()
    near(v.zoom,expected)
    for (const [axis,origin] of [['x',cursor.clientX],['y',cursor.clientY]]) {
      near(v[axis], origin + (start[axis]-origin)*2**(expected-start.zoom), 3)
    }
  }
  async function wheel(deltas,ctrlKey=false,selector='#map') {
    return page.locator(selector).evaluate((node,{cursor,deltas,ctrlKey})=>{
      return deltas.map(deltaY=>{
        const e = new WheelEvent('wheel',{...cursor,deltaY,ctrlKey,bubbles:true,cancelable:true})
        node.dispatchEvent(e)
        return e.defaultPrevented
      })
    },{cursor,deltas,ctrlKey})
  }
  await wheel([-80],false,'.panel')
  await checkZoom(15)
  assert.deepEqual(await wheel([-64,-16]),[true,true])
  await checkZoom(15.25)
  const before = await view()
  await page.click('#basemap')
  assert.equal(await page.locator('#sea-chart').count(),0)
  assert.equal(await page.getAttribute('#basemap','aria-pressed'),'true')
  await page.waitForFunction(()=>[...document.querySelectorAll('.leaflet-tile-loaded')].some(i=>i.naturalWidth>50))
  assert.ok(await page.locator('.leaflet-tile-loaded').first().evaluate(tile=>tile.offsetWidth>256))
  await page.click('#basemap')
  assert.equal(await page.locator('.leaflet-tile').count(),0)
  assert.equal(await page.locator('#sea-chart').count(),1)
  assert.deepEqual(await view(),before)
  await wheel([80])
  await checkZoom(15)
  await wheel([-50,50])
  await checkZoom(15)
  const pinch = factor => -100*Math.log(factor)
  await wheel([pinch(1.5),pinch(.8)],true)
  await checkZoom(15+Math.log2(1.2))
  await wheel([pinch(1/1.2)],true)
  await checkZoom(15)

  // Safari cumulative scale, one duplicate Ctrl+wheel and no clientX/Y.
  await page.mouse.move(cursor.clientX,cursor.clientY)
  await page.evaluate(()=>{
    const map=document.querySelector('#map')
    const gesture=(type,scale)=>{
      const e = Object.assign(new Event(type,{bubbles:true,cancelable:true}),{scale})
      map.dispatchEvent(e)
      if (!e.defaultPrevented) throw Error(type+' triggered native page zoom')
    }
    gesture('gesturestart',1)
    gesture('gesturechange',1.8)
    map.dispatchEvent(new WheelEvent('wheel',{deltaY:-54,ctrlKey:true,cancelable:true}))
    gesture('gesturechange',1.3)
    gesture('gestureend',1.3)
  })
  await checkZoom(15+Math.log2(1.3))
  await wheel([pinch(1/1.3)],true)
  await checkZoom(15)

  await page.evaluate(()=>{for(let i=0;i<6;i++) document.querySelector('#zoom-in').click()})
  near((await view()).zoom,17)
  assert.ok(await page.isDisabled('#zoom-in'))
  await wheel([40])
  near((await view()).zoom,16.875)
  await wheel([900],true)
  const min = await view()
  near(min.zoom,13+Math.log2((page.viewportSize().height-72)/1120))
  assert.ok(await page.isDisabled('#zoom-out'))
  const count = ()=>page.evaluate(()=>{
    const groups = [...document.querySelectorAll('.cluster')]
    return groups.reduce((sum,node)=>sum+Number(node.textContent), document.querySelectorAll('.pin:not([hidden])').length)
  })
  assert.equal(await count(),locations.length)
  await page.click('#hide-all')
  assert.equal(await count(),0)
  await page.click('.category-item[aria-label="码头"]')
  assert.equal(await count(),26)
  await page.click('#show-all')
  await page.locator('.cluster').first().click()
  assert.ok((await view()).zoom>=14)
  await page.click('#reset')
  await page.click('.sidebar-close')
  await page.waitForFunction(()=>document.querySelector('#map').getBoundingClientRect().left===0)
  const expanded = await view()
  near(expanded.dx,start.dx,2)
  near(expanded.dy,start.dy,2)

  await page.keyboard.press('/')
  for (const ref of ['J1','J8','J10']) {
    await page.fill('#search-input',ref.toLowerCase())
    const ids = await page.locator('#search-results-wrapper .result').evaluateAll(xs=>xs.map(x=>+x.dataset.id))
    assert.deepEqual(ids,locations.filter(p=>p.ref===ref).map(p=>p.id))
  }
  await page.fill('#search-input','鳕鱼神龛')
  await page.click('.result[data-id="272953"]')
  await wheel([-120],false,'.detail')
  near((await view()).zoom,15)
  await page.click('.detail .nearby')
  await page.locator('dialog .result').filter({hasText:'筋线轴'}).click()
  assert.equal(await page.getAttribute('.detail','data-id'),'272956')
  await page.waitForLoadState('networkidle')
  await page.click('.leaflet-popup-close-button')
  await page.mouse.move(1,1)
  await checkCoasts(page)
  assert.deepEqual(errors,[])
}

let server
try {
  let url=process.env.MAP_URL
  if (!url) {
    server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'0'}})
    const [message]=await once(server.stdout,'data')
    url='http://127.0.0.1:'+message.toString().trim().match(/\d+$/)[0]+'/'
  }
  const targets=[[chromium,process.env.CHROMIUM_PATH||'/usr/bin/chromium',2]]
  if (process.env.WEBKIT_PATH) targets.push([webkit,process.env.WEBKIT_PATH,1])
  for (const [engine,executablePath,deviceScaleFactor] of targets) {
    const browser=await engine.launch({executablePath})
    try {
      const page=await browser.newPage({viewport:{width:1380,height:800},deviceScaleFactor})
      await exercise(page,url)
      console.log(engine.name(),deviceScaleFactor+'x 捏合、滚动、反向缩放、边界、聚合、网格搜索与重叠点位通过')
    } finally { await browser.close() }
  }
} finally { server?.kill() }
