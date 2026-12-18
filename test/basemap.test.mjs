import test from 'node:test'
import assert from 'node:assert/strict'
import coast from '../data/coastlines.json' with {type:'json'}
import { chartSVG } from '../src/basemap.js'
import { verifyChart, verifyCoasts } from '../scripts/verify-chart.mjs'

test('海图的岸线闭合且不相交，地名与岸线分离',()=>{
  verifyChart(chartSVG())
})
test('重新引入遮罩、局部补丁或错位的岸线应阻断构建',()=>{
  const svg=chartSVG()
  for (const patch of ['<mask/>','<image/>','<path fill="#d4c9b4" d="M300 400l10 10h40Z"/>']) {
    assert.throws(()=>verifyChart(svg.replace('</svg>',patch+'</svg>')))
  }
  assert.throws(()=>verifyChart(svg.replace('<use ','<use x="1" ')))
})
test('损坏的岸线不能通过几何检查',()=>{
  const invalid=structuredClone(coast)
  invalid.islands[0]=[[352,210],[359,217],[352,217],[359,210]]
  assert.throws(()=>verifyCoasts(invalid),/岸线相交/)
})
