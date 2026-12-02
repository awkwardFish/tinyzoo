/**
 * Layered scenes from art/v1/scenes/<scene>. One composition for portrait and landscape:
 * the same layers, placed by the rule in each layout.json —
 *   sky: cover-fit (portrait or landscape plate);
 *   far, mid: bottom-anchored, scale = max(1, screenW / 2560) at @3x, centre-cropped;
 *   far bottom sits far_lift × mid height above the screen bottom;
 *   fg-left / fg-right: bottom corners, scale = min(fg_p|fg_l × screenH / fgH, 0.40|0.26 × screenW / fgW).
 * The art is drawn at @3x, so one art px is 1/3 CSS px at scale 1.
 */

type LayerName = 'sky-portrait' | 'sky-landscape' | 'far' | 'mid' | 'fg-left' | 'fg-right'

interface SceneLayout {
  scene: string
  layers: Record<LayerName, [number, number]>
  tune: { far_lift: number; fg_p: number; fg_l: number }
}

// Only the scenes a live game draws are bundled (each is ~4–9 MB). Add a scene here when its game ships.
const LAYOUTS = import.meta.glob('../../art/v1/scenes/{monkey,elephant,hippo}/layout.json', { eager: true, import: 'default' }) as Record<string, SceneLayout>
const FILES = import.meta.glob('../../art/v1/scenes/{monkey,elephant,hippo}/{sky-portrait.webp,sky-landscape.webp,far.webp,mid.webp,fg-left.webp,fg-right.webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

export type LayeredSceneId = 'monkey' | 'elephant' | 'hippo'

function file(scene: LayeredSceneId, name: string): string {
  const key = Object.keys(FILES).find((path) => path.endsWith(`/scenes/${scene}/${name}`))
  if (!key) throw new Error(`Missing scene layer ${scene}/${name}`)
  return FILES[key]!
}

const warmed = new Map<string, Promise<void>>()

/** Fetch and decode one layer once per session. A broken layer never holds a game back. */
function warm(src: string): Promise<void> {
  let done = warmed.get(src)
  if (!done) {
    const img = new Image()
    img.decoding = 'async'
    img.fetchPriority = 'high'
    img.src = src
    done = img.decode().catch(() => undefined)
    warmed.set(src, done)
  }
  return done
}

/**
 * Download and decode the layers a scene shows in this orientation, so the play screen can wait for
 * them and show scene and animal together. Only that scene's files: other games' art is never touched.
 */
export function preloadScene(scene: LayeredSceneId, landscape = window.innerWidth > window.innerHeight): Promise<void> {
  const names = [landscape ? 'sky-landscape.webp' : 'sky-portrait.webp', 'far.webp', 'mid.webp', 'fg-left.webp', 'fg-right.webp']
  return Promise.all(names.map((name) => warm(file(scene, name)))).then(() => undefined)
}

function layoutFor(scene: LayeredSceneId): SceneLayout {
  const key = Object.keys(LAYOUTS).find((path) => path.endsWith(`/scenes/${scene}/layout.json`))
  if (!key) throw new Error(`Missing scene layout ${scene}`)
  return LAYOUTS[key]!
}

/** Where things are, in CSS px from the host's top-left, after the last layout. */
export interface SceneGeometry {
  width: number
  height: number
  landscape: boolean
  /** CSS px per art px for far and mid. */
  stripScale: number
  /** Left edge of the far/mid strips (negative when centre-cropped). */
  stripLeft: number
  midTop: number
  farTop: number
  fgWidth: number
  fgHeight: number
}

export interface LayeredScene {
  readonly el: HTMLElement
  geometry(): SceneGeometry
  /** Vertical world scroll in CSS px (positive moves the ground down), with parallax per layer. */
  scroll(px: number): void
  /** Convert an x/y in mid-strip art px into host CSS px (scroll not applied). */
  midPoint(artX: number, artY: number): { x: number; y: number }
  /** Re-run layout (also runs on resize). */
  layout(): void
  destroy(): void
}

export const PARALLAX = { far: 0.35, mid: 1, fg: 1.25 } as const

export function mountLayeredScene(host: HTMLElement, scene: LayeredSceneId): LayeredScene {
  const data = layoutFor(scene)
  const el = document.createElement('div')
  el.className = 'layered-scene'
  el.dataset.layeredScene = scene
  el.setAttribute('aria-hidden', 'true')
  const img = (cls: string, name: string, load = true) => {
    const node = document.createElement('img')
    node.className = `ls-layer ${cls}`
    node.alt = ''
    node.decoding = 'async'
    node.draggable = false
    node.fetchPriority = 'high'
    if (load) node.src = file(scene, name)
    return node
  }
  // Only the sky for the current orientation loads; the other one loads if the phone turns.
  const startLandscape = (host.clientWidth || window.innerWidth) > (host.clientHeight || window.innerHeight)
  const skyP = img('ls-sky ls-sky-portrait', 'sky-portrait.webp', !startLandscape)
  const skyL = img('ls-sky ls-sky-landscape', 'sky-landscape.webp', startLandscape)
  const far = img('ls-far', 'far.webp')
  const mid = img('ls-mid', 'mid.webp')
  const fgL = img('ls-fg ls-fg-left', 'fg-left.webp')
  const fgR = img('ls-fg ls-fg-right', 'fg-right.webp')
  // Slots between layers so a game can put props (a tree, a log seat) at the right depth.
  const behindMid = document.createElement('div')
  behindMid.className = 'ls-slot ls-behind-mid'
  // In front of every layer, moving with the ground (a prop the child must read as near, like the finale tree).
  const front = document.createElement('div')
  front.className = 'ls-slot ls-front'
  el.append(skyP, skyL, far, behindMid, mid, fgL, fgR, front)
  host.prepend(el)

  let geo: SceneGeometry = {
    width: 0,
    height: 0,
    landscape: false,
    stripScale: 1 / 3,
    stripLeft: 0,
    midTop: 0,
    farTop: 0,
    fgWidth: 0,
    fgHeight: 0,
  }
  let scrolled = 0

  const place = () => {
    const width = el.clientWidth || host.clientWidth || window.innerWidth
    const height = el.clientHeight || host.clientHeight || window.innerHeight
    const landscape = width > height
    const [farW, farH] = data.layers.far
    const [midW, midH] = data.layers.mid
    const [fgW, fgH] = data.layers['fg-left']
    // max(1, screenW@3x / 2560) at @3x, expressed in CSS px per art px.
    const stripScale = Math.max(1, (width * 3) / midW) / 3
    const stripW = midW * stripScale
    const stripLeft = (width - stripW) / 2
    const midHeight = midH * stripScale
    const midTop = height - midHeight
    const farHeight = farH * stripScale
    const farBottom = data.tune.far_lift * midHeight
    const farTop = height - farBottom - farHeight
    // fg corners: scale is unit-free (ratio of screen to layer), so the same formula works in CSS px.
    const fgScale = Math.min(((landscape ? data.tune.fg_l : data.tune.fg_p) * height) / fgH, ((landscape ? 0.26 : 0.4) * width) / fgW)
    const fgWidth = fgW * fgScale
    const fgHeight = fgH * fgScale
    skyP.hidden = landscape
    skyL.hidden = !landscape
    const sky = landscape ? skyL : skyP
    if (!sky.getAttribute('src')) sky.src = file(scene, landscape ? 'sky-landscape.webp' : 'sky-portrait.webp')
    far.style.width = `${farW * stripScale}px`
    far.style.height = `${farHeight}px`
    far.style.left = `${(width - farW * stripScale) / 2}px`
    far.style.top = `${farTop}px`
    mid.style.width = `${stripW}px`
    mid.style.height = `${midHeight}px`
    mid.style.left = `${stripLeft}px`
    mid.style.top = `${midTop}px`
    for (const fg of [fgL, fgR]) {
      fg.style.width = `${fgWidth}px`
      fg.style.height = `${fgHeight}px`
      fg.style.top = `${height - fgHeight}px`
    }
    fgL.style.left = '0px'
    fgR.style.left = `${width - fgWidth}px`
    el.dataset.orientation = landscape ? 'landscape' : 'portrait'
    geo = { width, height, landscape, stripScale, stripLeft, midTop, farTop, fgWidth, fgHeight }
    applyScroll()
  }

  const applyScroll = () => {
    const y = scrolled
    far.style.transform = y ? `translate3d(0, ${(y * PARALLAX.far).toFixed(1)}px, 0)` : ''
    const midShift = y ? `translate3d(0, ${(y * PARALLAX.mid).toFixed(1)}px, 0)` : ''
    mid.style.transform = midShift
    behindMid.style.transform = midShift
    front.style.transform = midShift
    const fgShift = y ? `translate3d(0, ${(y * PARALLAX.fg).toFixed(1)}px, 0)` : ''
    fgL.style.transform = fgShift
    // fg-right(.webp) is already the mirrored file.
    fgR.style.transform = fgShift
  }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => place())
  observer?.observe(host)
  place()

  return {
    el,
    geometry: () => geo,
    scroll(px) {
      if (Math.abs(px - scrolled) < 0.05) return
      scrolled = px
      applyScroll()
    },
    midPoint(artX, artY) {
      return { x: geo.stripLeft + artX * geo.stripScale, y: geo.midTop + artY * geo.stripScale }
    },
    layout: place,
    destroy() {
      observer?.disconnect()
      el.remove()
    },
  }
}

/** The slot drawn between far and mid (props that stand behind the foreground ground). */
export function behindMidSlot(scene: LayeredScene): HTMLElement {
  return scene.el.querySelector<HTMLElement>('.ls-behind-mid')!
}

/** The slot drawn in front of every layer, scrolling with the ground. */
export function frontSlot(scene: LayeredScene): HTMLElement {
  return scene.el.querySelector<HTMLElement>('.ls-front')!
}

