export interface Pan {
  clamp: () => void
  jump: (x: number, y: number) => void
  consumed: () => boolean
  destroy: () => void
}

export function attachPan(viewport: HTMLElement, map: HTMLElement): Pan {
  let x = 0
  let y = 0
  let dragging = false
  let moved = false
  let suppress = false
  let originX = 0
  let originY = 0
  let startX = 0
  let startY = 0
  let lastX = 0
  let lastY = 0
  let lastT = 0
  let vx = 0
  let vy = 0
  let raf = 0

  const limits = () => {
    const extraX = viewport.clientWidth - map.offsetWidth
    const extraY = viewport.clientHeight - map.offsetHeight
    return {
      minX: Math.min(0, extraX),
      maxX: Math.max(0, extraX),
      minY: Math.min(0, extraY),
      maxY: Math.max(0, extraY),
    }
  }

  const apply = (nextX: number, nextY: number) => {
    const { minX, maxX, minY, maxY } = limits()
    x = Math.max(minX, Math.min(maxX, nextX))
    y = Math.max(minY, Math.min(maxY, nextY))
    map.style.transform = `translate3d(${x}px, ${y}px, 0)`
  }

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    dragging = true
    moved = false
    startX = event.clientX
    startY = event.clientY
    originX = x
    originY = y
    lastX = event.clientX
    lastY = event.clientY
    lastT = performance.now()
    vx = 0
    vy = 0
    cancelAnimationFrame(raf)
  }

  const onMove = (event: PointerEvent) => {
    if (!dragging) return
    const dx = event.clientX - startX
    const dy = event.clientY - startY
    if (!moved && Math.hypot(dx, dy) > 10) {
      moved = true
      viewport.setPointerCapture(event.pointerId)
    }
    if (moved) apply(originX + dx, originY + dy)
    const now = performance.now()
    const dt = Math.max(8, now - lastT)
    vx = ((event.clientX - lastX) / dt) * 16
    vy = ((event.clientY - lastY) / dt) * 16
    lastX = event.clientX
    lastY = event.clientY
    lastT = now
  }

  const onUp = () => {
    if (!dragging) return
    dragging = false
    if (!moved) return
    suppress = true
    window.setTimeout(() => {
      suppress = false
    }, 80)
    const flick = () => {
      vx *= 0.9
      vy *= 0.9
      if (Math.hypot(vx, vy) < 0.4) return
      apply(x + vx, y + vy)
      raf = requestAnimationFrame(flick)
    }
    flick()
  }

  viewport.addEventListener('pointerdown', onDown)
  viewport.addEventListener('pointermove', onMove)
  viewport.addEventListener('pointerup', onUp)
  viewport.addEventListener('pointercancel', onUp)
  apply(0, 0)

  return {
    clamp: () => apply(x, y),
    jump: (nx: number, ny: number) => apply(nx, ny),
    consumed: () => {
      const was = suppress
      suppress = false
      return was
    },
    destroy: () => {
      cancelAnimationFrame(raf)
      viewport.removeEventListener('pointerdown', onDown)
      viewport.removeEventListener('pointermove', onMove)
      viewport.removeEventListener('pointerup', onUp)
      viewport.removeEventListener('pointercancel', onUp)
    },
  }
}
