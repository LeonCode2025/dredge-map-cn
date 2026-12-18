import { categories, places, pursuits } from './terms.js'
import { fish } from './fish.js'
import { ui } from './ui.js'
import overrides from './translations.json' with { type: 'json' }

const key = text => text.trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'").toLowerCase()
export const dictionary = new Map(
  [ui, places, categories, pursuits, fish, overrides].flatMap(section =>
    Object.entries(section).map(([en, zh]) => [key(en), zh])
  )
)

// Only translate complete phrases. Single-word substitutions inside unknown sentences
// could change the meaning of directions, quest conditions or proper names.
function phrase(text) {
  const exact = dictionary.get(key(text))
  if (exact) return exact
  if (!/[a-z]/i.test(text)) return text
  const limit = text.match(/^Free users can (track|mark) up to (\d+) locations\.$/i)
  if (limit) return '免费用户最多可' + (limit[1].toLowerCase()==='track'?'追踪':'标记') + ' ' + limit[2] + ' 个地点。'
  const count = text.match(/^(\d+)\s+(locations?|results?|found|remaining|markers?|notes?|items?)$/i)
  if (count) {
    const unit = count[2].toLowerCase().replace(/s$/, '')
    return ({
      location: count[1] + ' 个地点', result: count[1] + ' 条结果', found: '已找到 ' + count[1] + ' 个',
      remaining: '剩余 ' + count[1] + ' 个', marker: count[1] + ' 个标记', note: count[1] + ' 条笔记',
      item: count[1] + ' 件物品',
    })[unit]
  }
  const numbered = text.match(/^(.*?)(\s*(?:#\s*\d+|\(\d+(?:\s*\/\s*\d+)?\)|\d+\s*\/\s*\d+|\d+))$/)
  if (numbered && dictionary.has(key(numbered[1]))) return phrase(numbered[1]) + numbered[2]
  const amount = text.match(/^(\d+\s*[x×]|[x×]\s*\d+)\s+(.+)$/i)
  if (amount && dictionary.has(key(amount[2]))) return amount[1] + ' ' + phrase(amount[2])
  const punctuation = text.match(/^(.+?)(\.\.\.|…|[.:!?])$/)
  if (punctuation && dictionary.has(key(punctuation[1]))) {
    return phrase(punctuation[1]) + ({ '...': '…', '…': '…', '.': '。', ':': '：', '!': '！', '?': '？' })[punctuation[2]]
  }
  const wrapper = text.match(/^(\*\*|\*|\[|\()(.+?)(\*\*|\*|\]|\))$/)
  if (wrapper) return wrapper[1] + translate(wrapper[2]) + wrapper[3]
  const pieces = text.split(/(\s+[|/–—-]\s+|:\s+|,\s+|\s+&\s+|\s+(?=\()|\n+)/)
  if (pieces.length > 1) {
    const parts = pieces.map((piece, i) => i % 2 ? piece : translate(piece))
    if (!parts.some((part, i) => part !== pieces[i])) return text
    return parts.map((piece, i) => i % 2
      ? ({ ': ': '：', ', ': '、', ' & ': '和' })[piece] ?? piece
      : piece).join('')
  }
  return text
}

export function translate(text) {
  if (typeof text !== 'string' || !/[a-z]/i.test(text)) return text
  const source = text.trim()
  if (dictionary.has(key(source))) return text.replace(source, () => phrase(source))
  // Protect Markdown destinations, markup, URLs, and code. Translate link labels only.
  const parts = source.split(/(<[^>]+>|https?:\/\/[^\s)]+|\]\([^)]+\)|\x60[^\x60]+\x60|\*\*[^*]+\*\*|\[(?=[^\]]+\]\())/gi)
  const result = parts.map((part, i) => {
    if (i % 2) return part.startsWith('**') ? '**' + translate(part.slice(2, -2)) + '**' : part
    return part.replace(part.trim(), () => phrase(part.trim()))
  }).join('')
  return text.replace(source, () => result)
}

const displayFields = new Set(['name', 'title', 'description', 'info', 'template', 'label', 'hint', 'subtitle', 'popup_title', 'tooltip'])
const privateFields = new Set(['users', 'user', 'comments', 'notes', 'sharedNotes', 'userLocations', 'author', 'profile', 'settings', 'config', 'icons', 'media', 'images'])

export function localizeData(value, report = () => {}, path = 'mapData') {
  if (!value || typeof value !== 'object') return
  for (const [field, child] of Object.entries(value)) {
    if (privateFields.has(field)) continue
    const location = path + '.' + field
    if (typeof child === 'string' && displayFields.has(field)) {
      value[field] = translate(child)
      report(location, child, value[field])
    } else if (child && typeof child === 'object') {
      localizeData(child, report, location)
    }
  }
}
