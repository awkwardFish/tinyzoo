import { createRig, preloadRig, type Rig } from '../fx/rive.ts'
import { mountLayeredScene, preloadScene, type LayeredScene } from '../ui/layeredScene.ts'
import type { AppContext } from '../app.ts'
import type { AnimalId } from '../core/types.ts'
import { GAMES } from '../games/registry.ts'
import type { GameApi, RunningGame, WinDetail } from '../games/types.ts'
import { idleWatch } from '../ui/hand.ts'
import { iconBack, iconHome, iconNext, iconReplay, iconStar } from '../ui/icons.ts'

const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

export function mountPlay(screen: HTMLElement, ctx: AppContext, animal: AnimalId): () => void {
  const game = GAMES[animal]
  if (!game.available || !game.create) {
    ctx.go({ name: 'hub' })
    return () => {}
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
    if (animal !== 'monkey') ctx.speak(game.intro)
  }

  const celebrate = (detail?: WinDetail) => {
    if (stopped || screen.querySelector('.celebrate')) return
    if (detail?.sticker !== false) ctx.save.award(animal)
    ctx.audio.play('win')
    ctx.speak(game.win)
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
    animal === 'monkey' || animal === 'hippo'
      ? () => {}
      : idleWatch(
          ctx.hand,
          () => session?.hintEl() ?? null,
          () => ctx.speak(game.hint),
        )

  // Scene and animal first: keep the screen empty (back button aside) until the scene's layers are
  // decoded and the animal's Rive file is loaded, then start the game so they fade in together. A very slow network still gets the game after
  // a while, rather than an empty screen forever.
  const enter = async () => {
    if (game.scene) {
      screen.classList.add('scene-wait')
      const loader = document.createElement('div')
      loader.className = 'scene-loader'
      loader.setAttribute('aria-hidden', 'true')
      screen.append(loader)
      await Promise.race([Promise.all([preloadScene(game.scene), preloadRig(animal, undefined, game.rigFile)]), pause(15000)])
      if (stopped) return
      start()
      // The files are in memory now; give the mounted scene and animal a moment to draw before showing them.
      const layers = Array.from(screen.querySelectorAll<HTMLImageElement>('.layered-scene img')).filter((img) => !img.hidden && img.getAttribute('src'))
      const animalDrawn = async () => {
        for (let t = 0; t < 1500; t += 50) {
          const rigs = Array.from(screen.querySelectorAll<HTMLElement>('.rig'))
          if (rigs.every((rig) => rig.dataset.ready)) return
          await pause(50)
        }
      }
      await Promise.race([Promise.all([...layers.map((img) => img.decode().catch(() => undefined)), animalDrawn()]), pause(1500)])
      if (stopped) return
      loader.remove()
      screen.classList.add('scene-in')
      screen.classList.remove('scene-wait')
      window.setTimeout(() => screen.classList.remove('scene-in'), 400)
    } else start()
  }
  void enter()

  return () => {
    stopped = true
    stopIdle()
    session?.unmount()
    celeRig?.destroy()
    backdrop?.destroy()
  }
}
