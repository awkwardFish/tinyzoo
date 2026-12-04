import { createRig, preloadRig, type Rig } from '../fx/rive.ts'
import { mountLayeredScene, preloadScene, type LayeredScene } from '../ui/layeredScene.ts'
import type { AppContext, Mounted } from '../app.ts'
import type { AnimalId } from '../core/types.ts'
import { GAMES } from '../games/registry.ts'
import type { GameApi, RunningGame, WinDetail } from '../games/types.ts'
import { idleWatch } from '../ui/hand.ts'
import { decodeIn } from '../ui/preload.ts'
import { iconBack, iconHome, iconNext, iconReplay, iconStar } from '../ui/icons.ts'

const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

export function mountPlay(screen: HTMLElement, ctx: AppContext, animal: AnimalId): Mounted {
  const game = GAMES[animal]
  if (!game.available || !game.create) {
    window.setTimeout(() => ctx.go({ name: 'hub' }))
    return { cleanup: () => {} }
  }

  // Penguin ski: no voice and no music while it is open (music comes later). Restored on cleanup.
  const quiet = animal === 'penguin'
  if (quiet) {
    ctx.audio.hush()
    ctx.audio.holdMusic(true)
  }

  screen.classList.add('play-screen', `play-${animal}`)
  screen.dataset.screen = 'play'
  screen.dataset.game = animal
  // Layered art/v1 scene behind the stage. The monkey game mounts its own (it scrolls it in the finale).
  screen.classList.add('layered')
  const backdrop: LayeredScene | null = animal === 'elephant' ? mountLayeredScene(screen, 'elephant') : null
  let celeRig: Rig | null = null

  const stage = document.createElement('div')
  stage.className = 'stage'
  const back = document.createElement('button')
  back.type = 'button'
  back.className = 'icon-btn home-back'
  back.setAttribute('aria-label', 'Back to the zoo')
  back.innerHTML = iconBack
  const live = document.createElement('div')
  live.className = 'sr-only'
  live.setAttribute('aria-hidden', 'true')
  screen.append(stage, back, live)

  let stopped = false
  let session: RunningGame | null = null
  let advancing = false

  const api: GameApi = {
    reducedMotion: ctx.reducedMotion,
    speak: (line) => ctx.speak(line),
    say: (text) => ctx.audio.say(text),
    play: (name, pitch) => ctx.audio.play(name, pitch),
    particles: ctx.particles,
    onWin: (detail) => celebrate(detail),
    awardSticker: () => ctx.save.award(animal),
    loadMonkey: () => ctx.save.monkeyProgress(),
    saveMonkeyWin: (level, stars) => ctx.save.completeMonkey(level, stars),
    loadMonkeyLevels: () => ctx.save.monkeyLevels(),
    saveMonkeyLevelWin: (id, stars) => ctx.save.completeMonkeyLevel(id, stars),
    hippoTray: () => ctx.save.data.hippo,
    saveHippoTray: (tray) => ctx.save.setHippoTray(tray),
  }

  const start = () => {
    session?.unmount()
    stage.style.visibility = 'visible'
    stage.replaceChildren()
    const create = game.create
    if (!create) return
    session = create(api)
    session.mount(stage)
    if (animal !== 'monkey' && animal !== 'penguin') ctx.speak(game.intro)
  }

  const celebrate = (detail?: WinDetail) => {
    if (stopped || screen.querySelector('.celebrate')) return
    if (detail?.sticker !== false) ctx.save.award(animal)
    ctx.audio.play('win')
    if (animal !== 'penguin') ctx.speak(game.win)
    ctx.particles.confetti(ctx.reducedMotion(), true)
    stage.style.visibility = 'hidden'
    live.textContent = ''
    live.setAttribute('aria-hidden', 'true')
    const earned = Math.min(3, Math.max(1, detail?.stars ?? 3))
    const preview = detail?.previewHtml ? `<div class="next-preview">${detail.previewHtml}</div>` : ''
    const stars = [0, 1, 2]
      .map((index) => `<span class="pop-star${index < earned ? '' : ' dim'}">${iconStar}</span>`)
      .join('')
    const overlay = document.createElement('div')
    overlay.className = 'celebrate'
    overlay.innerHTML = `
      ${detail?.hideStars ? '' : `<div class="cele-stars" aria-hidden="true">${stars}</div>`}
      <span class="cele-slot"></span>
      ${preview}
      <div class="cele-actions">
        <button type="button" class="icon-btn replay" aria-label="Play again">${iconReplay}</button>
        ${detail?.next ? `<button type="button" class="icon-btn next" aria-label="Next">${iconNext}</button>` : ''}
        <button type="button" class="icon-btn home" aria-label="Back to the zoo">${iconHome}</button>
      </div>
    `
    celeRig?.destroy()
    const rig = createRig(animal, { className: 'cele-buddy' })
    celeRig = rig
    overlay.querySelector('.cele-slot')?.replaceWith(rig.el)
    void rig.ready.then(() => rig.fire('happy'))
    const observer = new MutationObserver(() => {
      if (!overlay.isConnected) {
        observer.disconnect()
        rig.destroy()
        if (celeRig === rig) celeRig = null
      }
    })
    observer.observe(screen, { childList: true })
    const replay = overlay.querySelector<HTMLButtonElement>('.replay')!
    const home = overlay.querySelector<HTMLButtonElement>('.home')!
    const next = overlay.querySelector<HTMLButtonElement>('.next')
    const closeCelebration = () => {
      overlay.remove()
      stage.style.visibility = 'visible'
    }
    const go = () => {
      if (advancing) return
      advancing = true
      ctx.audio.play('ui')
      overlay.remove()
      stage.style.visibility = 'hidden'
      if (!stopped) session?.onNext?.()
      stage.style.visibility = 'visible'
      advancing = false
    }
    next?.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      go()
    })
    replay.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (advancing) return
      advancing = true
      ctx.audio.play('ui')
      closeCelebration()
      if (session?.replay) session.replay()
      else start()
      advancing = false
    })
    home.addEventListener('click', () => {
      ctx.audio.play('ui')
      ctx.go({ name: 'hub' })
    })
    screen.append(overlay)
  }

  back.addEventListener('click', () => {
    ctx.audio.play('ui')
    ctx.go({ name: 'hub' })
  })

  const stopIdle =
    animal === 'monkey' || animal === 'hippo' || animal === 'penguin'
      ? () => {}
      : idleWatch(
          ctx.hand,
          () => session?.hintEl() ?? null,
          () => ctx.speak(game.hint),
        )

  // Scene and animal together: the screen stays hidden (app.ts keeps the zoo up meanwhile) until the
  // scene's layers are decoded, the animal's Rive file is loaded and the game's first screen has drawn.
  // The zoo usually loaded all of this ahead, so this is quick; a slow network shows the soft loader.
  const enter = async () => {
    if (game.scene) {
      await Promise.race([
        Promise.all([preloadScene(game.scene), preloadRig(animal, undefined, game.rigFile), game.warm?.({ hippoTray: ctx.save.data.hippo })]),
        // A slow network keeps the soft loader up rather than showing the game without its animal.
        pause(60000),
      ])
      if (stopped) return
      start()
      const layers = Array.from(screen.querySelectorAll<HTMLImageElement>('.layered-scene img')).filter((img) => !img.hidden && img.getAttribute('src'))
      const animalDrawn = async () => {
        for (let t = 0; t < 1500; t += 50) {
          const rigs = Array.from(screen.querySelectorAll<HTMLElement>('.rig'))
          if (rigs.every((rig) => rig.dataset.ready)) return
          await pause(50)
        }
      }
      await Promise.race([Promise.all([...layers.map((img) => img.decode().catch(() => undefined)), decodeIn(stage), animalDrawn()]), pause(1500)])
    } else start()
  }
  const ready = enter()

  return {
    cleanup: () => {
      stopped = true
      if (quiet) ctx.audio.holdMusic(false)
      stopIdle()
      session?.unmount()
      celeRig?.destroy()
      backdrop?.destroy()
    },
    ready,
  }
}
