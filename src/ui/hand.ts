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
    const rect = target.getBoundingClientRect()
    const visible =
      rect.width > 8 &&
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth
    this.el.classList.toggle('on', visible)
    this.el.style.left = `${rect.left + rect.width * 0.62 - 16}px`
    this.el.style.top = `${rect.top + rect.height * 0.58 - 6}px`
    this.raf = requestAnimationFrame(this.track)
  }
}

/** Shows the hand after the child has been still, and again if the target drifts away. */
export function idleWatch(
  hand: Hand,
  getTarget: () => HTMLElement | null,
  onShow: () => void,
  delay = 5000,
): () => void {
  let timer = 0
  let spoken = false

  const show = () => {
    const target = getTarget()
    if (!target) {
      timer = window.setTimeout(show, 500)
      return
    }
    hand.show(getTarget, () => {
      if (getTarget()) show()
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

  window.addEventListener('pointerdown', arm)
  arm()
  return () => {
    window.clearTimeout(timer)
    window.removeEventListener('pointerdown', arm)
    hand.hide()
  }
}
