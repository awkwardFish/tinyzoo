# tinyZoo

A gentle 2D zoo of mini-games for ages 3–5. Phase 1 ships the app shell, the zoo map, and two games: elephant memory and monkey balloons. Six more animals are on the map asleep until later phases.

Each memory round shows the cards face up for a few seconds, then flips them down. Monkey balloons has six saved levels, from popping any balloon up to a giant balloon at the end.

No reading is required to play. Instructions are spoken, and a hand shows what to tap if a child waits. Every finish earns a sticker. Nothing is timed, failed, or scored.

## Play

```bash
npm install
npm run dev
```

Open http://127.0.0.1:43123 . The dev server is meant for phones, tablets, and desktop. Portrait and landscape both work.

Other commands:

```bash
npm test          # game rules
npm run lint
npm run typecheck
npm run build     # static site in dist/
npm run preview   # serve the production build
npm run check:layout   # every game that plays on main must look the same on this branch
```

`check:layout` builds `main` and this tree, opens every game playable on `main` (each monkey level) at
390x844 and 844x390 with the same random seed and a frozen clock, and fails if any element moves or the
pictures differ. Monkey levels are captured three times with balloons in flight, and each balloon is
compared on its own, so a cut or wrongly drawn balloon fails. The main | branch | diff pictures go to
`compare-results/`. `--base <ref>`, `--sizes`, `--games` and `--levels` narrow it; `--base-url <site>
--head-url <site>` compares two deployed sites (for example the live site against a preview).

## Deploy

`npm run build` writes a static `dist/` folder. The app is a PWA: after the first visit it caches itself and can be added to a home screen. Paths are relative, so a subfolder deploy works.

Netlify: `npx netlify deploy --dir=dist --prod`. Cloudflare Pages: `npx wrangler pages deploy dist`.

Grown-up settings (sound, music, voice) open by pressing and holding the sun for about three seconds. Stickers and volumes are saved in `localStorage`.

## Layout

```
src/app.ts                 scene router
src/scenes/                title, zoo hub, play shell
src/games/<animal>/        logic.ts (pure, tested) + view.ts
src/games/registry.ts      the list of animals and which games exist
src/audio/                 Web Audio music and effects, spoken lines
src/progress/save.ts       stickers and parent settings
src/ui/                    hand hint, hold-to-open settings
public/sw.js               offline cache after the first load
```

Rendering is DOM and CSS (transforms and opacity, so motion stays on the GPU) plus one canvas for sparkles and confetti. That keeps the zoo sharp on every screen size without a game-engine runtime.

## Add a mini-game

1. Create `src/games/<animal>/logic.ts` with the rules and no DOM, plus `logic.test.ts`.
2. Create `view.ts` that exports `create<Animal>Game(api: GameApi): RunningGame`.
3. In `src/games/registry.ts`, set `available: true` and `create` for that animal.
4. Add `intro`, `hint`, and `win` lines in `src/audio/lines.ts`.

The hub already shows the animal. While `available` is false it sleeps, with a little zzz, and a tap only makes it snore.

Planned next:

| Animal   | Game                                      |
| -------- | ----------------------------------------- |
| Penguin  | Slide on ice to catch fish                |
| Lion     | A 3–4 piece jigsaw                        |
| Giraffe  | Tap leaves from smallest to biggest       |
| Panda    | Sort things by color into baskets         |
| Hippo    | Pop bath bubbles                          |
| Turtle   | Tap stars along a path home               |

## Art and sound

See [CREDITS.md](CREDITS.md). Character WebP files are produced with:

```bash
python3 scripts/cutout.py
python3 scripts/make_icons.py
```

Put new cream-background masters in `art/masters/` first (`elephant.jpg`, and the same for the other animals).
