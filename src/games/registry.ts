import type { AnimalId } from '../core/types.ts'
import { createElephantGame } from './elephant/view.ts'
import { createHippoGame, warmHippo } from './hippo/view.ts'
import { createMonkeyGame } from './monkey/view.ts'
import { createPenguinGame, warmPenguin } from './penguin/view.ts'
import type { GameModule } from './types.ts'

function asleep(id: AnimalId): GameModule {
  return { id, available: false, intro: 'sleep', hint: 'sleep', win: 'sleep' }
}

/**
 * Elephant, monkey, hippo (Toy Slide) and penguin (Ski, level 1) play. The other four stay on the map
 * asleep until their modules land:
 * lion jigsaw, giraffe leaf sizes, panda color baskets, turtle star path.
 */
export const GAMES: Record<AnimalId, GameModule> = {
  elephant: {
    id: 'elephant',
    available: true,
    intro: 'elephantIntro',
    hint: 'elephantHint',
    win: 'elephantWin',
    scene: 'elephant',
    create: createElephantGame,
  },
  penguin: {
    id: 'penguin',
    available: true,
    intro: 'penguinIntro',
    // Required by the module shape, never spoken: penguin ski has no voice (play.ts skips its intro, win
    // line and idle hint, and holds the music while it is open).
    hint: 'penguinHint',
    win: 'penguinWin',
    // No layered `scene`: the ski game draws its own slope and loads its own art (warmed from the zoo).
    warm: warmPenguin,
    create: createPenguinGame,
  },
  lion: asleep('lion'),
  monkey: {
    id: 'monkey',
    available: true,
    intro: 'monkeyIntro',
    hint: 'monkeyHint',
    win: 'monkeyWin',
    scene: 'monkey',
    // Balloons v4: the v3 rig plus clap, munch and lean, only inside the balloon game (the hub keeps monkey.riv).
    rigFile: 'monkey-v4',
    create: createMonkeyGame,
  },
  giraffe: asleep('giraffe'),
  panda: asleep('panda'),
  hippo: {
    id: 'hippo',
    available: true,
    intro: 'hippoIntro',
    hint: 'hippoHint',
    win: 'hippoWin',
    scene: 'hippo',
    warm: warmHippo,
    create: createHippoGame,
  },
  turtle: asleep('turtle'),
}
