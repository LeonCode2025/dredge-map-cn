import world from '../data/world.json' with { type: 'json' }
import { translate } from './copy.js'
import { grid } from './basemap.js'

export const groups = world.groups.map(g => ({
  ...g, title:translate(g.title),
  categories:g.categories.map(c => ({...c, title:translate(c.title), info:translate(c.info)}))
}))
export const categories = new Map(groups.flatMap(g => g.categories.map(c => [c.id, c])))
export const regions = new Map(world.regions.map(r => [r.id, translate(r.title)]))

// The source uses Web Mercator. The game grid starts at the upper left of
// the printed chart, not the edge of a tile. A–S run east, 15 to -9 south.
export function gridRef(lat, lng) {
  const x = (lng/360 + .5) * 2**21 - 4078*256
  const y = (.5 - Math.asinh(Math.tan(lat*Math.PI/180))/(2*Math.PI)) * 2**21 - 4078*256
  const col = Math.floor((x-grid.left)/grid.step)
  const row = 15 - Math.floor((y-grid.top)/grid.step)
  return col >= 0 && col < 19 && row >= -9 && row <= 15 ? String.fromCharCode(65+col) + row : ''
}

// The public tags are incomplete and sometimes contradict the popup.
// Use an explicit time in the description, then fall back to the tag IDs.
export function fishingTimes(p) {
  const time = p.description?.match(/\*\*Time:?\*\*\s*([^\n]+)/i)?.[1].trim().toLowerCase()
  if (time === 'day') return [53]
  if (time === 'night') return [54]
  if (time === 'any' || (time?.includes('day') && time.includes('night'))) return [53,54]
  return p.tags
}

export const locations = world.locations.map(p => ({
  ...p, times:fishingTimes(p), name:p.title, title:translate(p.title), description:translate(p.description),
  ll:[Number(p.latitude),Number(p.longitude)], ref:gridRef(Number(p.latitude),Number(p.longitude)),
  region:regions.get(p.region_id) || '', category:categories.get(p.category_id)
}))
export const byId = new Map(locations.map(p => [p.id, p]))
