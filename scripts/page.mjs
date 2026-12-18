import { load } from 'cheerio'
import { localizeData, translate } from '../src/copy.js'
import { adSelector, ignored, attributes, css } from '../src/selectors.js'

export const sourceURL = 'https://mapgenie.io/dredge/maps/world'

// Parse the public JSON object; never evaluate a script from the source page.
export function mapLiteral(script) {
  const match = /\bwindow\.mapData\s*=\s*(?=\{)/.exec(script)
  if (!match) return null
  const start = match.index + match[0].length
  let depth = 0, quoted = false
  for (let i = start; i < script.length; i++) {
    const char = script[i]
    if (quoted && char === '\\') { i++; continue }
    if (char === '"') quoted = !quoted
    if (quoted) continue
    if (char === '{') depth++
    if (char === '}' && --depth === 0) {
      return { start, end: i + 1, data: JSON.parse(script.slice(start, i + 1)) }
    }
  }
  throw new Error('未能读完 window.mapData，请检查网页是否完整')
}

export function makePage(source, bundle, payload) {
  const $ = load(source)
  const untranslated = new Map()
  let fields = 0, changed = 0
  function report(path, original, output) {
    if (!original.trim()) return
    fields++
    if (original !== output) changed++
    const visible = output.replace(/\]\([^)]*\)|<[^>]*>|https?:\/\/\S+|\b(Map\s?Genie|Facebook|Bluesky|Twitter|Reddit|WhatsApp|VK|DLC|PRO|HTML|NPC|GPS|XP)\b/gi, '')
    if (/[a-z]{2,}/i.test(visible)) {
      const key = original.trim()
      if (!untranslated.has(key)) untranslated.set(key, { path, source: key, result: output.trim(), occurrences: 0 })
      untranslated.get(key).occurrences++
    }
  }
  if (!/dredge|渔帆暗涌/i.test($('title').text() + $('link[rel=canonical]').attr('href'))) {
    throw new Error('未识别到《渔帆暗涌》页面，已停止生成')
  }
  if ($('[data-user-id]:not([data-user-id=""]):not([data-user-id="0"])').length) {
    throw new Error('请使用未登录状态下获取的公开页面，不要使用个人账户快照')
  }

  const adCount = $(adSelector).length
  $(adSelector).remove()
  const adsInSidebar = $('#left-sidebar.footer-large').length
  $('#left-sidebar').removeClass('footer-large')
  if (adsInSidebar) $('#categories, #search-results-wrapper').css('padding-bottom', '0')
  $('meta[name="csrf-token"],base,link[rel=canonical]').remove()
  $('html').attr('lang', 'zh-CN')
  $('head').prepend('<base href="' + sourceURL + '">')
  let count = null
  $('script:not([src])').each((_, node) => {
    const script = $(node).html()
    const literal = mapLiteral(script)
    if (!literal) return
    const { start, end, data } = literal
    if (data.user || data.notes?.length || data.userLocations?.length) throw new Error('检测到个人数据，请使用未登录的公开页面')
    if (!data.locations && payload) {
      if (payload.map?.id !== data.map?.id || payload.user || payload.notes?.length) {
        throw new Error('地图编号不一致或包含私人数据')
      }
      // The script hook handles the live request. Audit a separate copy here
      // so a stale response cannot replace data served by the original site.
      const { locations, regions, tags } = structuredClone(payload)
      localizeData({locations, regions, tags}, report, 'api')
      count = Object.keys(locations ?? {}).length
      for (const group of data.groups ?? []) {
        for (const c of group.categories) {
          if (c.locations_count != null && Object.values(locations ?? {}).filter(p => p.category_id === c.id).length !== c.locations_count) {
            throw new Error('接口点位数与页面分类不符，分类编号 ' + c.id)
          }
        }
      }
    } else count = Object.keys(data.locations ?? {}).length
    localizeData(data, report)
    const localized = JSON.stringify(data).replace(/</g, '\\u003c')
    $(node).text(script.slice(0, start) + localized + script.slice(end))
  })
  if (!count) throw new Error('缺少点位。异步页面请同时提供地图的公开 JSON 文件。')

  $('*').each((_, element) => {
    const el = $(element)
    if (el.closest(ignored).length) return
    for (const name of attributes) {
      const value = el.attr(name)
      if (!value) continue
      const translated = translate(value)
      report(element.tagName + '@' + name, value, translated)
      el.attr(name, translated)
    }
    el.contents().each((_, child) => {
      if (child.type !== 'text') return
      const text = translate(child.data)
      report(element.tagName, child.data, text)
      child.data = text
    })
  })
  $('meta[property="og:title"],meta[name="twitter:title"],meta[name=description],meta[property="og:description"]').each((_, tag) => {
    const value = $(tag).attr('content') ?? ''
    report('meta', value, translate(value))
    $(tag).attr('content', translate(value))
  })
  $('head').prepend('<style id="dredge-cn-css">' + css + '</style>')
  $('head').prepend('<script>' + bundle.replace(/<\/script/gi, '<\\/script') + '</script>')
  return {
    html: $.html(),
    audit: { sourceURL, locations: count, fields, changed, adCount, review: [...untranslated.values()] }
  }
}
