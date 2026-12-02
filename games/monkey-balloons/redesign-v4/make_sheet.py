"""Design sheet for monkey balloons v4 Phase 1 (APPROVED-BY-EREZ t151u). Renders design-sheet.png and design-sheet.pdf from stills/ (mock.js, 3x)."""
from PIL import Image, ImageDraw, ImageFont
NUN = '/usr/share/fonts/truetype/sand-box/google/Nunito/Nunito-VariableFont_wght.ttf'
BAL = '/usr/share/fonts/truetype/sand-box/google/Baloo 2/Baloo2-VariableFont_wght.ttf'
def F(size, w='Regular', path=NUN):
    f = ImageFont.truetype(path, size)
    try: f.set_variation_by_name(w)
    except Exception: pass
    return f
INK = (74, 47, 31); SOFT = (120, 96, 80); BG = (255, 250, 242); CARD = (255, 255, 255); ACC = (47, 107, 74); NEW = (230, 120, 40)
LEVELS = [
 ('L1', 'Pop the colour', False, 'beach (today)', "tap to pop (today's v3 L1)",
  'Balloons rise in two lanes; he holds a red one. A row of 6 slots waits under the buttons.', 'Tap the red balloons. Each pop fills one slot; other colours are just there to pass by.',
  '"Pop the red balloons!" / "Try the red ones!"', "Today's pop, confetti and slot fill; 6 slots, then the break card.", "Wrong colour: a gentle wobble and a 0.7 s pause, \"Try the red ones!\". The first 2 matches glow; a hint ring after 4 s.",
  'The familiar, instant tap-and-pop; a gentle start that names one colour.', "Today's v3 balloons (hit ≥ 80 pt)"),
 ('L2', 'Pop the shape', False, 'jungle (today, older painting)', "tap to pop (today's v3 L4)",
  'All balloons are blue; stars rise among hearts and moons. He holds a star. 8 slots.', 'Tap the stars. Colour no longer helps, so the child has to look at the shape.',
  '"Pop the stars!" / "Hmm, find this one!"', "Today's pop and slot fill; 8 slots, then the break card.", 'Wrong shape: the same wobble and pause, "Hmm, find this one!" with the held star.',
  'Same verb, new feature: from colour to shape. It sets up L3 (colour + shape).', "Today's v3 balloons (hit ≥ 80 pt)"),
 ('L3', 'Find the twins', True, 'snow', 'match & connect (drag a rope)',
  'Six balloons hover still in two columns.', 'Drag a rope from a balloon to its twin (same colour and shape). The pair ties together and floats up.',
  '"Find the twins!" / "Find the same one!"', 'A golden knot, the twins hug and float up with confetti.', 'The rope wiggles back, both balloons shake "no" gently.',
  'Uses the colour + shape seeing from L1-L2, now together, still and self-paced; the first drag.', 'Balloons 72 pt; rope ends snap within 48 pt'),
 ('L4', "Where's the banana?", True, 'candy', 'watch & track',
  'The banana sits inside a see-through balloon; then all the balloons turn red.', 'Watch the balloons swap places, then tap the one with the banana (2 balloons, then 3).',
  '"Watch the banana!" / "Where\'s the banana?"', 'Pop! The banana flies to the monkey, who munches.', 'The tapped balloon turns see-through, empty, "Not here!", and goes red again.',
  'Following a moving object with the eyes (cup-and-ball surprise).', 'Balloons 80 pt (hit 96 pt)'),
 ('L5', 'What comes next?', True, 'night', 'pattern',
  'A garland across the top: red-blue-red-blue and a glowing gap.', 'Two balloons wait by the monkey; tap the one that comes next. It flies into the gap; the garland slides on.',
  '"What comes next?"', 'A xylophone note per fill; at the end the garland plays a run and twinkles.', 'It starts toward the gap and bounces back; the gap pulses.',
  'Spotting and continuing a pattern: the most abstract rule, so it comes late.', 'Choices 74 pt (hit 96 pt)'),
 ('L6', 'Fly up!', True, 'rising sky (jungle -> blue -> sunset)', 'steer left / right',
  'He rises steadily with his bunch; branches stick out from left and right; bananas on the safe side.', 'Slide a finger anywhere: he follows it left or right, around the branches and through the bananas.',
  '"Fly up! Miss the branches!"', 'Bananas sparkle as he passes; at the top he lands on a pink cloud with a banana pile.', 'A bump: a cute boing, he is nudged sideways and keeps rising. Never a loss.',
  'Flying! Steering and anticipation; gaps narrow and speed rises slowly.', 'Drag anywhere (relative)'),
 ('L7', 'The big climb (finale)', False, 'finale tree (today)', "catch to climb (today's v3 L12)",
  'Bananas up in the tree by the high branch.', 'Tap red balloons in the right-hand lane: each one joins his bunch = one equal step up the trunk (8).',
  '"Fly up to the bananas!"', "Today's pass-and-settle landing; the bananas drop into his hands.", 'Wrong balloon wobbles; no step is ever lost.',
  'A calm, step-by-step victory lap that brings back the pop from L1-L2.', 'Balloons 56 pt (hit 80 pt)'),
]
PHASE2 = [
 ('Copy the tune', 'the monkey bonks 1-3 singing balloons; the child repeats (listen & repeat)', 'after L5'),
 ('Pattern with shapes / ABB', 'L5 harder patterns', 'after L5'),
 ('Replay knobs', "today's v3 L2-3 (blue, pink decoys) and L5-6 (heart, moon) on L1/L2; \"Now blue!\" swap", 'no new level'),
 ('Shoo the birds', 'held: Erez doubts a 3-year-old gets it; only back with a clearer idea', 'not slotted'),
]
def wrap(d, text, font, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=font) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines
COLS, CW, PAD, GAP = 4, 430, 60, 34
SW = CW - 40; SH = int(SW * 844 / 390)
W = PAD * 2 + COLS * CW + (COLS - 1) * GAP
img = Image.new('RGB', (W, 4200), BG); d = ImageDraw.Draw(img)
d.text((PAD, 44), 'tinyZoo · Monkey balloons v4 — Phase 1, round 3 (7 levels)', font=F(54, 'ExtraBold', BAL), fill=INK)
d.text((PAD, 116), 'APPROVED-BY-EREZ (t151u) 2026-12-02 · Phase 2 still proposed · 2 pop levels from today + 5 new verbs · mock frames use prototype art; production art: art/v1/games/monkey/v4',
       font=F(22, 'SemiBold'), fill=SOFT)
