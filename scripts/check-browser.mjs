import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import world from '../data/world.json' with {type:'json'}
import { load } from 'cheerio'
import { makePage, mapLiteral } from './page.mjs'
import { locations, categories, regions, byId } from '../src/points.js'

const linked = /\[([^\]]+)\]\(https:\/\/mapgenie\.io\/dredge\/maps\/world\?locationIds=(\d+)\)/g
const plain = s => (s||'').replace(linked,'$1').replaceAll('**','')
async function inspectPopups(page) {
  const all=await page.evaluate(()=>{
    const items=[]
    for(const pin of document.querySelectorAll('.pin')) {
      pin.click()
      const article=document.querySelector('.detail')
      if (pin.dataset.id!==article?.dataset.id) throw Error('无法打开 '+pin.dataset.id)
      const text=css=>article.querySelector(css)?.textContent || ''
      items.push({
        id:+article.dataset.id, title:text('h3'), body:text('.text'), info:text('.category-info'),
        links:[...article.querySelectorAll('a:not(.guide)')].map(a=>new URL(a.href).searchParams.get('locationIds')),
        guide:article.querySelector('.guide')?.href,
        photos:[...article.querySelectorAll('.photo img')].map(img=>img.src.split('/').pop()),
        overflow:article.scrollWidth>article.clientWidth+1
      })
    }
    return items
  })
  assert.equal(new Set(all.map(p=>p.id)).size,575)
  for (const item of all) {
    const p=byId.get(item.id)
    const links=(p.description||'')+(p.category.info||'')
    assert.deepEqual(item,{
      id:p.id,title:p.title,body:plain(p.description),info:plain(p.category.info),
      links:[...links.matchAll(linked)].map(m=>m[2]),
      guide:p.ign_page_id && 'https://www.ign.com/wikis/dredge/'+p.ign_page_id,
      photos:p.media,overflow:false
    },String(p.id))
  }
  const images=await page.evaluate(async files=>{
    return Promise.all(files.map(async file=>{
      const img=new Image()
      img.src='./assets/media/'+file
      await img.decode()
      return img.naturalWidth
    }))
  },[...new Set(locations.flatMap(p=>p.media))])
  assert.equal(images.length,32)
  assert.ok(images.every(w=>w>0))
}
async function inspectFilters(page) {
  const showMenu=async ()=>{
    if(page.viewportSize().width<500 && await page.locator('#left-sidebar.closed').count()) {
      await page.click('#mobile-menu')
    }
  }
  await showMenu()
  const counts=await page.evaluate(()=>{
    const count=()=>document.querySelectorAll('.pin').length
    document.querySelector('#hide-all').click()
    const result=[]
    for(const button of document.querySelectorAll('.category-item')) {
      button.click()
      result.push([+button.dataset.id,button.querySelector('.title').textContent,count()])
      button.click()
      if (count()) throw Error('分类未清空')
    }
    document.querySelector('#show-all').click()
    return result
  })
  assert.deepEqual(counts,[...categories.values()].map(c=>[c.id,c.title,c.locations_count]))
  for (const id of regions.keys()) {
    await showMenu()
    await page.selectOption('#region',String(id))
    assert.equal(await page.locator('.pin').count(),locations.filter(p=>p.region_id===id).length)
  }
  await showMenu()
  await page.selectOption('#region','')
  for(const id of [53,54]){
    await page.selectOption('#time',String(id))
    assert.equal(await page.locator('.pin').count(),locations.filter(p=>!p.times.length||p.times.includes(id)).length)
  }
  await page.selectOption('#time','')
  assert.equal(await page.locator('.pin').count(),575)
}

