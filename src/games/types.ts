import type { LineId } from '../audio/lines.ts'
import type { AnimalId } from '../core/types.ts'
import type { SfxName } from '../audio/engine.ts'
import type { Particles } from '../fx/particles.ts'
import type { LevelId } from './monkey/levels.ts'
import type { MonkeyLevels, MonkeyProgress } from './monkey/progress.ts'
import type { LayeredSceneId } from '../ui/layeredScene.ts'
import type { RigFile } from '../fx/rive.ts'

export interface WinDetail {
  /** 1–3. Omitted means a full three stars. */
  stars?: number
  /** Hide the star row over the animal (the monkey game: stars there tied to nothing the child did). */
  hideStars?: boolean
  /** Show a Next button that returns to the game. */
  next?: boolean
  /** Short theme for the level that is about to start, such as "Shapes!". */
  theme?: string
  /** Markup for that next level's target balloon. */
  previewHtml?: string
  /** CSS color for the preview balloon. */
  previewColor?: string
  /** The win celebration adds a sticker unless this is false. Level 12 has none. */
  sticker?: boolean
}

export interface GameApi {
  reducedMotion: () => boolean
  speak: (line: LineId) => void
  /** A spoken phrase built for this round, such as "Pop the red balloons!". */
  say: (text: string) => void
  play: (name: SfxName, pitch?: number) => void
  particles: Particles
  /** Fired once when the round is finished. The shell shows the celebration. */
  onWin: (detail?: WinDetail) => void
  /** An extra sticker, used by the golden balloon. The win celebration awards one too. */
  awardSticker: () => void
  loadMonkey: () => MonkeyProgress
  saveMonkeyWin: (level: number, stars: number) => MonkeyProgress
  /** Balloons v4: progress keyed by level id. */
  loadMonkeyLevels: () => MonkeyLevels
  saveMonkeyLevelWin: (id: LevelId, stars: number) => MonkeyLevels
  /** Hippo Toy Slide: the tray to start on, and where to resume next time. */
  hippoTray: () => number
  saveHippoTray: (tray: number) => void
}

export interface RunningGame {
  mount(stage: HTMLElement): void
  unmount(): void
  /** Where the idle hand should point. Null when there is nothing to tap yet. */
  hintEl(): HTMLElement | null
  /** Celebration Next. The shell shows the stage again first. */
  onNext?: () => void
  /** Celebration replay, when the game should restart the same round itself. */
  replay?: () => void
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
  /** The layered scene the game draws, loaded before the game shows so scene and animal appear together. */
  scene?: LayeredSceneId
  /** The animal's Rive file this game uses, when it is not the app-wide one (preloaded with the scene). */
  rigFile?: RigFile
  /** Load ahead (from the zoo, while it is idle) the art the game's first screen shows besides its scene and animal. */
  warm?: (progress: { hippoTray: number }) => Promise<void>
  create?: (api: GameApi) => RunningGame
}