d.text((PAD, 150), 'Rules: pop only in L1-L2 (today\'s game, unchanged) · a new verb for L3-L6 · new scenery per level · no reading · no fail · the monkey shows each new verb once · targets ≥ 44 pt',
       font=F(22, 'SemiBold'), fill=ACC)
y0 = 210; rowH = 0
fl, fb, ft = F(19, 'Bold'), F(19), F(30, 'ExtraBold', BAL)
for i, L in enumerate(LEVELS):
    c, r = i % COLS, i // COLS
    x = PAD + c * (CW + GAP)
    if c == 0 and r > 0: y0 += rowH + GAP; rowH = 0
    y = y0
    # measure card
    lines = []
    for key, val in zip(['Verb', 'Goal', 'Do', 'Cue', 'Success', 'Oops', 'Why fun', 'Targets'], L[4:]):
        lines.append((key, wrap(d, val, fb, CW - 40 - 92)))
    h = 20 + 72 + SH + 18 + sum(max(1, len(v)) * 25 + 8 for _, v in lines) + 16
    d.rounded_rectangle((x, y, x + CW, y + h), 22, fill=CARD, outline=(226, 214, 196), width=2)
    d.text((x + 20, y + 16), f'{L[0]}  {L[1]}', font=ft, fill=INK)
    if L[2]: tw = d.textlength(f'{L[0]}  {L[1]}', font=ft); d.rounded_rectangle((x + 30 + tw, y + 24, x + 30 + tw + 70, y + 52), 14, fill=NEW); d.text((x + 42 + tw, y + 25), 'NEW', font=F(18, 'ExtraBold'), fill='white')
    d.text((x + 20, y + 54), 'Scene: ' + L[3], font=F(17, 'SemiBold'), fill=SOFT)
    st = Image.open(f'stills/{L[0]}.png').convert('RGB').resize((SW, SH), Image.LANCZOS)
    img.paste(st, (x + 20, y + 86)); d.rounded_rectangle((x + 20, y + 86, x + 20 + SW, y + 86 + SH), 6, outline=(200, 190, 175), width=2)
    yy = y + 86 + SH + 18
    for key, ls in lines:
        d.text((x + 20, yy), key, font=fl, fill=ACC if key not in ('Oops',) else (170, 90, 40))
        for j, l in enumerate(ls): d.text((x + 112, yy + j * 25), l, font=fl if key == 'Verb' else fb, fill=INK)
        yy += max(1, len(ls)) * 25 + 8
    rowH = max(rowH, h)
