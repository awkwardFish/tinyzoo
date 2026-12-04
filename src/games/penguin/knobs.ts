/**
 * Penguin ski values. Every tuning number for the ski game lives here and nowhere else; the same values
 * are listed in games/penguin-ski/GENERATOR_SPEC.md §15.
 *
 * Units: distances in pt (CSS px at the base phone scale), times in seconds, speeds in pt/s, heights
 * measured up. The logic tests (logic.test.ts) ride the real Level 1 course with these values.
 */
export const KNOBS = Object.freeze({
  // ── Course: Level 1 slope pieces (the chained ground) ────────────────────────────────────────────
  /** S1, gentle: three bumps about 2 s apart. */
  s1Length: 1010,
  /** S2, steeper: three bumps while he speeds up, then the long bump O7; a fast hop over O7 lands on S2. */
  s2Length: 2800,
  /** S3, uphill right after S2: he slows gradually and never stops. */
  s3Length: 650,
  /** S4, steeper: the C1 wall, then the run-in to the ramp. R1 and G1 sit at its end. */
  s4Length: 1300,
  /** Steepness of each slope kind: height lost per pt travelled. Uphill is negative.
   * Steeper / gentle = 6.25, so the steeper cruise is 2.5× the gentle one (cruise ∝ √grade). */
  grade: { gentle: 0.04, steeper: 0.25, flat: 0, uphill: -0.06 },
  /** Distance over which the steepness eases from one slope piece into the next. */
  slopeBlend: 160,
  /** Flat far ice after the sea. */
  farIceLength: 1400,

  // ── Course: placed objects (positions in pt from the start of the slope piece they sit on) ───────
  /** O1–O3 bumps on S1. */
  o1At: 260,
  o2At: 560,
  o3At: 860,
  /** O4–O6 bumps on S2. */
  o4At: 250,
  o5At: 850,
  o6At: 1550,
  /** O7 long bump on S2: its center, and its length. Same height as a bump. */
  o7At: 2150,
  longBumpWidth: 220,
  /** C1 wall on S4: its front face, its height above the slope and its thickness. */
  c1At: 480,
  wallHeight: 46,
  wallWidth: 34,
  /** Wall hit: he stops with his feet this far before the face (his ski tips touch it). */
  wallStandOff: 22,
  /** After a wall hit, the hop over it continues at this speed, held this long from the tap. */
  wallRestartSpeed: 130,
  wallSlowTime: 1.3,
  /** Snow bump size. A long bump uses longBumpWidth with the same height and ends. */
  bumpWidth: 64,
  bumpHeight: 22,
  /** This much at each end of a bump never counts as a hit. */
  bumpHitInset: 14,
  /** R1 ramp: kicker length, and how high its lip stands over the slope. */
  rampLength: 110,
  rampHeight: 34,
  /** Lip tap: the takeoff is the last this-many pt of the ramp, up to the instant he leaves the lip. */
  lipTapLength: 16,
  /** G1 sea: its length from the near cliff to the far cliff. */
  gapLength: 380,
  /** Water surface below the cliff tops, and how deep the sea is drawn (below the cliff tops). */
  waterDrop: 60,
  seaDepth: 170,
  /** F1 finish gate on the far ice: distance past the far cliff edge. */
  f1At: 140,

  // ── Speed ────────────────────────────────────────────────────────────────────────────────────────
  /** He is already sliding at this speed when the level starts. */
  startSpeed: 130,
  /** Downhill pull (speed gained per second per unit of grade). */
  slopePull: 450,
  /** Ice drag (∝ speed²). Cruise = √(slopePull × grade / iceDrag): gentle 150 pt/s, steeper 375 pt/s. */
  iceDrag: 0.0008,
  /** Never slower than this while skiing on the course. */
  minSpeed: 60,
  /** Bump hit: speed kept, and how long he holds that lower speed before the hill speeds him up again. */
  bumpSpeedKeep: 0.55,
  bumpSlowTime: 1.0,
  /** Bump hit wobble: how long, how far he rocks (radians) and how many rocks per second. */
  wobbleTime: 0.8,
  wobbleAngle: 0.35,
  wobbleRate: 2.5,

  // ── Jumping ──────────────────────────────────────────────────────────────────────────────────────
  /** Gravity in the air. A hop on level ground lasts √(8 × hopHeight / gravity) = 1 s. */
  gravity: 720,
  /** One tap = a hop of this height, the same every time. */
  hopHeight: 90,
  /** Ramp launch: upward speed per unit of speed at the lip. */
  rampLiftPerSpeed: 1.3,
  /** Ramp launch: forward speed kept at the lip. */
  rampCarry: 1,
  /** Lip tap: extra upward speed per unit of speed at the lip. */
  lipBonusPerSpeed: 0.35,
  /** A second tap counts as a trick once he has been in the air at least this long. */
  trickDelay: 0.22,
  /** How long a trick (flip) takes. */
  trickTime: 0.6,
  /** Landing at the far cliff: feet this far below its top still land on the far ice. */
  landingGrace: 12,

  // ── Splash and finish ────────────────────────────────────────────────────────────────────────────
  /** The splash plays this long, then Level 1 restarts. */
  splashTime: 1.25,
  /** Pause between passing the finish gate and the shell's celebration. */
  winPause: 0.35,

  // ── View and camera ──────────────────────────────────────────────────────────────────────────────
  /** Depth of the ice slab under the run. */
  iceSlabDepth: 110,
  /** Snow spray rate (grows with speed). */
  sprayRate: 0.16,
  /** Ski trail: how long each part lasts (so its length grows with speed), and its width at 375 pt/s. */
  trailTime: 0.4,
  trailWidth: 7,
  /** Wind wisps appear above this speed. */
  wispFrom: 230,
  /** Lean into the run at 375 pt/s (radians). */
  speedLean: 0.12,
  /** Penguin height on screen at the base scale (skis to the top of his head). */
  penguinHeight: 58,
  /** Where he sits across the screen (0 = left edge). */
  anchorX: 0.22,
  /** Where his ground sits down the screen, portrait and landscape. */
  anchorYPortrait: 0.42,
  anchorYLandscape: 0.36,
  /** The camera frames the ground this far ahead. */
  lookAhead: 320,
  /** How quickly the camera follows height changes (per second). */
  cameraEase: 5,
  /** World scale = the short screen side ÷ baseShortSide, clamped. */
  baseShortSide: 390,
  minScale: 0.85,
  maxScale: 1.6,
})

/** The knob set the logic reads (tests pass a changed copy). */
export type Knobs = typeof KNOBS
