import type { FileAsset, Rive, RiveFile, StateMachineInput } from '@rive-app/canvas-lite'
import riveWasm from '@rive-app/canvas-lite/rive.wasm?url'
import riveFallbackWasm from '@rive-app/canvas-lite/rive_fallback.wasm?url'
import type { AnimalId } from '../core/types.ts'
import { HOLD_FIST } from './monkeyRig.ts'

type Runtime = typeof import('@rive-app/canvas-lite')
let runtime: Promise<Runtime> | null = null

/**
 * The Rive runtime (about 720 KB of script, plus its 2.3 MB wasm) loads the first time an animal
 * animates, not with the app, so the title and hub open without it.
 */
/** Start loading the animation engine now (once per session; the title calls it while it is idle). */
export function warmRuntime(): void {
  // The script, then its wasm core (about 2.3 MB), which is what a Rive file needs to decode.
  void loadRuntime()
    .then((rt) => rt.RuntimeLoader.awaitInstance())
    .catch(() => undefined)
}

function loadRuntime(): Promise<Runtime> {
  if (!runtime) {
    runtime = import('@rive-app/canvas-lite').then((rt) => {
      // The runtime would otherwise fetch its wasm from a CDN. Bundle it so the PWA works offline.
      rt.RuntimeLoader.setWasmUrl(riveWasm)
      rt.RuntimeLoader.setWasmFallbackUrl(riveFallbackWasm)
      // The approved rigs drive animation through state machine inputs (2.55 marks them deprecated in favour of data binding).
      rt.Rive.suppressDeprecationWarnings = ['state-machine-inputs']
      return rt
    })
    runtime.catch(() => {
      runtime = null
    })
  }
  return runtime
}

const RIV_URLS = import.meta.glob('../../art/v1/rive/*/*.riv', { query: '?url', import: 'default', eager: true }) as Record<string, string>

/**
 * Another file for an animal's rig, used only where a game asks for it. `monkey-v4` is the v3 monkey plus
 * clap, munch and leanLeft/leanRight (art/v1/games/monkey/v4/rive/README.md); the balloon game loads it.
 */
export type RigFile = 'monkey-v4'
const RIG_FILES = import.meta.glob('../../art/v1/games/monkey/v4/rive/*.riv', { query: '?url', import: 'default', eager: true }) as Record<string, string>

function rivUrl(animal: AnimalId, file?: RigFile): string {
  if (file) {
    const own = RIG_FILES[`../../art/v1/games/monkey/v4/rive/${file}.riv`]
    if (!own) throw new Error(`No Rive file ${file}`)
    return own
  }
  const url = RIV_URLS[`../../art/v1/rive/${animal}/${animal}.riv`]
  if (!url) throw new Error(`No Rive file for ${animal}`)
  return url
}

/**
 * Artboard size and the box the body fills at rest, in artboard px (from each animal's spec and
 * assembled.png). The rig element is that box, so layout code places the animal by its body and feet,
 * not by the empty artboard around it.
 */
export const RIGS: Record<AnimalId, { artboard: string; w: number; h: number; box: [number, number, number, number]; pad?: [number, number, number, number] }> = {
  elephant: { artboard: 'Elephant', w: 1450, h: 1380, box: [175, 263, 1168, 1229] },
  penguin: { artboard: 'Penguin', w: 1400, h: 1400, box: [301, 200, 1167, 1283] },
  lion: { artboard: 'Lion', w: 1420, h: 1400, box: [220, 173, 1091, 1226] },
  // Headroom above and to the right so the held balloon and the flying bunch (top ~710 px above the artboard)
  // stay drawn (the runtime does not clip to the artboard, but the canvas does).
  monkey: { artboard: 'Monkey', w: 1500, h: 1500, box: [217, 305, 1093, 1290], pad: [0, 760, 90, 0] },
  giraffe: { artboard: 'Giraffe', w: 1180, h: 1440, box: [246, 167, 928, 1339] },
  // v3.1: head recentred, so the body box starts further right.
  panda: { artboard: 'Panda', w: 1500, h: 1330, box: [380, 193, 1108, 1165] },
  hippo: { artboard: 'Hippo', w: 1500, h: 1320, box: [203, 209, 1201, 1214] },
  turtle: { artboard: 'Turtle', w: 1500, h: 1260, box: [245, 242, 1238, 1157] },
}

/**
 * The monkey's held balloon. In monkey.riv the image `balloon_img` (248x622) hangs from the fist with
 * its string end at (123.2, 620.2). The runtime draws a swapped image at its own size, centred where
 * the original centre was, so the fist sits at (centre.x - 0.8, centre.y + 309.2) in any canvas we hand
 * it. Since v3 the balloon node is upright (no tilt) and keyed to the fist in every pose.
 */
export const HELD = {
  asset: 'balloon_img',
  fistFromCentre: [-0.8, 309.2] as const,
  heldTilt: 0,
  /** Fist position in artboard px while holding (see FLY_FIST in monkeyRig.ts for the hang). */
  fist: HOLD_FIST,
}