y = y0 + rowH + 40
# ramp + phase 2 + art
d.text((PAD, y), 'Difficulty ramp (Phase 1)', font=F(32, 'ExtraBold', BAL), fill=INK); y += 52
hdr = ['Lv', 'Core verb', 'Mental challenge', 'Steps', 'Pace', '~Time']
rows = [('1', 'tap to pop', 'one colour (today v3 L1)', '6 slots', "today's lanes", '40 s'), ('2', 'tap to pop', 'one shape (today v3 L4)', '8 slots', "today's lanes", '50 s'),
        ('3', 'drag a rope', 'matching colour + shape', '3 pairs', 'self-paced', '50 s'), ('4', 'watch & tap', 'visual tracking', '2-3 rounds', 'slow swaps', '50 s'),
        ('5', 'choose', 'pattern', '4 gaps', 'self-paced', '45 s'), ('6', 'steer', 'anticipation, motor', '6-10 branches', 'steady, faster later', '60 s'),
        ('7', 'catch to climb', "victory lap (today's finale)", '8 steps', 'medium', '60 s')]
cx = [PAD, PAD + 60, PAD + 250, PAD + 600, PAD + 780, PAD + 1010]
for j, hd in enumerate(hdr): d.text((cx[j], y), hd, font=F(20, 'ExtraBold'), fill=ACC)
y += 34
for r_ in rows:
    for j, v in enumerate(r_): d.text((cx[j], y), v, font=F(20, 'SemiBold' if j == 1 else 'Regular'), fill=INK)
    y += 30
px = PAD + 1180; py = y - 34 * 1 - 30 * len(rows) - 52
d.text((px, py), 'Phase 2 — held for later', font=F(28, 'ExtraBold', BAL), fill=INK); py += 48
for n, idea, slot in PHASE2:
    ls = wrap(d, f'{n}: {idea}. Slot: {slot}.', F(20), W - PAD - px)
    for l in ls: d.text((px, py), l, font=F(20), fill=INK); py += 27
    py += 6
for l in wrap(d, "Today: v3 L1 and L4 stay as L1-L2 (same engine, art, cues); v3 L2-3, L5-11 are retired (in git); the climb stays (L12 -> L7). No Classic mode needed. Saves map once (finished v3 -> all 7 open). Stable level ids. Rejected (not Phase 2): Tie & lift, Big or small?, Whoosh! (Erez t150u).", F(20, 'SemiBold'), W - PAD - px):
    d.text((px, py), l, font=F(20, 'SemiBold'), fill=ACC); py += 27
y = max(y, py) + 30
d.text((PAD, y), 'Art (production, done: art/v1/games/monkey/v4) · Decided: finale as today, pop variants = Phase 2 replay options, 7 levels', font=F(28, 'ExtraBold', BAL), fill=INK); y += 44
art = ['L1-L2: none. They are the v3 levels as they are (beach, older jungle painting, balloons, pop, slots, cues).',
       'Steering sky: a tall layered strip, jungle canopy -> blue sky -> sunset clouds, with the side branches (the finale branch art works, mirrored) and a banana cloud.',
       'Bananas (single, bunch, peeled x3), cloud puffs, golden rope (tile, caps, knot), see-through balloon (banana / empty). The mock frames above still show the prototypes. Snow, candy and night scenes are reused from main.',
       'Monkey Rive monkey-v4.riv = v3 + clap, munch, leanLeft/leanRight (v3 inputs pixel-identical). The finale needs no new art (held finale tree).']
for a in art:
    for l in wrap(d, '• ' + a, F(20), W - 2 * PAD): d.text((PAD, y), l, font=F(20), fill=INK); y += 27
y += 30
img = img.crop((0, 0, W, y))
img.save('design-sheet.png', optimize=True)
img.save('design-sheet.pdf', resolution=150)
print(img.size)
