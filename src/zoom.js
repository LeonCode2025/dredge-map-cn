// Chrome and Firefox report a trackpad pinch as Ctrl+wheel. Safari reports
// a cumulative scale; ordinary wheel events may use pixels, lines or pages.
export function wheelZoom(event, height) {
  const {deltaMode, deltaY, deltaX, ctrlKey} = event
  if (!Number.isFinite(deltaY) || !deltaY || (!ctrlKey && Math.abs(deltaX) > Math.abs(deltaY))) return 0
  const pixels = deltaY * (deltaMode === 1 ? 32 : deltaMode === 2 ? height : 1)
  if (ctrlKey && !deltaMode) return -pixels / (100 * Math.LN2)
  return Math.max(-.6, Math.min(.6, -pixels / 320))
}

export function enableZoom(map, limitsForView) {
  const container = map.getContainer()
  const clamp = z => Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), z))
  let frame, idle, target, lastTarget, focus, anchor, previousTime, gesture, pointer
  let direct = false

  // Use the same incremental move cycle as Leaflet 1.9's TouchZoom.
  // Repeated setView calls discard the loaded tiles on every input frame.
  function finish() {
    clearTimeout(idle)
    cancelAnimationFrame(frame)
    frame = gesture = null
    if (target == null) return
    target = null
    map.fire('viewreset')
    map._moveEnd(true)
  }
  function render(now) {
    frame = null
    const z = map.getZoom()
    const weight = direct ? 1 : 1 - Math.exp(-Math.max(8,now-previousTime) / 40)
    previousTime = now
    lastTarget = target
    const zoom = direct || Math.abs(target-z) < .001 ? target : z + (target-z)*weight
    const offset = focus.subtract(map.getSize().divideBy(2))
    const center = map.unproject(map.project(anchor,zoom).subtract(offset),zoom)
    const bounded = map._limitCenter(center,zoom,limitsForView(zoom))
    map._move(bounded,zoom,{pinch:true})
    // Once a boundary is reached, allow an immediate reversal.
    if (bounded !== center) anchor = map.containerPointToLatLng(focus)
    if (zoom !== target) frame = requestAnimationFrame(render)
    else if (!gesture) idle = setTimeout(finish, 95)
  }
  function zoomBy(delta, point, pinch = false, wheelInput = false) {
    if (!Number.isFinite(delta) || delta === 0) return
    const z = map.getZoom()
    if (target == null) {
      if (clamp(z+delta) === z) return
      map._stop()
      map._moveStart(true, false)
      previousTime = performance.now() - 16
      target = lastTarget = z
      focus = null
    }
    if (!focus || !focus.equals(point)) {
      focus = point
      anchor = map.containerPointToLatLng(point)
    }
    // A pinch reports changes in finger spacing, including reversals
    // between frames. Only a smoothed wheel has momentum to discard.
    if (wheelInput && !pinch && (lastTarget-z)*delta < 0) {
      target += z-lastTarget
      lastTarget = z
    }
    target = clamp(target + delta)
    direct = pinch
    clearTimeout(idle)
    if (!frame) frame = requestAnimationFrame(render)
  }
  function wheel(e) {
    if (e.target.closest('.leaflet-popup')) return
    e.preventDefault()
    if (gesture || map.touchZoom?._zooming) return
    zoomBy(wheelZoom(e,container.clientHeight),map.mouseEventToContainerPoint(e),e.ctrlKey,true)
  }
  function safari(e) {
    // Touchscreens are already handled by Leaflet's two-finger handler.
    if (map.touchZoom?._zooming || (!gesture && e.target.closest('.leaflet-popup'))) return
    e.preventDefault()
    if (e.type === 'gesturestart') {
      finish()
      // Safari versions differ in whether GestureEvent carries coordinates.
      const atPointer = Number.isFinite(e.clientX) && Number.isFinite(e.clientY) && (e.clientX || e.clientY)
      const source = atPointer ? e : pointer
      const point = source ? map.mouseEventToContainerPoint(source) : map.getSize().divideBy(2)
      gesture = {point, scale:1}
    } else if (gesture && e.type === 'gesturechange' && e.scale > 0 && Number.isFinite(e.scale)) {
      zoomBy(Math.log2(e.scale/gesture.scale), gesture.point, true)
      gesture.scale = e.scale
    } else if (e.type === 'gestureend') {
      gesture = null
      clearTimeout(idle)
      if (!frame) finish()
    }
    if (gesture) {
      // Recover if the cursor left the window and gestureend was lost.
      clearTimeout(idle)
      idle = setTimeout(finish,1500)
    }
  }
  container.addEventListener('wheel',wheel,{passive:false})
  for (const name of ['gesturestart','gesturechange','gestureend']) {
    container.addEventListener(name,safari,{passive:false})
  }
  container.addEventListener('pointerdown',finish,{capture:true})
  container.addEventListener('pointermove',e=>{
    if (e.pointerType==='mouse') pointer={clientX:e.clientX,clientY:e.clientY}
  })
  container.addEventListener('pointerleave',()=>{pointer=null})
  container.addEventListener('keydown',finish,{capture:true})
  window.addEventListener('blur',finish)
  map.on('resize',()=>{pointer=null;finish()})
  map.on('dblclick',e=>zoomBy(e.originalEvent.shiftKey ? -1 : 1, e.containerPoint))
  return {finish, step:delta=>zoomBy(delta,map.getSize().divideBy(2))}
}
