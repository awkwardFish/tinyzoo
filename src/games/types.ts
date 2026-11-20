import type { LineId } from '../audio/lines.ts'
import type { AnimalId } from '../core/types.ts'
import type { SfxName } from '../audio/engine.ts'
import type { Particles } from '../fx/particles.ts'

export interface GameApi {
  reducedMotion: () => boolean
  speak: (line: LineId) => void
  play: (name: SfxName) => void
  particles: Particles
  /** Fired once when the round is finished. The shell shows the celebration. */
  onWin: () => void
}

export interface RunningGame {
  mount(stage: HTMLElement): void
  unmount(): void
  /** Where the idle hand should point. Null when there is nothing to tap yet. */
  hintEl(): HTMLElement | null
}

/**
 * One entry per animal. Later phases add a folder under src/games and set
 * `available` plus `create` here — the hub, shell, stickers, and voice stay put.
 */
export interface GameModule {
  id: AnimalId
  available: boolean
  intro: LineId
  hint: LineId
  win: LineId
  create?: (api: GameApi) => RunningGame
}
