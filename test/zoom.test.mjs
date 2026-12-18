import test from 'node:test'
import assert from 'node:assert/strict'
import { wheelZoom } from '../src/zoom.js'

test('触摸板捏合的连续事件按倍率相乘，反向等量缩放回到起点',()=>{
  const pinch = scale=>wheelZoom({deltaMode:0,ctrlKey:true,deltaY:-100*Math.log(scale)},800)
  for (const scale of [.65,.99,1.001,1.25,2]) {
    assert.ok(Math.abs(2**pinch(scale)-scale)<1e-10)
    assert.ok(Math.abs(pinch(scale)+pinch(1/scale))<1e-10)
  }
})
test('滚动保留微小增量，过滤横滑和无效值，限制单次滚动幅度',()=>{
  const scroll = (deltaY,deltaMode=0,deltaX=0)=>wheelZoom({deltaY,deltaMode,deltaX},800)
  assert.equal(scroll(1,1),scroll(32))
  assert.equal(scroll(1,2),scroll(800))
  assert.equal(scroll(1,0,4),0)
  assert.equal(scroll(Infinity),0)
  assert.equal(scroll(NaN),0)
  assert.equal(scroll(0),0)
  assert.ok(scroll(-.2)>0)
  assert.equal(scroll(-.2),-scroll(.2))
  assert.ok(Math.abs(scroll(1000))<1)
})
