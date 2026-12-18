import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { makePage } from './page.mjs'

const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '0' } })
let browser
try {
  const [message] = await once(server.stdout, 'data')
  const url = 'http://127.0.0.1:' + message.toString().trim().match(/\d+$/)[0]
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
  const errors = []
  const track = page => {
    page.setDefaultTimeout(4000)
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
    })
  }
  await mkdir('.cache', { recursive:true })
  for (const [width,height] of [[1366,850],[390,844]]) {
    const page = await browser.newPage({ viewport: {width,height}, hasTouch: width < 500 })
    track(page)
    await page.goto(url + '/dredge/maps/world', { waitUntil:'networkidle' })
    await page.waitForSelector('.pin')
    assert.equal(await page.locator('#blobby-left,.billboard').count(),0)
    assert.equal(await page.locator('.pin').count(),30)
    await page.screenshot({ path: '.cache/map-' + width + '.png' })
    const positions = await page.locator('.pin').evaluateAll(pins => pins.map(pin => {
      const box = pin.getBoundingClientRect()
      return [box.x + box.width/2, box.y + box.height/2]
    }))
    const inView = positions.filter(([x,y]) => x > 0 && x < width && y > 0 && y < height)
    assert.ok(inView.length >= 24)
    for (const [i,[x,y]] of inView.entries()) {
      assert.ok(inView.slice(i+1).every(([xx,yy]) => Math.hypot(xx-x,yy-y) > 27))
    }
    if (width > 500) await page.screenshot({ path: '.cache/preview.jpg', quality: 90 })
    if (width < 500) await page.click('#sidebar')
    await page.click('#hide')
    assert.equal(await page.locator('.pin').count(),0)
    await page.click('[data-type="fish"]')
    assert.equal(await page.locator('.pin').count(),4)
    await page.click('#show')
    await page.fill('#search','大马罗')
    await page.locator('.result[aria-label="大马罗"]').click()
    assert.equal(await page.textContent('.detail h3'),'大马罗')
    await page.click('[aria-label="下一条"]')
    assert.equal(await page.textContent('.detail h3'),'新的开始')
    await page.click('.done')
    assert.equal(await page.textContent('#count'),'1 / 58')
    await page.reload()
    await page.waitForSelector('.pin')
    assert.equal(await page.textContent('#count'),'1 / 58')
    if (width < 500) await page.click('#sidebar')
    await page.check('#hide-found')
    await page.fill('#search','Oarfish')
    await page.click('.result')
    assert.equal(await page.textContent('.detail h3'),'皇带鱼')
    await page.screenshot({ path: '.cache/fish-' + width + '.png' })
    await page.click('.leaflet-popup-close-button')
    await page.click('#layers')
    await page.uncheck('#labels')
    assert.equal(await page.locator('.sea').count(),0)
    await page.uncheck('#grid')
    assert.equal(await page.locator('img[src="./grid.svg"]').count(),0)
    await page.click('#layers')
    await page.click('#reset')
    await page.click('.pin[aria-label*="大马罗"]')
    assert.equal(await page.textContent('.detail h3'),'大马罗')
    await page.click('.leaflet-popup-close-button')
    await page.evaluate(() => { location.hash = 'figure-in-white' })
    await page.waitForSelector('.detail h3')
    assert.equal(await page.textContent('.detail h3'),'白袍人')
    assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth),true)
    await page.close()
    console.log(width + 'px 独立地图交互通过')
  }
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
      container.innerHTML = '<button aria-label="Close">Mark as Found</button>'
      document.body.append(container)
      const ad = document.createElement('div')
      ad.id = 'blobby-left'
      document.querySelector('aside').append(ad)
    })
    await page.getByText('标为已找到').waitFor()
    assert.equal(await page.getByRole('button',{ name:'关闭' }).count(),1)
    assert.equal(await page.locator('#blobby-left').count(),0)
    await page.close()
    console.log(mode + '样例交互通过')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.kill()
}
