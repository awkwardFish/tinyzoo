/**
 * Where the tray, Hippo and the pond go (DESIGN.md §4, art/v1/games/hippo/README.md).
 * One composition for both orientations: portrait stacks the tray on the grass bank above Hippo,
 * landscape puts the tray left-centre and Hippo in the right third. Same pond, same Hippo, same tray.
 */

/** Bank tray (tray/bank/slice.json): rim thickness and the 20 px pad around assembled_WxH.png, at 512 px per cell. */
export const TRAY_ART = { cell: 512, pad: 20, rim: { w: 186, e: 183, n: 197, s: 172 } } as const
/** Hippo artboard (RIGS.hippo) and the waterline at her shoulders: parts-canvas y 720 + offset 160. */
export const HIPPO_ART = { w: 1500, h: 1320, box: [203, 209, 1201, 1214] as const, waterline: 880 } as const
/** The hippo scene's mid strip (2560 x 691): grass on top, the pond's near edge 197 art px down. */
export const MID_WATER = 197

export interface Insets {
  t: number
  b: number
  l: number
  r: number
}
export interface SceneSpots {
  /** Top of the mid strip (CSS px) and CSS px per mid art px. */
  midTop: number
  stripScale: number
}

export interface Layout {
  portrait: boolean
  cell: number
  /** Assembled tray image rect. */
  tray: { x: number; y: number; w: number; h: number }
  /** Top-left of the cell floor (inside the rim). */
  floor: { x: number; y: number }
  /** Hippo's artboard rect, the waterline y, and her head top. */
  hippo: { x: number; y: number; w: number; h: number; waterline: number; headTop: number; cx: number }
  /** Where the water starts on screen. */
  waterTop: number
}

const BACK = 92 // the back button (72 px at 12 px) plus a little air

function trayPx(cells: number, cell: number, rimA: number, rimB: number) {
  const k = cell / TRAY_ART.cell
  return (TRAY_ART.pad * 2 + rimA + rimB + cells * TRAY_ART.cell) * k
}

export function layoutFor(width: number, height: number, board: { w: number; h: number }, scene: SceneSpots, safe: Insets): Layout {
  const portrait = height >= width
  const { rim, pad, cell: artCell } = TRAY_ART
  const rimX = (pad * 2 + rim.w + rim.e) / artCell
  const rimY = (pad * 2 + rim.n + rim.s) / artCell
  const waterTop = scene.midTop + MID_WATER * scene.stripScale
  let hw: number
  let wl: number
  let cx: number
  if (portrait) {
    hw = Math.max(200, Math.min(360, width * 0.7, height * 0.34))
    wl = Math.min(height - safe.b - 34, waterTop + 0.62 * (height - waterTop))
    cx = width / 2
  } else {
    hw = Math.max(220, Math.min(380, width * 0.4, height * 0.85))
    wl = Math.min(height - safe.b - 30, waterTop + 0.6 * (height - waterTop))
    cx = width - safe.r - width * 0.22
  }
  const hh = (hw * HIPPO_ART.h) / HIPPO_ART.w
  const artTop = wl - (HIPPO_ART.waterline / HIPPO_ART.h) * hh
  const headTop = artTop + (HIPPO_ART.box[1] / HIPPO_ART.h) * hh
  // The artboard centre sits a touch right of her body, so shift left a little (as the mockup).
  const hx = cx - 0.48 * hw
  const hippo = { x: hx, y: artTop, w: hw, h: hh, waterline: wl, headTop, cx }

  let cell: number
  let x: number
  let y: number
  if (portrait) {
    const top = safe.t + BACK
    // Bottom edge on the grass bank, with a clear gap above Hippo's head.
    const bottom = Math.min(headTop - 18, scene.midTop + 0.5 * (waterTop - scene.midTop))
    cell = Math.floor(Math.min(84, (width - safe.l - safe.r - 20) / (board.w + rimX), (bottom - top) / (board.h + rimY)))
    const tw = trayPx(board.w, cell, rim.w, rim.e)
    const th = trayPx(board.h, cell, rim.n, rim.s)
    x = (width - tw) / 2
    y = bottom - th
  } else {
    const hippoLeft = cx - 0.36 * hw
    const avail = height - safe.t - safe.b - 20
    // A full-height tray reaches the back button's row, so it starts right of it.
    const room = hippoLeft - safe.l - BACK - 12
    cell = Math.floor(Math.min(84, avail / (board.h + rimY), room / (board.w + rimX)))
    const tw = trayPx(board.w, cell, rim.w, rim.e)
    const th = trayPx(board.h, cell, rim.n, rim.s)
    y = safe.t + 10 + (avail - th) / 2
    // Left-centre, but clear of the back button when the tray reaches the top.
    const minX = y < safe.t + BACK ? safe.l + BACK : safe.l + 12
    x = Math.max(minX, Math.min(width * 0.36 - tw / 2, hippoLeft - 12 - tw))
  }
  const k = cell / artCell
  const tw = trayPx(board.w, cell, rim.w, rim.e)
  const th = trayPx(board.h, cell, rim.n, rim.s)
  return {
    portrait,
    cell,
    tray: { x, y, w: tw, h: th },
    floor: { x: x + (pad + rim.w) * k, y: y + (pad + rim.n) * k },
    hippo,
    waterTop,
  }
}

/** Landing spots in front of Hippo, half under water (k-th toy of n). */
export function pondSpot(layout: Layout, k: number, n: number): { x: number; y: number } {
  const { hippo } = layout
  const span = Math.min(hippo.w * 0.78, 64 * n)
  const step = n > 1 ? span / (n - 1) : 0
  return { x: hippo.cx + (k - (n - 1) / 2) * step, y: hippo.waterline + 16 + (k % 2) * 10 }
}
