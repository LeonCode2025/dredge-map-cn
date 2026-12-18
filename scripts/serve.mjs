import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', txt:'text/plain', jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png' }
const root = existsSync(new URL('./index.html',import.meta.url))
  ? new URL('./',import.meta.url) : new URL('../dist/',import.meta.url)
const port = Number(process.env.PORT || 3000)
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  const file = ['/', '/dredge/maps/world', '/dredge/maps/world/'].includes(path) ? 'index.html' : path.replace(/^\/dredge\/maps\/(?:world\/)?|^\//, '')
  const type = /^assets\/media\/[\w-]+\.png$/.test(file) ? 'image/jpeg' : types[file.split('.').pop()]
  if (type && /^(?:[\w-]+\/)*[\w-]+\.[\w]+$/.test(file)) {
    try {
      const contents = await readFile(new URL(file,root))
      res.writeHead(200, { 'content-type': type.startsWith('text/') ? type + '; charset=utf-8' : type })
      return res.end(contents)
    } catch { /* Fall through to 404. */ }
  }
  res.writeHead(404)
  res.end('Not Found')
}).listen(port, '0.0.0.0', () => console.log('地图服务已启动，端口', server.address().port))
