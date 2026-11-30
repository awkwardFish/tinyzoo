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
  /** Branch image box in world px (screen px before scroll/pan). Drawn mirrored: tip on the left. */
  branch: { left: number; top: number; width: number; height: number }
  tipX: number
  /** Trunk box (image) in world px; its wood strip is woodLeft..woodRight. */
  trunk: { left: number; top: number; width: number; height: number }
  /** Where his body box centre sits on the branch, and the wood top there (world px). */
  seatX: number
  seatTop: number
}

/**
 * The finale tree: one trunk with one branch growing out of it to the left, on the right of the screen.
 * The branch tip ends just right of the hanging monkey so the branch can come down beside him, never through him.
 * `landY` is the screen y his seat must reach after the world has scrolled `scrollTotal`.
 */
export function branchGeometry(opts: {
  width: number
  height: number
  /** Right edge of the hanging figure (px) and the box centre x while he hangs. */
  hangRight: number
  boxCentre: number
  landY: number
  scrollTotal: number
  /** Bottom of the trunk in world px (hidden behind the mid layer). */
  trunkFoot: number
}): TreeGeometry {
  const { width, height } = opts
  const tipX = opts.hangRight + Math.max(10, width * 0.025)
  const trunkWoodW = Math.max(34, Math.min(60, width * 0.11, height * 0.12))
  const trunkWidth = trunkWoodW / (TRUNK.woodRight - TRUNK.woodLeft)
  // Branch thickness: as thick as fits between the tip and a trunk at the screen edge, within limits.
  const maxH = Math.min(height * 0.11, width * 0.14)
  const minH = Math.min(height * 0.075, 44)
  const room = width - trunkWoodW * 0.55 - tipX
  let branchH = Math.max(minH, Math.min(maxH, (room / (1 - BRANCH.cutEnd)) * (BRANCH.h / BRANCH.w)))
  const branchW = branchH * (BRANCH.w / BRANCH.h)
  // The cut end tucks under the trunk's wood.
  const rootX = tipX + branchW * (1 - BRANCH.cutEnd)
  const trunkWoodLeft = rootX - trunkWoodW * 0.45
  const trunkLeft = trunkWoodLeft - TRUNK.woodLeft * trunkWidth
  const seatX = tipX + branchW * 0.42
  const seatTop = opts.landY - opts.scrollTotal
  const branchTop = seatTop - branchH * BRANCH.woodTop
  const trunkTop = branchTop - height * 1.2
  branchH = Math.round(branchH * 10) / 10
  return {
    branch: { left: tipX, top: branchTop, width: branchW, height: branchH },
    tipX,
    trunk: { left: trunkLeft, top: trunkTop, width: trunkWidth, height: Math.max(10, opts.trunkFoot - trunkTop) },
    seatX,
    seatTop,
  }
}
