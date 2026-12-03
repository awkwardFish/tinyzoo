import { SCENE_SRC } from '../assets/scenes.ts'
import type { AppContext, Mounted } from '../app.ts'
import { type AnimalId } from '../core/types.ts'
import { GAMES } from '../games/registry.ts'
import { createRig, fitRig, greetOnce, preloadRig, rigSeen, warmRuntime, type Rig } from '../fx/rive.ts'
import { createSun } from '../ui/hold.ts'
import { preloadScene } from '../ui/layeredScene.ts'
import { atMost, decodeIn, pause as wait, warmImages } from '../ui/preload.ts'
import { iconBook, iconStar } from '../ui/icons.ts'

/** Small stills of each animal's rest pose (scripts/make-hub-stills.mjs), at 160, 320 and 480 px wide. */
const STILLS = import.meta.glob('../assets/hub-stills/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const STILL_WIDTHS = [160, 320, 480]

function stillSet(id: AnimalId): string {
  return STILL_WIDTHS.map((w) => `${STILLS[`../assets/hub-stills/${id}-${w}.webp`]} ${w}w`).join(', ')
}

const pause = wait

/** Which still file the browser will pick for a pen drawn `css` px wide on this screen. */
function stillFor(id: AnimalId, css: number): string {
  const want = css * (window.devicePixelRatio || 1)
  const w = STILL_WIDTHS.find((x) => x >= want) ?? STILL_WIDTHS[STILL_WIDTHS.length - 1]!
  return STILLS[`../assets/hub-stills/${id}-${w}.webp`]!
}

/**
 * Ahead of the zoo (from the title, while it is idle): its painting for this orientation and each pen's
 * still at the size it will be drawn, decoded, so Play opens the zoo complete.
 */
export function warmHub(): Promise<void> {
  const wide = window.innerWidth > window.innerHeight
  const photo = wide ? SCENE_SRC.hubLand : SCENE_SRC.hub
  const [nw, nh] = wide ? [1280, 720] : [720, 1280]
  const scale = Math.max(window.innerWidth / nw, window.innerHeight / nh)
  const dw = nw * scale
  const dh = nh * scale
  const stills = LAYOUT.filter((id) => !rigSeen(id)).map((id) => stillFor(id, wide ? WIDE[id].s * dw * 0.84 : Math.min(0.26 * dw * 0.84, (0.15 * dh * 0.9 * 876) / 985)))
  return warmImages([photo, ...stills], 'high')
}

/** Reading order. A wide screen lays these in four columns, each on its own pen. */
const LAYOUT: AnimalId[] = ['hippo', 'turtle', 'giraffe', 'panda', 'lion', 'monkey', 'elephant', 'penguin']

/** Portrait foot points, as percentages of the tall artwork. */
const SPOTS: Record<AnimalId, [number, number]> = {
  turtle: [62.3, 16.6],
  hippo: [30.8, 24.5],
  panda: [68.6, 33.8],
  giraffe: [33.1, 43],
  monkey: [69.9, 53],
  lion: [29.4, 62],
  penguin: [66.7, 71.2],
  elephant: [35.4, 84],
}

/** Foot point and pen ellipse measured on the 16:9 landscape artwork. */
const WIDE: Record<AnimalId, { x: number; y: number; cx: number; cy: number; rx: number; ry: number; s: number }> = {
  hippo: { x: 0.191, y: 0.408, cx: 0.191, cy: 0.367, rx: 0.08, ry: 0.09, s: 0.13 },
  turtle: { x: 0.398, y: 0.4, cx: 0.398, cy: 0.353, rx: 0.09, ry: 0.095, s: 0.12 },
  giraffe: { x: 0.61, y: 0.412, cx: 0.61, cy: 0.371, rx: 0.082, ry: 0.085, s: 0.13 },
  panda: { x: 0.816, y: 0.418, cx: 0.816, cy: 0.383, rx: 0.082, ry: 0.08, s: 0.12 },
  lion: { x: 0.175, y: 0.73, cx: 0.175, cy: 0.685, rx: 0.088, ry: 0.1, s: 0.13 },
  monkey: { x: 0.391, y: 0.735, cx: 0.391, cy: 0.703, rx: 0.088, ry: 0.09, s: 0.12 },
  elephant: { x: 0.607, y: 0.73, cx: 0.607, cy: 0.682, rx: 0.088, ry: 0.105, s: 0.13 },
  penguin: { x: 0.819, y: 0.728, cx: 0.819, cy: 0.683, rx: 0.088, ry: 0.1, s: 0.12 },
}

export function mountHub(screen: HTMLElement, ctx: AppContext): Mounted {
  screen.classList.add('hub-screen')
  screen.dataset.screen = 'hub'
  // Only the painting for this orientation loads; the other loads if the phone turns.
  screen.innerHTML = `
    <img class="hub-photo tall" alt="" />
    <img class="hub-photo wide" alt="" />
    <div class="pens"></div>
    <div class="hub-bar"></div>
  `
  const bar = screen.querySelector<HTMLElement>('.hub-bar')!
  const pens = screen.querySelector<HTMLElement>('.pens')!
  const tallPhoto = screen.querySelector<HTMLImageElement>('.hub-photo.tall')!
  const widePhoto = screen.querySelector<HTMLImageElement>('.hub-photo.wide')!
  const rigs = new Map<AnimalId, Rig>()
  const stills = new Map<AnimalId, HTMLImageElement>()
  // Background loads, cancelled when the child leaves the hub (except the animal they chose).
  const background = new Map<AnimalId, AbortController>()
  let chosen: AnimalId | null = null
  let gone = false

  for (const id of LAYOUT) {
    const game = GAMES[id]
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'enclosure'
    button.dataset.animal = id
    button.setAttribute('aria-label', id)
    const wide = WIDE[id]
    button.dataset.cx = String(wide.cx)
    button.dataset.cy = String(wide.cy)
    button.dataset.rx = String(wide.rx)
    button.dataset.ry = String(wide.ry)
    const n = LAYOUT.indexOf(id)
    button.style.setProperty('--idle-delay', `${(n * 0.47) % 2.8}s`)
    button.style.setProperty('--idle-time', `${3.2 + (n % 5) * 0.38}s`)
    button.style.setProperty('--blink-delay', `${(n * 0.91 + 0.3) % 5.2}s`)
    button.style.setProperty('--blink-time', `${5.6 + (n % 4) * 0.7}s`)
    button.innerHTML = `
      <span class="ground" aria-hidden="true"></span>
      <span class="buddy-slot"></span>
      <span class="badges"></span>
    `
    // Rive animal: its own idle and blink; greet on first sight, tap when touched. On a fresh visit the
    // pen shows a still of the same pose first, and the live animal fades in once the hub is idle.
    const fresh = !rigSeen(id)
    const rig = createRig(id, { lazy: fresh })
    rigs.set(id, rig)
    if (fresh) {
      const still = document.createElement('img')
      still.className = 'rig-still'
      still.alt = ''
      still.decoding = 'async'
      still.draggable = false
      rig.el.append(still)
      stills.set(id, still)
      void rig.ready.then(() => {
        if (gone || rig.el.dataset.ready !== 'yes') return
        rig.el.classList.add('live')
        window.setTimeout(() => {
          still.remove()
          rig.el.classList.remove('live')
        }, 450)
      })
    }
    button.querySelector('.buddy-slot')?.append(rig.el)
    greetOnce(rig, 'hub', 300 + n * 260)
    if (!game.available || !game.create) button.dataset.locked = 'yes'
    button.addEventListener('click', () => onChoose(id, button))
    pens.append(button)
  }

  const paintStars = () => {
    for (const id of LAYOUT) {
      const box = pens.querySelector(`[data-animal="${id}"] .badges`)
      if (!box) continue
      box.replaceChildren()
      for (let i = 0; i < ctx.save.stars(id); i++) {
        const star = document.createElement('span')
        star.className = 'badge'
        star.innerHTML = iconStar
        box.append(star)
      }
    }
  }
  paintStars()

  const sun = createSun('Grown-up settings. Press and hold.', () => ctx.openSettings())
  const home = document.createElement('button')
  home.type = 'button'
  home.className = 'icon-btn book'
  home.setAttribute('aria-label', 'tiny zoo')
  home.innerHTML = iconBook
  home.addEventListener('click', () => {
    ctx.audio.play('ui')
    ctx.go({ name: 'title' })
  })
  bar.append(home, sun)

  function onChoose(id: AnimalId, button: HTMLButtonElement) {
    ctx.audio.unlock()
    const game = GAMES[id]
    rigs.get(id)?.fire('tap')
    // A playable animal: start its files now, during the tap reaction, rather than when the game opens.
    if (game.available && game.create) {
      chosen = id
      rigs.get(id)?.load()
      if (game.scene) void preloadScene(game.scene)
    }
    if (!game.available || !game.create) {
      ctx.audio.play('ui')
      button.classList.add('nudge')
      window.setTimeout(() => button.classList.remove('nudge'), 500)
      return
    }
    ctx.audio.play('tap')
    const rect = button.getBoundingClientRect()
    ctx.particles.burst(rect.left + rect.width / 2, rect.top + rect.height * 0.45, '#fff6c8', 14)
    // The animal's tap reaction plays while the game prepares (at least 150 ms, so it is seen).
    ctx.go({ name: 'play', animal: id }, { hold: 150 })
  }

  const place = () => {
    const wide = screen.clientWidth > screen.clientHeight
    screen.dataset.layout = wide ? 'wide' : 'tall'
    const photo = wide ? widePhoto : tallPhoto
    if (!photo.getAttribute('src')) photo.src = wide ? SCENE_SRC.hubLand : SCENE_SRC.hub
    const box = screen.getBoundingClientRect()
    const nw = photo.naturalWidth || (wide ? 1280 : 720)
    const nh = photo.naturalHeight || (wide ? 720 : 1280)
    const scale = Math.max(box.width / nw, box.height / nh)
    const dw = nw * scale
    const dh = nh * scale
    const ox = (box.width - dw) / 2
    const oy = (box.height - dh) / 2
    for (const id of LAYOUT) {
      const button = pens.querySelector<HTMLElement>(`[data-animal="${id}"]`)
      if (!button) continue
      if (wide) {
        const spot = WIDE[id]
        const size = spot.s * dw
        button.style.left = `${ox + spot.x * dw}px`
        button.style.top = `${oy + spot.y * dh}px`
        button.style.width = `${size}px`
        button.style.height = `${size}px`
        button.style.transform = 'translate(-50%, -100%)'
        const rig = rigs.get(id)
        if (rig) fitRig(rig, size * 0.84, size * 0.9)
      } else {
        const spot = SPOTS[id]
        button.style.left = `${ox + (spot[0] / 100) * dw}px`
        button.style.top = `${oy + (spot[1] / 100) * dh}px`
        button.style.width = `${0.26 * dw}px`
        button.style.height = `${0.15 * dh}px`
        button.style.transform = 'translate(-50%, -100%)'
        const rig = rigs.get(id)
        if (rig) fitRig(rig, 0.26 * dw * 0.84, 0.15 * dh * 0.9)
      }
    }
  }
  /** The sun (grown-up settings) must never cover an animal: shrink a rig that reaches under it. */
  const clearSun = () => {
    const sunBox = sun.getBoundingClientRect()
    if (sunBox.width < 4) return
    for (const rig of rigs.values()) {
      for (let i = 0; i < 8; i++) {
        const box = rig.el.getBoundingClientRect()
        const pad = 6
        const hit = box.right > sunBox.left - pad && box.left < sunBox.right + pad && box.top < sunBox.bottom + pad && box.bottom > sunBox.top - pad
        if (!hit) break
        rig.el.style.width = `${(box.width * 0.94).toFixed(1)}px`
      }
    }
  }
  /** Pick each still's file for the size its pen is drawn at (the browser adds the screen density). */
  const sizeStills = () => {
    for (const [id, still] of stills) {
      const width = rigs.get(id)?.el.getBoundingClientRect().width ?? 0
      if (width < 2) continue
      still.sizes = `${Math.ceil(width)}px`
      if (!still.srcset) still.srcset = stillSet(id)
    }
  }
  const placeAll = () => {
    place()
    clearSun()
    sizeStills()
  }
  placeAll()
  tallPhoto.addEventListener('load', placeAll)
  widePhoto.addEventListener('load', placeAll)
  const observer = new ResizeObserver(placeAll)
  observer.observe(screen)

  // Wake the animals once the hub has settled: playable games first (their files are what a tap needs
  // next), one at a time so the first ones come alive quickly. Skipped when the phone asks to save data.
  const wake = async () => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (connection?.saveData) return
    await Promise.all([...stills.values()].map((still) => still.decode().catch(() => undefined)))
    // First what a tap needs next: each playable game's scene, its animal file and its first level's
    // art, starting as soon as the zoo is up (the engine itself loaded during the title).
    warmRuntime()
    const games = (['elephant', 'monkey', 'hippo'] as AnimalId[]).filter((id) => LAYOUT.includes(id))
    for (const id of [...games, ...LAYOUT.filter((id) => !games.includes(id))]) {
      const game = GAMES[id]
      if (gone) return
      if (!game.available || !game.create) continue
      const controller = new AbortController()
      background.set(id, controller)
      await atMost(
        Promise.all([game.scene ? preloadScene(game.scene) : null, preloadRig(id, controller.signal, game.rigFile), game.warm?.({ hippoTray: ctx.save.data.hippo })]),
        20000,
      )
    }
    if (!stills.size) return
    const order = [...LAYOUT].sort((a, b) => Number(Boolean(GAMES[b].create)) - Number(Boolean(GAMES[a].create)))
    for (const id of order) {
      if (gone) return
      const rig = rigs.get(id)
      if (!rig || !stills.has(id)) continue
      const controller = new AbortController()
      background.set(id, controller)
      rig.load(controller.signal)
      await Promise.race([rig.ready, pause(20000)])
    }
  }
  void wake()

  const onReset = () => paintStars()
  window.addEventListener('tinyzoo-progress-reset', onReset)
  ctx.speak('hub')

  // Shown in one go: the painting and every pen's animal (a still, or a live one already loaded) drawn.
  const photo = () => (screen.clientWidth > screen.clientHeight ? widePhoto : tallPhoto)
  const loaded = (img: HTMLImageElement) =>
    img.complete && img.naturalWidth > 0 ? Promise.resolve() : new Promise<void>((done) => img.addEventListener('load', () => done(), { once: true }))
  const frame = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
  const ready = Promise.all([
    loaded(photo()).then(() => photo().decode().catch(() => undefined)),
    decodeIn(pens),
    ...[...rigs].filter(([id]) => !stills.has(id)).map(([, rig]) => atMost(rig.ready, 3000)),
  ]).then(frame)

  return {
    cleanup: () => {
    gone = true
    for (const [id, controller] of background) if (id !== chosen) controller.abort()
    observer.disconnect()
    for (const rig of rigs.values()) rig.destroy()
    window.removeEventListener('tinyzoo-progress-reset', onReset)
    },
    ready,
  }
}