async function interact(page,url,mobile) {
  const menu=async ()=>{if (mobile) await page.click('#mobile-menu')}
  const search=async (text,id)=>{
    if(mobile) await page.click('#mobile-search')
    await page.fill('#search-input',text)
    await page.click('.result[data-id="'+id+'"]')
    assert.equal(await page.textContent('.detail h3'),byId.get(id).title)
  }
  await menu()
  await page.click('#hide-all')
  assert.equal(await page.locator('.pin').count(),0)
  await page.click('.category-item[aria-label="码头"]')
  assert.equal(await page.locator('.pin').count(),26)
  await page.click('#show-all')
  if (mobile) await menu()
  await search('大马罗',272843)
  assert.equal(await page.locator('.pin.found,.detail .done').count(),0)
  assert.equal(await page.textContent('.result[data-id="272843"] span:not(.glyph)'),'大马罗')
  if (await page.locator('.detail nav').count()) {
    await page.click('.detail [aria-label="下一条"]')
    assert.notEqual(await page.textContent('.detail h3'),'大马罗')
    await page.click('.detail [aria-label="上一条"]')
  }
  await page.getByRole('button',{name:'笔记',exact:true}).click()
  await page.fill('dialog textarea','在大马罗补给 <b>鱼饵</b>')
  await page.click('dialog .action')
  await page.reload({waitUntil:'domcontentloaded'})
  await page.waitForSelector('.note-pin',{state:'attached'})
  assert.equal(await page.locator('.pin').count(),575)
  assert.equal(await page.locator('.note-pin').count(),1)
  await page.getByRole('button',{name:'我的笔记'}).click()
  await page.click('#dialog-body .result')
  assert.equal(await page.inputValue('#dialog-body textarea'),'在大马罗补给 <b>鱼饵</b>')
  await page.getByRole('button',{name:'删除'}).click()
  assert.equal(await page.locator('.note-pin').count(),0)
  await search('Oarfish',273292)
  await page.click('.leaflet-popup-close-button')
  await search('J8',272843)
  await page.goto(url+'/dredge/maps/world/?locationIds=272953',{waitUntil:'networkidle'})
  await page.waitForSelector('.detail .photo img')
  assert.equal(await page.textContent('.detail h3'),'鳕鱼神龛')
  if (mobile) await page.screenshot({path:'.cache/mobile.jpg',quality:92})
  await page.click('.photo')
  await page.waitForFunction(()=>document.querySelector('#dialog-body img')?.naturalWidth>0)
  assert.match(await page.textContent('.caption'),/神龛/)
  await page.click('dialog [aria-label="关闭"]')
  await page.getByRole('link',{name:'筋线轴'}).click()
  assert.equal(await page.textContent('.detail h3'),'筋线轴')
  if(!mobile) {
    await page.click('#embed-button')
    assert.match(await page.inputValue('#dialog textarea'),/locationIds=272956/)
    await page.click('dialog [aria-label="关闭"]')
    await page.click('#tutorial-button')
    assert.match(await page.textContent('#dialog-body'),/笔记/)
    await page.keyboard.press('Escape')
  }
  await page.click('.leaflet-popup-close-button')
  await page.click('#reset')
  // Click at the shrine and verify that even if its reward icon overlaps,
  // nearby navigation can reach both markers with real pointer events.
  const box=await page.locator('.pin[data-id="272953"] .marker-sprite').boundingBox()
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
  const visited=new Set()
  for(let i=0;i<12;i++) {
    const id=await page.getAttribute('.detail','data-id')
    if(visited.has(id)) break
    visited.add(id)
    if(visited.has('272953') && visited.has('272956')) break
    await page.click('.detail [aria-label="下一条"]')
  }
  assert.ok(visited.has('272953') && visited.has('272956'),JSON.stringify([...visited]))
  await page.click('.leaflet-popup-close-button')
  await page.click('#reset')
  const target=await page.locator('.pin[data-id="272953"] .marker-sprite').boundingBox()
  await page.mouse.click(target.x+target.width/2,target.y+target.height/2,{button:'right'})
  assert.equal(await page.evaluate(()=>localStorage.getItem('dredge-world:found')),'[272843]')
  assert.equal(await page.locator('.pin.found').count(),0)
  if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape')
  const emptyPoint=await page.evaluate(()=>{
    for (let y=100;y<innerHeight-50;y+=25) for(let x=50;x<innerWidth-50;x+=25) {
      const target=document.elementFromPoint(x,y)
      if(target.closest('#map') && !target.closest('.leaflet-interactive')) return {x,y}
    }
  })
  assert.ok(emptyPoint)
  await page.mouse.click(emptyPoint.x,emptyPoint.y,{button:'right'})
  await page.getByText('复制此处的地图链接').waitFor()
  await page.locator('dialog').getByRole('button',{name:'添加笔记',exact:true}).click()
  await page.waitForSelector('dialog textarea')
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
}

