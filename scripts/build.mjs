import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, cp } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { makePage, mapLiteral, sourceURL } from './page.mjs'
import { chartSVG } from '../src/basemap.js'
import { verifyChart } from './verify-chart.mjs'

const out = 'dist'
await mkdir(out, { recursive: true })
const options = { bundle: true, target: 'es2020', charset: 'utf8', minify: true, supported: { 'template-literal':false } }
const result = await build({ ...options, entryPoints: ['src/runtime.js'], write: false })
const bundle = result.outputFiles[0].text
await writeFile(out + '/dredge-cn.js', bundle)
await mkdir('release', { recursive:true })
await writeFile('release/dredge-cn.user.js', `// ==UserScript==
// @name         MapGenie 渔帆暗涌 · 简体中文
// @namespace    https://github.com/LeonCode2025/dredge-map-cn
// @version      1.0.1
// @match        https://mapgenie.io/dredge/maps/world*
// @run-at       document-start
// @grant        none
// ==/UserScript==
` + bundle)

await cp('release/dredge-cn.user.js', out + '/dredge-cn.user.js')

if (process.argv[2] === '--source') {
  const download = url => execFileSync('curl',
    ['-fsSL', '--proto', '=https', '--max-time', '60', url],
    { maxBuffer: 40 * 1024 * 1024, encoding: 'utf8' })
  const source = process.argv[3] ? await readFile(process.argv[3], 'utf8') : download(sourceURL)
  const data = mapLiteral(source)?.data
  let payload
  if (data?.map?.id === 526 && !data.locations) {
    if (process.argv[4]) payload = JSON.parse(await readFile(process.argv[4], 'utf8'))
    else if (!process.argv[3]) payload = JSON.parse(download('https://mapgenie.io/api/v1/maps/526/data'))
  }
  const { html, audit } = makePage(source, bundle, payload)
  await mkdir('.cache', { recursive: true })
  await writeFile('.cache/review.json', JSON.stringify(audit, null, 2))
  await writeFile('.cache/source.html', html)
  console.log('已生成本地复核文件。地点数 %d，移除广告容器 %d，待复核文本 %d。', audit.locations, audit.adCount, audit.review.length)
} else {
  const svg = chartSVG()
  verifyChart(svg)
  await cp('web', out, { recursive: true })
  await cp('node_modules/leaflet/dist/leaflet.css', out + '/leaflet.css')
  const html = await readFile('web/index.html','utf8')
  const social = await readFile('data/social.html','utf8')
  await writeFile(out+'/regions.svg',svg)
  await build({ ...options, entryPoints: ['src/chart.js'], outfile: out + '/chart.js' })
  let page = html.replace('<!-- social -->',()=>social)
  for (const asset of ['style.css','chart.js']) {
    const version = createHash('sha256').update(await readFile(out+'/'+asset)).digest('hex').slice(0,12)
    page = page.replace('./'+asset,'./'+asset+'?v='+version)
  }
  await writeFile(out+'/index.html',page)
  console.log('已生成原站归档的本地中文版和原站简中脚本。')
}
