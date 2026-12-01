/**
 * Stage geometry for the monkey game on the layered clearing (art/v1/scenes/monkey). No DOM here.
 */

/**
 * Top edge of the log in mid.png (2560x576 art px), sampled every 64 px from x = 0.
 * Measured on the wood (moss patches on top of the log skipped), so he sits on bark, not on a box.
 */
export const LOG_TOP = [
  273, 306, 324, 323, 339, 353, 369, 385, 399, 409, 417, 425, 449, 448, 441, 445, 447, 448, 449, 449, 449, 452, 454, 454, 453, 452, 450,
  447, 443, 438, 432, 425, 410, 390, 385, 361, 316, 297, 281, 270,
]
export const LOG_STEP = 64

/** Log top (mid art px) at a mid art x, linearly interpolated. */
export function logTopArt(artX: number): number {
  const f = Math.min(LOG_TOP.length - 1, Math.max(0, artX / LOG_STEP))
  const i = Math.floor(f)
  const a = LOG_TOP[i] ?? LOG_TOP[0]!
  const b = LOG_TOP[Math.min(LOG_TOP.length - 1, i + 1)] ?? a
  return a + (b - a) * (f - i)
}

/**
 * Hang sprite (proto-float.webp, 615x947) placed against the Rive body box so the heads match at the cut.
 * Rive head (with ears) is ~95% of the box width; the sprite's head is ~65% of its width.
 * Head centre: box (0.48, 0.33), sprite (0.34, 0.41). Fist in the sprite: (0.69, 0.06).
 */
export const HANG = {
  aspect: 947 / 615,
  widthPerBox: 0.95 / 0.65,
  headBox: [0.48, 0.33] as const,
  headSprite: [0.34, 0.41] as const,
  fist: [0.69, 0.065] as const,
}

export function hangRect(boxW: number, boxH: number) {
  const w = boxW * HANG.widthPerBox
  const h = w * HANG.aspect
  const left = boxW * HANG.headBox[0] - w * HANG.headSprite[0]
  const top = boxH * HANG.headBox[1] - h * HANG.headSprite[1]
  return { left, top, w, h, fistX: left + w * HANG.fist[0], fistY: top + h * HANG.fist[1] }
}

/**
 * How far the held balloon reaches past the body box, in box widths (right edge) and box heights (top),
 * from the rig geometry in art.ts / rive.ts: fist (850.6, 835.2), reach 640 at 40°, body 500 wide.
 */
export function heldReach(): { right: number; top: number } {
  const box = { x: 217, y: 305, w: 876, h: 985 }
  const fist = { x: 850.6, y: 835.2 }
  const rad = (40 * Math.PI) / 180
  const knotX = fist.x + Math.sin(rad) * 640
  const knotY = fist.y - Math.cos(rad) * 640
  const bodyTop = knotY - 500 * (130 / 88)
  return { right: (knotX + 250 - box.x) / box.w, top: (bodyTop - box.y) / box.h }
}

/** proto-branch.webp is 1178x268. The cut end is on the left in the file; the wood is rows ~67–138. */
export const BRANCH = { w: 1178, h: 268, woodTop: 0.27, woodBottom: 0.52, cutEnd: 0.05 }
/** proto-trunk.webp is 340x1550; the wood spans x 62–241. */
export const TRUNK = { w: 340, h: 1550, woodLeft: 62 / 340, woodRight: 241 / 340 }

export interface TreeGeometry {
  /** Branch image box in screen px (before the end pan). Drawn mirrored: tip on the left. */
  branch: { left: number; top: number; width: number; height: number }
  tipX: number
  /** Trunk box (image) in screen px; its wood strip is woodLeft..woodRight. */
  trunk: { left: number; top: number; width: number; height: number }
  /** Where his body box centre sits on the branch, and the wood top there. */
  seatX: number
  seatTop: number
}

/**
 * The finale tree: one trunk with one branch growing out of it to the left, standing in front of the
 * scene, running off the top and bottom edges. It does not move while he climbs: the branch waits near
 * the top with its wood top at `landY`. Sizes follow the monkey (box width). The tip ends just right of
 * the hanging monkey, so he rises beside it and never through it.
 */
