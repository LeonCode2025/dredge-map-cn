import { localizeData, translate } from './copy.js'
import { adSelector, ignored, attributes, css } from './selectors.js'

// For integration in the site's own template this runs before mapData is assigned.
// For a generated snapshot the data is already localized in the HTML.
if (!Object.hasOwn(window, 'mapData')) {
  Object.defineProperty(window, 'mapData', {
    configurable: true,
    set(data) {
      Object.defineProperty(window, 'mapData', { configurable: true, writable: true, enumerable: true, value: data })
      localizeData(data)
    }
  })
} else {
  localizeData(window.mapData)
}

function patchAttributes(element) {
  for (const name of attributes) {
    const value = element.getAttribute(name)
    if (!value) continue
    const result = translate(value)
    if (value !== result) element.setAttribute(name, result)
  }
}

function patch(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (!node.parentElement || node.parentElement.closest(ignored)) return
    const result = translate(node.data)
    if (result !== node.data) node.data = result
    return
  }
  if (!(node instanceof Element)) return
  if (node.matches(adSelector)) {
    node.remove()
    return
  }
  if (node.closest(ignored)) return
  patchAttributes(node)
  for (const child of [...node.childNodes]) patch(child)
}

function init() {
  document.documentElement.lang = 'zh-CN'
  if (!document.getElementById('dredge-cn-css')) {
    const style = document.createElement('style')
    style.id = 'dredge-cn-css'
    style.textContent = css
    document.head.append(style)
  }
  patch(document.documentElement)
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.target.matches(adSelector)) record.target.remove()
        else if (!record.target.closest(ignored)) patchAttributes(record.target)
      } else if (record.type === 'characterData') patch(record.target)
      else for (const node of record.addedNodes) if (node.isConnected) patch(node)
    }
  }).observe(document.documentElement, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: [...attributes, 'id', 'class']
  })
}

if (document.head) init()
else document.addEventListener('DOMContentLoaded', init, { once: true })
