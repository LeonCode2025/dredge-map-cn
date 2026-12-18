export const adSelector = [
  '#blobby-left', '#left-sidebar .billboard', '#left-sidebar .ad-container',
  '#left-sidebar .ad-slot', '#left-sidebar [id^="div-gpt-ad-"]', '#sidebar-ad',
  '#left-sidebar-ad', '#left-sidebar .sidebar-ad', '#left-sidebar [data-ad-slot]'
].join(',')

export const ignored = [
  'style', 'script', 'template', 'noscript', 'textarea', 'pre', 'code', 'kbd',
  '[contenteditable]', '[translate="no"]', '.user-note', '.note-body', '.comment-body', '.username',
  'input:not([placeholder])'
].join(',')
export const attributes = ['title', 'placeholder', 'aria-label', 'alt', 'data-title', 'data-original-title', 'data-tooltip']
// Keep the original site's mount points available to its scripts.
export const css = `
${adSelector} { display:none !important }
#right-sidebar, #navbar-toggler-user, #navbar-collapse-user { display:none !important }
#left-sidebar.footer-large #categories, #left-sidebar.footer-large #search-results-wrapper {
  padding-bottom:0 !important;
}
html[lang="zh-CN"] :is(#left-sidebar, .leaflet-popup-content, .mapboxgl-popup-content, .maplibregl-popup-content) {
  text-transform:none;
  line-break:strict;
  word-break:normal;
}
`
