import { CHARACTER_SRC } from '../assets/characters.ts'
import { SCENE_SRC } from '../assets/scenes.ts'
import type { AppContext } from '../app.ts'
import type { AnimalId } from '../core/types.ts'
import { GAMES } from '../games/registry.ts'
import type { GameApi, RunningGame, WinDetail } from '../games/types.ts'
import { idleWatch } from '../ui/hand.ts'
import { iconBack, iconHome, iconNext, iconReplay, iconStar } from '../ui/icons.ts'

export function mountPlay(screen: HTMLElement, ctx: AppContext, animal: AnimalId): () => void {
  const game = GAMES[animal]
  if (!game.available || !game.create) {
    ctx.go({ name: 'hub' })
    return () => {}
  }

  screen.classList.add('play-screen', `play-${animal}`)
  screen.dataset.screen = 'play'
  screen.dataset.game = animal
  const scene = animal === 'monkey' ? SCENE_SRC.monkey : SCENE_SRC.elephant
  screen.style.setProperty('--scene', `url("${scene}")`)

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
  let replayButton: HTMLButtonElement | null = null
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
  }

  const start = () => {
    session?.unmount()
    stage.style.visibility = 'visible'
    stage.replaceChildren()
    replayButton = null
    const create = game.create
    if (!create) return
    session = create(api)
    session.mount(stage)
    if (animal !== 'monkey') ctx.speak(game.intro)
  }

  const celebrate = (detail?: WinDetail) => {
    if (stopped || screen.querySelector('.celebrate')) return
    ctx.save.award(animal)
    ctx.audio.play('win')
    ctx.speak(game.win)
    ctx.particles.confetti(ctx.reducedMotion())
    stage.style.visibility = 'hidden'
    live.textContent = ''
    live.setAttribute('aria-hidden', 'true')
    const earned = Math.min(3, Math.max(1, detail?.stars ?? 3))
    const theme = detail?.theme ?? ''
    const stars = [0, 1, 2]
      .map((index) => `<span class="pop-star${index < earned ? '' : ' dim'}">${iconStar}</span>`)
      .join('')
    const overlay = document.createElement('div')
    overlay.className = 'celebrate'
    overlay.innerHTML = `
      <div class="cele-stars" aria-hidden="true">${stars}</div>
      ${theme ? `<p class="theme-line">${theme}</p>` : ''}
      <img class="buddy cheer cele-buddy" alt="" src="${CHARACTER_SRC[animal]}" />
      <div class="sticker"><img alt="" src="${CHARACTER_SRC[animal]}" /></div>
      <div class="cele-actions">
        ${detail?.next ? `<button type="button" class="big next" aria-label="Next">${iconNext}</button>` : ''}
        <button type="button" class="big replay" aria-label="Play again">${iconReplay}</button>
        <button type="button" class="big home" aria-label="Back to the zoo">${iconHome}</button>
      </div>
    `
    const replay = overlay.querySelector<HTMLButtonElement>('.replay')!
    const home = overlay.querySelector<HTMLButtonElement>('.home')!
    const next = overlay.querySelector<HTMLButtonElement>('.next')
    replayButton = next ?? replay
    const closeCelebration = () => {
      replayButton = null
      overlay.remove()
      stage.style.visibility = 'visible'
    }
    let auto = 0
    const opened = performance.now()
    const ripe = () => performance.now() - opened >= 2500
    const go = () => {
      if (advancing) return
      advancing = true
      window.clearTimeout(auto)
      ctx.audio.play('ui')
      closeCelebration()
      const shield = document.createElement('div')
      shield.className = 'input-shield'
      screen.append(shield)
      window.setTimeout(() => {
        shield.remove()
        if (!stopped) session?.onNext?.()
        advancing = false
      }, 80)
    }
    next?.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (performance.now() - opened < 2500) return
      go()
    })
    replay.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      window.clearTimeout(auto)
      if (advancing) return
      advancing = true
      ctx.audio.play('ui')
      closeCelebration()
      if (session?.replay) session.replay()
      else start()
      advancing = false
    })
    home.addEventListener('click', () => {
      window.clearTimeout(auto)
      ctx.audio.play('ui')
      ctx.go({ name: 'hub' })
    })
    overlay.addEventListener('pointerdown', (event) => {
      if (!ripe()) return
      if ((event.target as Element | null)?.closest('.home, .replay, .next')) return
      event.preventDefault()
      go()
    })
    next?.addEventListener('pointerdown', (event) => {
      if (ripe()) return
      event.stopPropagation()
      event.preventDefault()
    })
    auto = window.setTimeout(go, 4800)
    screen.append(overlay)
  }

  back.addEventListener('click', () => {
    ctx.audio.play('ui')
    ctx.go({ name: 'hub' })
  })

  const stopIdle = idleWatch(
    ctx.hand,
    () => (replayButton?.isConnected ? replayButton : null) ?? session?.hintEl() ?? null,
    () => {
      if (replayButton?.isConnected) return
      ctx.speak(game.hint)
    },
    animal === 'monkey' ? 4000 : 5000,
    animal !== 'monkey',
  )

  start()

  return () => {
    stopped = true
    stopIdle()
    session?.unmount()
  }
}
