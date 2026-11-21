import { iconHand } from './icons.ts'

export class Hand {
  readonly el: HTMLElement
  private getter: (() => HTMLElement | null) | null = null
  private onLost: (() => void) | null = null
  private raf = 0

  constructor() {
    this.el = document.createElement('div')
    this.el.className = 'hand'
    this.el.setAttribute('aria-hidden', 'true')
    this.el.innerHTML = iconHand
  }

  show(getter: () => HTMLElement | null, onLost?: () => void) {
    this.getter = getter
    this.onLost = onLost ?? null
    cancelAnimationFrame(this.raf)
    this.raf = requestAnimationFrame(this.track)
  }

  hide() {
    this.getter = null
    this.onLost = null
    this.el.classList.remove('on')
    cancelAnimationFrame(this.raf)
  }

  private track = () => {
    const target = this.getter?.() ?? null
    if (!target || !target.isConnected) {
      const lost = this.onLost
      this.hide()
      lost?.()
      return
    }
    if (target.classList.contains('balloon') && (target.dataset.match !== 'yes' || (target as HTMLElement).hidden)) {
      this.el.classList.remove('on')
      this.raf = requestAnimationFrame(this.track)
      return
    }
    const face = target.querySelector('svg')
    const rect = (face ?? target).getBoundingClientRect()
    const fully =
      rect.width > 8 &&
      rect.top > 4 &&
      rect.left > 4 &&
      rect.bottom < window.innerHeight - 4 &&
      rect.right < window.innerWidth - 4
    this.el.classList.toggle('on', fully)
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    this.el.style.left = `${cx - 38}px`
    this.el.style.top = `${cy - 14}px`
    this.raf = requestAnimationFrame(this.track)
  }
}

/** Shows the hand after the child has been still, and again if the target drifts away. */
export function idleWatch(
  hand: Hand,
  getTarget: () => HTMLElement | null,
  onShow: () => void,
  delay = 5000,
  resetOnPointer = true,
): () => void {
  let timer = 0
  let spoken = false

  const connected = () => {
    const target = getTarget()
    return target?.isConnected ? target : null
  }

  const show = () => {
    if (!connected()) {
      timer = window.setTimeout(show, 500)
      return
    }
    hand.show(connected, () => {
      if (connected()) show()
      else timer = window.setTimeout(show, 500)
    })
    if (!spoken) {
      spoken = true
      onShow()
    }
  }

  const arm = () => {
    window.clearTimeout(timer)
    spoken = false
    hand.hide()
    timer = window.setTimeout(show, delay)
  }

  if (resetOnPointer) window.addEventListener('pointerdown', arm)
  arm()
  return () => {
    window.clearTimeout(timer)
    if (resetOnPointer) window.removeEventListener('pointerdown', arm)
    hand.hide()
  }
}
