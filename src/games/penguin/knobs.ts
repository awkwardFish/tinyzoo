/**
 * PENGUIN SKI — PLAYTEST KNOBS. Every tuning number for the ski game lives here and nowhere else.
 *
 * None of these values are decided (games/penguin-ski/GENERATOR_SPEC.md §15). They are temporary
 * starting values picked so that, on level 1, a clean line clears, hitting both bumps still clears, and a
 * deliberately slow ramp approach splashes. Erez changes them after he skis.
 *
 * Units: distances in pt (CSS px at the base phone scale), times in seconds, speeds in pt/s, heights
 * measured up. The logic tests (logic.test.ts) run the real course with these values, so a change that
 * breaks "the clean line clears" or "about a minute" fails `npm test`.
 */
export const KNOBS = Object.freeze({
  // ── Course: level 1 slope pieces (the chained ground) ────────────────────────────────────────────
  /** S1 (gentle) length. Lengthen S1 / S2 to stretch the run toward about 60 s; never add objects. */
  s1Length: 4900,
  /** S2 (steeper) length. */
  s2Length: 9800,
  /** How steep each slope kind is: height lost per pt travelled (0.1 ≈ 6°). Uphill is negative. */
  grade: { gentle: 0.08, steeper: 0.2, flat: 0, uphill: -0.08 },
  /** Distance over which the steepness eases from one slope piece into the next. */
  slopeBlend: 260,
  /** Far ice after the gap (the finish run-out). */
  farIceLength: 1400,

  // ── Course: placed objects (positions are a fraction along the slope piece they sit on) ─────────
  /** O1 bump: where along S1. */
  o1At: 0.5,
  /** O2 bump: where along S2. */
  o2At: 0.42,
  /** Snow bump size. */
  bumpWidth: 64,
  bumpHeight: 22,
  /** Forgiveness: this much of each side of the bump never counts as a hit (the skis brush past). */
  bumpHitInset: 14,
  /** Ramp (R1): how long the kicker is, and how high its lip stands over the slope. */
  rampLength: 110,
  rampHeight: 34,
  /** Water gap (G1) length. Short: L1 must almost always clear. */
  gapLength: 130,
  /** Water surface, below the cliff tops. */
  waterDrop: 70,

  // ── Speed ────────────────────────────────────────────────────────────────────────────────────────
  /** He is already sliding at this speed when the level starts ("fairly slow"). */
  startSpeed: 110,
  /** How hard a downhill pulls him (speed gained per second per unit of grade). */
  slopePull: 1500,
  /** Ice drag (∝ speed²). Ice keeps most speed. Cruise speed on a slope ≈ √(slopePull × grade / iceDrag):
   * gentle ≈ 200 pt/s, steeper ≈ 316 pt/s with the values above. */
  iceDrag: 0.003,
  /** Never slower than this while skiing on the course: he never slides back and never gets stuck. */
  minSpeed: 60,
  /** Speed kept after hitting a bump (0.85 = loses 15 %). A hit is a wobble, never a fail. */
  bumpSpeedKeep: 0.85,
  /** The little pop when he skis into a bump (height). */
  bumpPopHeight: 14,
  /** How long the wobble after a bump hit lasts. */
  wobbleTime: 0.45,

  // ── Jumping ──────────────────────────────────────────────────────────────────────────────────────
  /** Gravity in the air. */
  gravity: 1500,
  /** One tap = a hop of this height, the same every time (speed changes how far, not how high). */
  hopHeight: 56,
  /** Ramp launch: upward speed per unit of ground speed at the lip (only the ramp turns speed into a big jump). */
  rampLiftPerSpeed: 1.5,
  /** Ramp launch: forward speed kept at the lip. */
  rampCarry: 1,
  /** Lip tap: a tap this close to the lip (just before it, or just after leaving it) adds extra air. */
  lipWindow: 0.16,
  /** Lip tap: the extra upward speed. L1 never needs it. */
  lipBonusLift: 150,
  /** A second tap counts as a trick only once he has been in the air at least this long. */
  trickDelay: 0.22,
  /** How long a trick (flip) takes to play. Visual only; it never changes the landing. */
  trickTime: 0.5,
  /** Landing forgiveness at the far cliff: feet this far below the far ice top still land on it. */
  landingGrace: 12,

  // ── Splash and finish ────────────────────────────────────────────────────────────────────────────
  /** The comic splash plays this long, then level 1 restarts at once. */
  splashTime: 1.25,
  /** On the far ice he glides to a stop with this braking. */
  finishBrake: 320,
  /** Pause between stopping on the far ice and the shell's celebration. */
  winPause: 0.35,

  // ── View and camera ──────────────────────────────────────────────────────────────────────────────
  /** Penguin height on screen at the base scale (skis to the top of his head). Small, Fun Run style. */
  penguinHeight: 58,
  /** Where he sits across the screen (0 = left edge). */
  anchorX: 0.22,
  /** Where his ground sits down the screen, portrait and landscape. */
  anchorYPortrait: 0.42,
  anchorYLandscape: 0.36,
  /** Camera look-ahead: it frames the ground this far ahead, so the slope ahead stays in view. */
  lookAhead: 280,
  /** How quickly the camera follows height changes (per second). */
  cameraEase: 5,
  /** The world scale is the short screen side over this, clamped (so portrait and landscape match). */
  baseShortSide: 390,
  minScale: 0.85,
  maxScale: 1.6,
})

/** The knob set the logic reads (tests pass a changed copy). */
export type Knobs = typeof KNOBS