const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'0'}})
let browser
try {
  const [message]=await once(server.stdout,'data')
  const url='http://127.0.0.1:'+message.toString().trim().match(/\d+$/)[0]
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'})
  const errors=[]
  const track=page=>{
    page.setDefaultNavigationTimeout(60000)
    page.on('pageerror',error=>errors.push(error.message))
    page.on('response',r=>{ if (r.status()>=400) errors.push(r.status()+' '+r.url()) })
    page.on('request',r=>{ if (/^https?:/.test(r.url()) && !r.url().startsWith(url+'/')) errors.push(r.url()) })
  }
  await mkdir('.cache',{recursive:true})
  for(const [width,height] of [[1440,900],[390,844]]) {
    const mobile=width<500
    const context=await browser.newContext({viewport:{width,height},hasTouch:mobile})
    const page=await context.newPage()
    track(page)
    await page.goto(url+'/dredge/maps/world',{waitUntil:'networkidle'})
    assert.equal(await page.locator('#blobby-left,.billboard,.footer-large').count(),0)
    assert.equal(await page.locator('#right-sidebar,#mobile-user,#hide-found,progress').count(),0)
    assert.ok(await page.evaluate(()=>document.elementFromPoint(innerWidth-25,80).closest('#map')!==null))
    assert.equal(await page.locator('.pin').count(),575)
    assert.equal(await page.locator('.category-item').count(),31)
    assert.ok(await page.evaluate(()=>[...document.images].every(img=>img.naturalWidth)))
    if (!mobile) await page.screenshot({path:'.cache/preview.jpg',quality:92})
    await inspectPopups(page)
    await inspectFilters(page)
    console.log(width+'px 已检查全部 575 个弹窗、31 个分类、7 个区域及昼夜筛选')
    // Old progress must not affect the map or be overwritten when editing notes.
    await page.evaluate(()=>localStorage.setItem('dredge-world:found','[272843]'))
    // Start the pointer tests in a fresh tab after opening 575 popups in
    // rapid succession. Reuse the context to keep the same stored records.
    const interactive=await context.newPage()
    track(interactive)
    await page.close()
    await interactive.goto(url+'/dredge/maps/world',{waitUntil:'domcontentloaded'})
    await interact(interactive,url,mobile)
    await context.close()
    console.log(width+'px 无进度侧栏，搜索、点位、笔记和关联链接通过')
  }
  const offline=await browser.newPage()
  track(offline)
  const entry=process.env.CHECK_FILE_URL ? pathToFileURL('dist/index.html').href : url+'/index.html'
  await offline.goto(entry+'?locationIds=274027',{waitUntil:'networkidle'})
  assert.equal(await offline.textContent('.detail h3'),'痛苦的结局')
  assert.ok(await offline.evaluate(()=>[...document.images].every(img=>img.naturalWidth)))
  await offline.close()
  console.log('独立静态入口通过')
  const sample = await readFile('test/sample.html', 'utf8')
  const bundle = await readFile('dist/dredge-cn.js', 'utf8')
  const { html } = makePage(sample, bundle)
  for (const mode of ['生成页面', '页面初始化脚本']) {
    const page = await browser.newPage()
    track(page)
    if (mode === '页面初始化脚本') await page.addInitScript({ content:bundle })
    await page.route(url + '/fixture', route => route.fulfill({
      contentType:'text/html; charset=utf-8',body: mode === '生成页面' ? html : sample,
    }))
    await page.goto(url + '/fixture')
    assert.equal(await page.title(),'渔帆暗涌互动地图 | MapGenie')
    assert.equal(await page.locator('#blobby-left').count(),0)
    await page.fill('input','大马罗')
    assert.equal(await page.textContent('#map'),'大马罗')
    await page.fill('input','不存在的地点')
    await page.getByText('未找到匹配结果').waitFor()
    await page.evaluate(() => {
      const container = document.createElement('div')
      container.innerHTML = '<button aria-label="Close">Add Note</button><div id="right-sidebar">Progress Tracker</div><button id="navbar-toggler-user">User</button><div id="navbar-collapse-user">Progress Tracker</div>'
      document.body.append(container)
      const ad = document.createElement('div')
      ad.id = 'blobby-left'
      document.querySelector('aside').append(ad)
    })
    await page.getByText('添加笔记').waitFor()
    assert.equal(await page.locator('#right-sidebar:visible,#navbar-toggler-user:visible,#navbar-collapse-user:visible').count(),0)
    assert.equal(await page.getByRole('button',{ name:'关闭' }).count(),1)
    assert.equal(await page.locator('#blobby-left').count(),0)
    await page.close()
    console.log(mode + '样例交互通过')
  }
  const apiPage=await browser.newPage()
  track(apiPage)
  await apiPage.addInitScript({content:bundle})
  await apiPage.route(url+'/api-fixture',route=>route.fulfill({
    contentType:'text/html; charset=utf-8',
    body:'<!doctype html><title>DREDGE Interactive Map</title><div id="left-sidebar" class="footer-large"><div id="blobby-left"></div></div>'
  }))
  await apiPage.goto(url+'/api-fixture')
  const actual=await apiPage.evaluate(async ({map,groups,locations,regions,tags})=>{
    window.mapData={map,groups}
    await Promise.resolve()
    Object.assign(window.mapData,{regions,locations,tags,tagsById:Object.fromEntries(tags.map(t=>[t.id,t]))})
    return window.mapData
  },world)
  assert.deepEqual(actual.locations.map(p=>[p.id,p.title,p.description]),locations.map(p=>[p.id,p.title,p.description]))
  assert.deepEqual(actual.regions.map(r=>r.title),[...regions.values()])
  assert.equal(actual.tagsById[53].title,'白天')
  assert.equal(await apiPage.locator('.footer-large,#blobby-left').count(),0)
  await apiPage.close()
  console.log('原站异步赋值、区域、标签和 575 条点位译文通过')
  if (process.argv[2] && process.argv[3]) {
    const original=await readFile(process.argv[2],'utf8')
    const payload=JSON.parse(await readFile(process.argv[3],'utf8'))
    const {audit}=makePage(original,bundle,payload)
    assert.deepEqual(audit.review,[])
    assert.equal(audit.locations,575)
    assert.equal(audit.adCount,1)

    // Exercise the original sidebar DOM without running any archived scripts
    // or sending requests to external hosts.
    const $=load(original)
    $('script,style,link,iframe,object,embed,meta,base,source,noscript').remove()
    $('[src],[srcset],[style]').removeAttr('src srcset style')
    const snapshot=await browser.newPage()
    track(snapshot)
    await snapshot.addInitScript({content:bundle})
    await snapshot.route(url+'/sidebar',route=>route.fulfill({
      contentType:'text/html; charset=utf-8',
      headers:{'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'"},
      body:$.html()
    }))
    await snapshot.goto(url+'/sidebar')
    assert.equal(await snapshot.locator('#blobby-left,#blobby-left-inner,.footer-large').count(),0)
    assert.equal(await snapshot.locator('#right-sidebar:visible,#navbar-toggler-user:visible,#navbar-collapse-user:visible').count(),0)
    assert.equal(await snapshot.locator('#search-submit').innerText(),'搜索')
    assert.deepEqual(await snapshot.locator('#categories .category-item .title').allTextContents(),
      [...categories.values()].map(c=>c.title))
    const results=await snapshot.evaluate(async ({data,payload})=>{
      window.mapData=data
      await Promise.resolve()
      for(const key of ['maps','regions','locations','tags','tagsById']) window.mapData[key]=payload[key]
      return window.mapData.locations.map(p=>[p.id,p.title,p.description])
    },{data:mapLiteral(original).data,payload})
    assert.deepEqual(results,locations.map(p=>[p.id,p.title,p.description]))
    await snapshot.close()
    console.log('归档原页面侧栏与原始异步数据通过')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.kill()
}