export function branchGeometry(opts: {
  width: number
  height: number
  /** Body box width of the monkey (sets the branch and trunk thickness). */
  boxW: number
  /** Right edge of the hanging figure (px). */
  hangRight: number
  landY: number
}): TreeGeometry {
  const { width, height, boxW } = opts
  const tipX = opts.hangRight + Math.max(10, boxW * 0.1)
  const branchH = Math.round(boxW * 0.42 * 10) / 10
  const branchW = branchH * (BRANCH.w / BRANCH.h)
  const trunkWoodW = Math.max(24, boxW * 0.42)
  const trunkWidth = trunkWoodW / (TRUNK.woodRight - TRUNK.woodLeft)
  // The cut end tucks under the trunk's wood.
  const rootX = tipX + branchW * (1 - BRANCH.cutEnd)
  const trunkWoodLeft = rootX - trunkWoodW * 0.45
  const trunkLeft = trunkWoodLeft - TRUNK.woodLeft * trunkWidth
  const seatX = tipX + branchW * 0.42
  const seatTop = opts.landY
  const branchTop = seatTop - branchH * BRANCH.woodTop
  const trunkTop = -Math.max(40, height * 0.1)
  const trunkFoot = height + 40
  void width
  return {
    branch: { left: tipX, top: branchTop, width: branchW, height: branchH },
    tipX,
    trunk: { left: trunkLeft, top: trunkTop, width: trunkWidth, height: trunkFoot - trunkTop },
    seatX,
    seatTop,
  }
}

/** The bunch he flies with, in body box widths: string length, balloon size, and sideways reach from the fist. */
export const BUNCH = { len: 0.42, w: 0.42, h: 0.51, reach: 0.4 }

/**
 * The hanging figure, bunch top to feet, relative to the body box top-left (px): what has to fit
 * between the top of the screen and the branch.
 */
export function figureSpan(boxW: number, boxH: number) {
  const hang = hangRect(boxW, boxH)
  const top = hang.fistY - (BUNCH.len + BUNCH.h) * boxW
  const bottom = hang.top + hang.h
  return { top, bottom, height: bottom - top, left: hang.fistX - BUNCH.reach * boxW, right: hang.fistX + BUNCH.reach * boxW }
}

/** Share of the screen height the hanging figure takes on the finale, the same in both orientations. */
export const FINALE_FIGURE = 0.4

/** Rig width on the finale: the figure is FINALE_FIGURE of the height, never bigger than on other levels. */
export function finaleRigW(height: number, normalW: number, aspect: number): number {
  const perBoxW = figureSpan(1, aspect).height
  return Math.round(Math.min(normalW, (FINALE_FIGURE * height) / perBoxW))
}

/**
 * Climb steps until art/v1/rive/monkey/rise-heights.json lands: five, evenly spaced, as a share of the
 * climb (0 = feet just above the log, 1 = feet at the branch top). One step per added balloon.
 */
export const RISE_STEPS_DEFAULT = [0, 0.25, 0.5, 0.75, 1]

/**
 * Reads rise-heights.json: a list of numbers, or { heights | steps: [...] }, one per added balloon, low to
 * high. Shares of the climb (0..1) are used as they are; any other units are scaled so the lowest is 0
 * and the highest is 1. Returns null for anything unreadable.
 */
export function parseRiseHeights(raw: unknown): number[] | null {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? ((raw as Record<string, unknown>).heights ?? (raw as Record<string, unknown>).steps)
      : null
  if (!Array.isArray(list) || list.length < 1) return null
  const nums = list.map((value) => (typeof value === 'object' && value ? (value as Record<string, unknown>).y ?? (value as Record<string, unknown>).height : value))
  if (!nums.every((value): value is number => typeof value === 'number' && Number.isFinite(value))) return null
  const sorted = [...nums].sort((a, b) => a - b)
  if (sorted.every((value) => value >= 0 && value <= 1)) return sorted
  const lo = sorted[0]!
  const hi = sorted[sorted.length - 1]!
  if (hi - lo <= 0) return null
  return sorted.map((value) => (value - lo) / (hi - lo))
}

/**
 * Finale framing, the same rule in both orientations: he starts on the log, low on screen, and each
 * added balloon lifts him one step toward a branch near the top. The last step puts his bunch at
 * `topClear` and his feet just over the branch.
 * Returns the body box top for each step (one per balloon), where the branch wood is, and the end drift.
 */
export function finaleFrame(opts: { height: number; boxW: number; boxH: number; topClear: number; logFeet: number; steps: number[] }) {
  const span = figureSpan(opts.boxW, opts.boxH)
  const startTop = opts.logFeet - Math.max(6, opts.boxW * 0.08) - span.bottom
  const endTop = Math.min(startTop, opts.topClear - span.top)
  const stepTops = opts.steps.map((share) => startTop + (endTop - startTop) * share)
  const landY = endTop + span.bottom + 8
  return { stepTops, landY, drift: opts.boxW * 0.6 }
}

/** Body box top at rise r (0 = seated at `seatTop`, k = after the k-th balloon). */
export function riseTop(r: number, seatTop: number, stepTops: number[]): number {
  if (stepTops.length === 0) return seatTop
  const clamped = Math.min(Math.max(r, 0), stepTops.length)
  if (clamped <= 1) return seatTop + (stepTops[0]! - seatTop) * clamped
  const i = Math.min(stepTops.length - 1, Math.floor(clamped))
  const a = stepTops[i - 1]!
  const b = stepTops[i] ?? a
  return a + (b - a) * (clamped - i)
}