/** Triggers the rigs have (fired only when the file has them; `sad` and `rise` are the monkey's, v3; `clap` and `munch` monkey-v4). */
export type RigInput = 'tap' | 'happy' | 'greet' | 'sad' | 'rise' | 'clap' | 'munch'

/**
 * One decoded file per animal for the whole session. Every rig of that animal (hub, game, celebration)
 * is built from it, so after the first load a rig is on screen at once instead of re-fetching and
 * re-decoding ~1 MB of parts. The cache keeps its own reference so a destroyed rig never frees the file.
 */
const files = new Map<string, Promise<RiveFile | null>>()
/** The monkey's held-balloon image, per loaded file (v3 and v4 each have their own). */
const heldAssets = new Map<string, FileAsset>()
const fileKey = (animal: AnimalId, file?: RigFile) => file ?? animal

/**
 * Load an animal's file once per session. A background load passes `signal`, so it can be cancelled
 * when the child leaves the hub; a cancelled load is forgotten and starts again the next time it is asked for.
 */
export function preloadRig(animal: AnimalId, signal?: AbortSignal, variant?: RigFile): Promise<RiveFile | null> {
  const key = fileKey(animal, variant)
  let file = files.get(key)
  if (!file) {
    const bytes = fetch(rivUrl(animal, variant), { signal }).then((response) => {
      if (!response.ok) throw new Error(`${animal}.riv: ${response.status}`)
      return response.arrayBuffer()
    })
    file = Promise.all([loadRuntime(), bytes])
      .then(async ([rt, buffer]) => {
        const riveFile = new rt.RiveFile({
          buffer,
          assetLoader: (asset) => {
            // The monkey's held balloon: the game replaces this image with its own balloon at runtime.
            if (animal === 'monkey' && asset.name === HELD.asset) heldAssets.set(key, asset)
            return false
          },
        })
        await riveFile.init()
        riveFile.getInstance()
        return riveFile
      })
      .catch(() => {
        files.delete(key)
        return null
      })
    files.set(key, file)
  }
  return file
}

export interface Rig {
  readonly animal: AnimalId
  /** The body box. Position and size it; the canvas overflows it to show the whole artboard. */
  readonly el: HTMLElement
  readonly ready: Promise<void>
  fire(input: RigInput): void
  /** Whether the loaded file has this input (new triggers arrive with new art). */
  has(input: RigInput): boolean
  setHold(on: boolean): void
  /** Monkey: hang from the bunch (needs setHold(true) first). */
  setFlying(on: boolean): void
  /** Set a boolean input the file has (monkey-v4: leanLeft / leanRight). */
  setBool(name: string, on: boolean): void
  /** Replace the held balloon picture with a canvas drawn by `paintHeld` (monkey only). */
  setHeld(art: HTMLCanvasElement | null): Promise<void>
  /** Start loading (only needed for a rig made with `lazy`; a second call does nothing). A background
   * load passes `signal` so it can be cancelled. */
  load(signal?: AbortSignal): void
  destroy(): void
}

const loaded = new Set<AnimalId>()

/**
 * A Rive animal. It starts loading at once, unless `lazy`: then nothing is fetched until `load()`
 * (the hub shows a still and wakes its animals once it is idle).
 */
