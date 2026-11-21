import { sunMarkup } from './icons.ts'

export function createSun(label: string, onHold: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'sun'
  button.setAttribute('aria-label', label)
  button.innerHTML = sunMarkup
  bindHold(button, 3000, onHold)
  return button
}

export function bindHold(el: HTMLElement, ms: number, onFire: () => void) {
  const ring = el.querySelector('.hold-ring circle') as SVGCircleElement | null
  let start = 0
  let active = false
  let raf = 0
  let fired = false

  const paint = (progress: number) => {
    if (ring) ring.style.strokeDashoffset = String(100 - progress * 100)
  }

  const stop = () => {
    active = false
    cancelAnimationFrame(raf)
    if (!fired) paint(0)
    fired = false
  }

  const frame = (now: number) => {
    if (!active) return
    const progress = Math.min(1, (now - start) / ms)
    paint(progress)
    if (progress >= 1) {
      active = false
      fired = true
      paint(0)
      onFire()
      return
    }
    raf = requestAnimationFrame(frame)
  }

  const startHold = () => {
    active = true
    fired = false
    start = performance.now()
    raf = requestAnimationFrame(frame)
  }

  el.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    el.setPointerCapture(event.pointerId)
    startHold()
  })
  el.addEventListener('pointerup', stop)
  el.addEventListener('pointercancel', stop)
  el.addEventListener('keydown', (event) => {
    if (event.repeat) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      startHold()
    }
  })
  el.addEventListener('keyup', (event) => {
    if (event.key === 'Enter' || event.key === ' ') stop()
  })
  el.addEventListener('click', (event) => event.preventDefault())
}
