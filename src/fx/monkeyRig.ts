/**
 * monkey.riv (v3) geometry in artboard px, from art/v1/rive/monkey/README.md. No runtime imports, so
 * layout code and unit tests can use it.
 */
export const MONKEY_BOX = { x: 217, y: 305, w: 876, h: 985 } as const
/** The fist that holds the balloon string: sitting with the balloon, and hanging from the bunch. */
export const HOLD_FIST = [1080, 750] as const
export const FLY_FIST = [897, 292] as const
/** While flying, the top of the bunch reaches this artboard y (above the artboard). */
export const FLY_BUNCH_TOP = -710
/** The seat line (rests on the wood when seated), as a share of the body box height from its top. */
export const SEAT_LINE = 0.93
