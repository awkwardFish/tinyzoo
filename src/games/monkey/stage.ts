/**
 * Stage geometry for the monkey game on the layered clearing (art/v1/scenes/monkey). No DOM here.
 */
import { FLY_BUNCH_TOP, FLY_FIST, HOLD_FIST, MONKEY_BOX, SEAT_LINE } from '../../fx/monkeyRig.ts'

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
 * How far the held balloon reaches past the body box, in box widths (right edge) and box heights (top),
 * from the rig geometry in art.ts / rive.ts: fist HOLD_FIST, string 640 straight up (v3 is upright),
 * body 500 wide.
 */
export function heldReach(): { right: number; top: number } {
  const box = MONKEY_BOX
  const knotY = HOLD_FIST[1] - 640
  const bodyTop = knotY - 500 * (130 / 88)
  return { right: (HOLD_FIST[0] + 250 - box.x) / box.w, top: (bodyTop - box.y) / box.h }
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
 * the hanging monkey and his bunch, so he rises beside it and never through it (it comes in from the side).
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
  // A full screen above the top edge, so it still runs off the top when the camera lifts with him.
  const trunkTop = -height - 40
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

/**
 * The finale climb, from art/v1/rive/monkey/rise-heights.json. Heights are body-box heights (985 artboard
 * px), measured from the log top to the seat line (box top + SEAT_LINE box heights).
 */
export interface RisePlan {
  /** Balloons to the branch: one balloon, one step. */
  n: number
  /** Hanging feet below the seat line. */
  hangFeet: number
  /** Feet above the log after the first balloon. */
  firstFeet: number
  /** Feet above the branch top on the last step (hover before landing). */
  hoverGap: number
  /** Branch top above the log (the art's sample height; the build may put it higher, never lower). */
  branch: number
  /** Ease per step and for the last step (which includes the drift over the branch), seconds. */
  stepS: number
  lastS: number
}

export const RISE_DEFAULT: RisePlan = { n: 5, hangFeet: 0.255, firstFeet: 0.1, hoverGap: 0.015, branch: 2.5, stepS: 0.85, lastS: 1.4 }

/** Reads rise-heights.json; any missing or odd field falls back to the README's numbers. */
export function parseRise(raw: unknown): RisePlan {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const num = (value: unknown, fallback: number, min = 0) => (typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback)
  const n = Math.round(num(src.N, RISE_DEFAULT.n, 1))
  const feet = src.feet_above_log_by_count && typeof src.feet_above_log_by_count === 'object' ? (src.feet_above_log_by_count as Record<string, unknown>) : {}
  const branch = num(src.branch_top_above_log, RISE_DEFAULT.branch, 0.5)
  const lastFeet = num(feet[String(n)], -1)
  return {
    n,
    hangFeet: num(src.feet_below_seat_when_hanging, RISE_DEFAULT.hangFeet),
    firstFeet: num(feet['1'], RISE_DEFAULT.firstFeet),
    hoverGap: lastFeet >= 0 ? Math.max(0, lastFeet - branch) : RISE_DEFAULT.hoverGap,
    branch,
    stepS: num(src.step_ease_s, RISE_DEFAULT.stepS, 0.1),
    lastS: num(src.last_step_s, RISE_DEFAULT.lastS, 0.1),
  }
}

/**
 * The hanging monkey, in body-box units from the box top-left: bunch top above the box (box heights),
 * feet below it, and the horizontal span of body plus bunch (box widths).
 */
export function flyFigure(plan: RisePlan) {
  const bunchAbove = (MONKEY_BOX.y - FLY_BUNCH_TOP) / MONKEY_BOX.h
  const feetBelow = SEAT_LINE + plan.hangFeet
  const fist = (FLY_FIST[0] - MONKEY_BOX.x) / MONKEY_BOX.w
  const bunchLeft = fist - 0.31
  const bunchRight = fist + 0.33
  return { bunchAbove, feetBelow, height: bunchAbove + feetBelow, bunchLeft, bunchRight, left: Math.min(0, bunchLeft), right: Math.max(1, bunchRight) }
}

/** Share of the screen height the hanging figure (bunch top to feet) may take, the same in both orientations. */
export const FINALE_FIGURE = 0.4

/** Rig width on the finale: never bigger than on other levels; smaller on short screens so the climb fits. */
export function finaleRigW(height: number, normalW: number, aspect: number, plan: RisePlan = RISE_DEFAULT): number {
  return Math.round(Math.min(normalW, (FINALE_FIGURE * height) / (flyFigure(plan).height * aspect)))
}

/**
 * Seat heights for balloons 1..N (box heights above the log), the branch top, and the hover height.
 * The branch goes as high as the screen allows (bunch at `topClear` while hovering over it), never lower
 * than the art's height; when it cannot fit, the camera lifts with him (cameraLift).
 * seat(n) = S1 + (SN - S1)(n - 1)/(N - 1), S1 = hangFeet + firstFeet, SN = branch + hangFeet + hoverGap.
 */
export function climbPlan(opts: { boxH: number; logTop: number; topClear: number; plan: RisePlan }) {
  const { plan } = opts
  const fig = flyFigure(plan)
  const fitHover = (opts.logTop - opts.topClear) / opts.boxH - SEAT_LINE - fig.bunchAbove
  const branch = Math.max(plan.branch, fitHover - plan.hangFeet - plan.hoverGap)
  const s1 = plan.hangFeet + plan.firstFeet
  const hover = branch + plan.hangFeet + plan.hoverGap
  const seats = Array.from({ length: plan.n }, (_, i) => (plan.n < 2 ? hover : s1 + ((hover - s1) * i) / (plan.n - 1)))
  return { branch, hover, seats }
}

/** Body box top (screen px, before the camera lift) at a seat height above the log. */
export function boxTopAt(seat: number, logTop: number, boxH: number): number {
  return logTop - (seat + SEAT_LINE) * boxH
}

/** How far the world must move down so his bunch (or his head when not flying) stays below `topClear`. */
export function cameraLift(boxTop: number, boxH: number, topClear: number, flying: boolean, plan: RisePlan = RISE_DEFAULT): number {
  const top = boxTop - (flying ? flyFigure(plan).bunchAbove : 0) * boxH
  return Math.max(0, topClear - top)
}
