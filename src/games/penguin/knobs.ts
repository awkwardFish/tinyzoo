/**
 * PENGUIN SKI — PLAYTEST KNOBS. Every tuning number for the ski game lives here and nowhere else.
 *
 * None of these values are decided (games/penguin-ski/GENERATOR_SPEC.md §15). They are temporary
 * starting values picked so that, on level 1, a clean line clears, a messy line that hits several bumps
 * still clears, and a deliberately slow ramp approach splashes. Erez changes them after he skis.
 * (Playtest 1 retune, 2026-12-04: faster steep slope, felt bump hits, floatier hops, busier L1.
 *  Playtest 2: gradual acceleration, S3 uphill, S4 downhill with the C1 wall, speed trails and wisps.)
 *
 * Units: distances in pt (CSS px at the base phone scale), times in seconds, speeds in pt/s, heights
 * measured up. The logic tests (logic.test.ts) run the real course with these values, so a change that
 * breaks "the clean line clears", "steeper is about 2.5x gentle" or "a hop hangs about a second" fails
 * `npm test`.
 */
export const KNOBS = Object.freeze({
  // ── Course: level 1 slope pieces (the chained ground) ────────────────────────────────────────────
  /** S1 (gentle) length. Sized so its three bumps come about every 2 s, with no long empty stretch. */
  s1Length: 1010,
  /** S2 (steeper) length. Long enough that, on a clean line, he reaches the steeper cruise before S3. */
  s2Length: 2300,
  /** S3 (uphill) length, right after S2. He loses speed slowly on it but never stops. */
  s3Length: 650,
  /** S4 (downhill, steeper) length: C1 wall on it, then a long enough run that even a slow restart after
   * the wall reaches the ramp fast enough to clear G1. R1 and G1 sit at its end. */
  s4Length: 1300,
  /** How steep each slope kind is: height lost per pt travelled (0.1 ≈ 6°). Uphill is negative.
   * Steeper / gentle = 6.25, so the steeper cruise speed is 2.5x the gentle one (cruise ∝ √grade). */
  grade: { gentle: 0.04, steeper: 0.25, flat: 0, uphill: -0.06 },
  /** Distance over which the steepness eases from one slope piece into the next. */
  slopeBlend: 160,
  /** Far ice after the gap (the finish run-out). */
  farIceLength: 1400,

  // ── Course: placed objects (positions in pt from the start of the slope piece they sit on) ───────
  /** O1–O3 bumps on S1 (gentle, ≈150 pt/s: 300 pt ≈ 2 s apart). */
  o1At: 260,
  o2At: 560,
  o3At: 860,
  /** O4–O6 bumps on S2, while he speeds up toward the steeper cruise (about 2 s apart). */
  o4At: 250,
  o5At: 850,
  o6At: 1550,
  /** C1 wall: where on S4 (its front face, pt from the start of S4), how tall and how thick. Taller than a
   * bump and lower than a hop, so the ordinary hop is how you get past it. */
  c1At: 480,
  wallHeight: 46,
  wallWidth: 34,
  /** After stopping against a wall, the hop that gets him over it continues at this (slow) speed, held
   * this long (from the tap) before the downhill speeds him up again, gradually. */
  wallRestartSpeed: 130,
  wallSlowTime: 1.3,
  /** Where he stops in front of a wall (feet this far before its face, so his ski tips touch it). */
  wallStandOff: 22,
  /** Snow bump size. */
  bumpWidth: 64,
  bumpHeight: 22,
  /** Forgiveness: this much of each side of the bump never counts as a hit (the skis brush past). */
  bumpHitInset: 14,
  /** Ramp (R1): how long the kicker is, and how high its lip stands over the slope. */
  rampLength: 110,
  rampHeight: 34,
  /** Water gap (G1) length. Short: L1 must almost always clear. */
  gapLength: 200,
  /** Water surface, below the cliff tops. */
  waterDrop: 60,

  // ── Speed ────────────────────────────────────────────────────────────────────────────────────────
  /** He is already sliding at this speed when the level starts ("fairly slow"). */
  startSpeed: 130,
  /** How hard a downhill pulls him (speed gained per second per unit of grade). Low, so speeding up is
   * gradual: about 3.5 s from the gentle cruise to near the steeper cruise. */
  slopePull: 450,
  /** Ice drag (∝ speed²), scaled with slopePull so the cruises stay put. Cruise on a slope =
   * √(slopePull × grade / iceDrag): gentle = 150 pt/s, steeper = 375 pt/s. */
  iceDrag: 0.0008,
  /** Never slower than this while skiing on the course: he never slides back and never gets stuck. */
  minSpeed: 60,
  /** Speed kept after hitting a bump (0.55 = loses 45 %). A hit is a wobble, never a fail. */
  bumpSpeedKeep: 0.55,
  /** After a bump hit he stays at that lower speed this long (from the hit, pop included) before the hill
   * speeds him up again (and that, with the gradual pull, takes a few seconds more). */
  bumpSlowTime: 1.0,
  /** The pop when he skis into a bump (height). */
  bumpPopHeight: 30,
  /** How long the wobble after a bump hit lasts, and how far he rocks (radians). */
  wobbleTime: 0.7,
  wobbleAngle: 0.3,

  // ── Jumping ──────────────────────────────────────────────────────────────────────────────────────
  /** Gravity in the air. Low, so jumps hang: a hop on level ground lasts √(8 × hopHeight / gravity) = 1 s. */
  gravity: 720,
  /** One tap = a hop of this height, the same every time (speed changes how far, not how high). */
  hopHeight: 90,
  /** Ramp launch: upward speed per unit of ground speed at the lip (only the ramp turns speed into a big jump). */
  rampLiftPerSpeed: 1.3,
  /** Ramp launch: forward speed kept at the lip. */
  rampCarry: 1,
  /** Lip tap: a tap this close to the lip (just before it, or just after leaving it) adds extra air. */
  lipWindow: 0.16,
  /** Lip tap: the extra upward speed. L1 never needs it. */
  lipBonusLift: 150,
  /** A second tap counts as a trick only once he has been in the air at least this long. */
  trickDelay: 0.22,
  /** How long a trick (flip) takes to play. Visual only; it never changes the landing. */
  trickTime: 0.6,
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
  /** How deep the ice slab under the run is drawn (sky and far hills show below it). */
  iceSlabDepth: 110,
  /** Snow spray: how much and how big it gets with speed (natural spray only, never a speed meter). */
  sprayRate: 0.16,
  /** Ski trail behind him on the snow: how long it lasts (so its length grows with speed) and its
   * thickness at the steeper cruise. */
  trailTime: 0.4,
  trailWidth: 7,
  /** Wind wisps behind him: none below this speed, more and longer above it. */
  wispFrom: 230,
  /** Lean into the run when fast (radians at the steeper cruise speed). */
  speedLean: 0.12,
  /** Penguin height on screen at the base scale (skis to the top of his head). Small, Fun Run style. */
  penguinHeight: 58,
  /** Where he sits across the screen (0 = left edge). */
  anchorX: 0.22,
  /** Where his ground sits down the screen, portrait and landscape. */
  anchorYPortrait: 0.42,
  anchorYLandscape: 0.36,
  /** Camera look-ahead: it frames the ground this far ahead, so the slope ahead stays in view. */
  lookAhead: 320,
  /** How quickly the camera follows height changes (per second). */
  cameraEase: 5,
  /** The world scale is the short screen side over this, clamped (so portrait and landscape match). */
  baseShortSide: 390,
  minScale: 0.85,
  maxScale: 1.6,
})

/** The knob set the logic reads (tests pass a changed copy). */
export type Knobs = typeof KNOBS