export function createRig(animal: AnimalId, options: { className?: string; label?: string; lazy?: boolean; file?: RigFile } = {}): Rig {
  const meta = RIGS[animal]
  const [bx, by, bx2, by2] = meta.box
  const boxW = bx2 - bx
  const boxH = by2 - by
  const [padL, padT, padR, padB] = meta.pad ?? [0, 0, 0, 0]
  const viewW = meta.w + padL + padR
  const viewH = meta.h + padT + padB
  const el = document.createElement('span')
  el.className = `rig rig-${animal}${options.className ? ` ${options.className}` : ''}`
  el.dataset.rig = animal
  el.style.aspectRatio = `${boxW} / ${boxH}`
  const canvas = document.createElement('canvas')
  canvas.className = 'rig-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.width = `${(viewW / boxW) * 100}%`
  canvas.style.height = `${(viewH / boxH) * 100}%`
  canvas.style.left = `${(-(bx + padL) / boxW) * 100}%`
  canvas.style.top = `${(-(by + padT) / boxH) * 100}%`
  el.append(canvas)

  let rive: Rive | null = null
  let rt: Runtime | null = null
  let started = false
  let inputs: StateMachineInput[] = []
  let pendingHold: boolean | null = null
  let pendingFly: boolean | null = null
  let pendingArt: HTMLCanvasElement | null | undefined
  let dead = false
  let resolveReady: () => void = () => {}
  const ready = new Promise<void>((resolve) => {
    resolveReady = resolve
  })

  const input = (name: string) => inputs.find((item) => item.name === name)

  const fit = () => {
    if (!rive || !rt || dead) return
    const box = canvas.getBoundingClientRect()
    if (box.width < 2 || box.height < 2) return
    // Cap the drawing surface: full 3x on phone-sized rigs (sharp on 3x phones), less for big ones.
    const dpr = Math.min(window.devicePixelRatio || 1, box.width > 500 ? 1.5 : 3)
    rive.resizeDrawingSurfaceToCanvas(dpr)
    // Draw the artboard into its exact rect inside the padded canvas.
    const k = canvas.width / viewW
    rive.layout = new rt.Layout({
      fit: rt.Fit.Contain,
      alignment: rt.Alignment.Center,
      minX: padL * k,
      minY: padT * k,
      maxX: (padL + meta.w) * k,
      maxY: (padT + meta.h) * k,
    })
  }
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => fit())
  observer?.observe(el)

  const applyArt = async (art: HTMLCanvasElement | null) => {
    const heldAsset = heldAssets.get(fileKey(animal, options.file))
    if (!heldAsset || !rt || dead) return
    if (!art) return
    const blob = await new Promise<Blob | null>((resolve) => art.toBlob(resolve, 'image/png'))
    if (!blob || dead) return
    const image = await rt.decodeImage(new Uint8Array(await blob.arrayBuffer()))
    if (dead) {
      image.unref()
      return
    }
    ;(heldAsset as unknown as { setRenderImage(img: unknown): void }).setRenderImage(image)
    image.unref()
  }

  const fail = () => {
    el.dataset.ready = 'error'
    resolveReady()
  }
  const start = (signal?: AbortSignal) => {
    if (started) return
    started = true
    void Promise.all([preloadRig(animal, signal, options.file), loadRuntime().catch(() => null)]).then(([file, runtime]) => {
      if (dead) return
      if (!file || !runtime) {
        fail()
        return
      }
      rt = runtime
      try {
        rive = new runtime.Rive({
          riveFile: file,
          canvas,
          artboard: meta.artboard,
          stateMachine: animal,
          autoplay: true,
          shouldDisableRiveListeners: true,
          isTouchScrollEnabled: true,
          layout: new runtime.Layout({ fit: runtime.Fit.Contain, alignment: runtime.Alignment.Center }),
          onLoad: () => {
            if (dead || !rive) return
            inputs = rive.stateMachineInputs(animal) ?? []
            loaded.add(animal)
            fit()
            el.dataset.ready = 'yes'
            if (pendingHold != null) {
              const hold = input('holdBalloon')
              if (hold) hold.value = pendingHold
            }
            if (pendingFly != null) {
              const fly = input('flying')
              if (fly) fly.value = pendingFly
            }
            if (pendingArt !== undefined) void applyArt(pendingArt)
            resolveReady()
          },
          onLoadError: fail,
        })
      } catch {
        fail()
      }
    })
  }
  if (!options.lazy) start()

  return {
    animal,
    el,
    ready,
    fire(name) {
      const trigger = input(name)
      if (!trigger) return
      trigger.fire()
      el.dataset.last = name
    },
    has(name) {
      return Boolean(input(name))
    },
    setHold(on) {
      pendingHold = on
      el.dataset.hold = on ? 'yes' : 'no'
      const hold = input('holdBalloon')
      if (hold) hold.value = on
    },
    setFlying(on) {
      pendingFly = on
      el.dataset.flying = on ? 'yes' : 'no'
      const fly = input('flying')
      if (fly) fly.value = on
    },
    setBool(name, on) {
      el.dataset[name] = on ? 'yes' : 'no'
      const item = input(name)
      if (item) item.value = on
    },
    async setHeld(art) {
      pendingArt = art
      if (inputs.length) await applyArt(art)
    },
    load: start,
    destroy() {
      dead = true
      observer?.disconnect()
      try {
        rive?.cleanup()
      } catch {
        /* already gone */
      }
      rive = null
      el.remove()
    },
  }
}

/** True once a rig for this animal has loaded in this session (used to skip repeat greetings). */
export function rigSeen(animal: AnimalId): boolean {
  return loaded.has(animal)
}

/** Size a rig to fit inside w x h (like object-fit: contain), body box bottom-centred by the parent. */
export function fitRig(rig: Rig, w: number, h: number): void {
  const [bx, by, bx2, by2] = RIGS[rig.animal].box
  const aspect = (bx2 - bx) / (by2 - by)
  const width = Math.max(1, Math.min(w, h * aspect))
  rig.el.style.width = `${width.toFixed(1)}px`
}

const greeted = new Set<string>()

/** Fire `greet` the first time an animal appears in a place this session (not on every revisit). */
export function greetOnce(rig: Rig, place: string, delayMs = 0): void {
  const key = `${place}:${rig.animal}`
  if (greeted.has(key)) return
  greeted.add(key)
  void rig.ready.then(() => window.setTimeout(() => rig.fire('greet'), delayMs))
}
