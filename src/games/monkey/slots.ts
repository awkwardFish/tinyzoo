/**
 * One shared balloon-slot meter. Slots stay at least 40px, on two rows when a single row would shrink them.
 * `keepClear` is the balloon in the monkey's hand: when it reaches up into the row's band, the row starts right of it.
 */
export function slotLayout(goal: number, width: number, height: number, finale: boolean, keepClear?: { right: number; top: number }) {
  const count = Math.max(1, goal)
  const margin = 8
  const top = 12 + 72 + 16
  const cap = width > height ? 58 : 54
  const targetW = finale ? Math.max(88, Math.min(104, Math.round(Math.max(width * 0.09, 88)))) : 0
  const targetGap = finale ? 8 : 0
  const trunkReserve = finale ? 108 : 0
  let avail = Math.max(120, width - margin * 2 - targetW - targetGap - trunkReserve)
  // Worst case (two rows of the biggest slot) for the vertical test, so the row never moves back and forth.
  const band = top + 2 * Math.round((width > height ? 58 : 54) * 1.22) + 6
  const clearLeft = !finale && keepClear && keepClear.top < band ? Math.ceil(keepClear.right + 10) : 0
  if (clearLeft) avail = Math.max(120, width - margin - clearLeft)
  const fit = (per: number, gap: number) => Math.floor((avail - gap * (per - 1)) / per)
  let rows = 1
  let gap = 6
  let per = count
  let slot = fit(per, gap)
  if (slot < 40) {
    rows = 2
    per = Math.ceil(count / 2)
    gap = 6
    slot = fit(per, gap)
  }
  if (slot < 40) {
    gap = 4
    slot = fit(per, gap)
  }
  slot = Math.max(40, Math.min(cap, slot))
  const rowW = per * slot + gap * (per - 1)
  const groupW = rowW + targetW + targetGap
  const groupLeft = finale
    ? Math.max(margin, width - targetW - 10)
    : clearLeft
      ? Math.max(clearLeft, Math.round(clearLeft + (width - margin - clearLeft - groupW) / 2))
      : Math.max(margin, Math.round((width - groupW) / 2))
  return {
    rows,
    gap,
    slot,
    per,
    targetW,
    targetGap,
    top,
    rowLeft: groupLeft + targetW + targetGap,
    groupLeft,
  }
}

/** Fan of string angles, degrees from straight up. Stays inside ±20 so a 4° sway is still inside ±25. */
export function bunchAngles(count: number): number[] {
  const n = Math.max(1, count)
  if (n === 1) return [0]
  const limit = n <= 2 ? 12 : n <= 4 ? 16 : 20
  return Array.from({ length: n }, (_, index) => ((index / (n - 1)) * 2 - 1) * limit)
}
