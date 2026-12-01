# Claude Code — build Hippo Toy Slide

Work on a new branch `hippo-toyslide`. If `rive-v1` has already been merged to `main`, branch from `main`. If that merge is not on `main` yet, branch from `rive-v1` (and please finish merging `rive-v1` to `main` first if you have not — Erez asked for that). Do not merge `hippo-toyslide` to `main` without Erez's OK.

## What to build

Build the Hippo "Toy Slide" game per `games/hippo-blockout/DESIGN.md` and SPEC §7.7, using the production clay art in `art/v1/games/hippo/` and the 12 verified levels in `games/hippo-blockout/levels.json`.

## Must-haves

- **Drag-follow with cell snapping** (the FREE slide rule in the design sheet). A toy follows the finger along one axis, snaps cell to cell, and stops at toys, rocks, or the rim. It stays where the child lets go. One straight drag = one move.
- **Doors have colour and symbol.** A toy leaves only if its whole leading face lines up with doors of its own colour. A 2-cell toy goes lengthwise through a 1-cell door; sideways it needs a door as tall as it is (level 8 teaches this).
- **Splash into the pond.** When a toy leaves: squash through the door, fly in an arc, and splash into the pond next to Hippo. Toys from north doors fall *behind* the tray and never cross the board. Hippo plays `happy`. When the tray is empty, toys bob around her and she plays `greet`; the next tray slides in (nothing pops in).
- **Hint after 5 s idle:** a soft ring on the next useful toy, from a live BFS in TS (boards ≤ 22k states). After 12 s: a ghost hand demos the drag once.
- **Wrong door:** gentle bonk, the door wobbles, Hippo plays her existing `tap` / "oh" face (no sad face), the toy's own door glows for ~1.5 s, and the voice says *"Oops! Find the {colour} door!"*.
- **12 levels** from `levels.json`, all already verified solvable with 0 dead ends. Use the bank tray (the floating raft is a dropped alternative — ignore `tray/raft/` and `alternates/`).
- **Portrait and landscape.** Portrait: tray centred on the grass bank, Hippo in the pond below — keep a clear gap so her head does not cover the tray. Landscape: tray left-centre, Hippo in the right third.
- **Art:** use `art/v1/games/hippo/tray/bank/assembled_{3x3,3x4,4x4}.png` for the official sizes, plus the toys, relit doors (`door_{colour}_{1,2}_{n,e,s,w}.png`), rock and splash. Placement conventions are in `art/v1/games/hippo/README.md`.
- **Rive mapping:** first tray in → `greet`; toy leaves → `happy`; wrong door or tap Hippo → `tap`; tray empty → `greet`. There is no sad state.

## After it's playable

- Record every level at 390×844 and 844×390.
- Deploy a preview (Netlify or the current host).
- Do **not** merge to `main` without Erez's OK.

## Don't decide these

Leave as open questions (flag them): tap-to-move fallback on by default vs settings-only; bonus trays from the generator for replay. Voice lines are proposed; a rubber-duck sticker is not painted yet — placeholders are fine.
