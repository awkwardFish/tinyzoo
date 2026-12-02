import type { AudioEngine } from '../audio/engine.ts'
import type { SaveStore } from '../progress/save.ts'
import { bindHold } from './hold.ts'
import { iconClose, iconNote, iconReset, iconSpeaker, iconVoice } from './icons.ts'

/** Monkey "Fly up!" steering: relative drag anywhere (default) or hold the left / right half (fallback). */
const STEER_KEY = 'tinyzoo.steerMode'
const iconSteerHalves = `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="13" y="5" width="22" height="38" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M24 7v34" stroke="currentColor" stroke-width="2" stroke-dasharray="3 3"/><path d="M5 24l5-5v10zM43 24l-5-5v10z" fill="currentColor"/></svg>`
function steerHalves(): boolean {
  try {
    return localStorage.getItem(STEER_KEY) === 'halves'
  } catch {
    return false
  }
}

export function openSettings(audio: AudioEngine, save: SaveStore) {
  document.querySelector('.settings-scrim')?.remove()
  const scrim = document.createElement('div')
  scrim.className = 'settings-scrim'
  scrim.innerHTML = `
    <div class="settings-card" role="dialog" aria-label="Grown-up settings">
      <button type="button" class="icon-btn close" aria-label="Close">${iconClose}</button>
      <label class="slider-row">
        <span class="slider-icon">${iconSpeaker}</span>
        <input type="range" min="0" max="100" step="1" data-mix="sfx" aria-label="Sound" />
      </label>
      <label class="slider-row">
        <span class="slider-icon">${iconNote}</span>
        <input type="range" min="0" max="100" step="1" data-mix="music" aria-label="Music" />
      </label>
      <div class="grownup-actions">
        <button type="button" class="voice-toggle" aria-pressed="${save.data.voice}" aria-label="Voice">
          ${iconVoice}
        </button>
        <button type="button" class="voice-toggle steer-toggle" aria-pressed="${steerHalves()}" aria-label="Steering: hold the left or right half">
          ${iconSteerHalves}
        </button>
        <button type="button" class="reset-hold" aria-label="Reset progress. Press and hold.">
          ${iconReset}
          <svg class="hold-ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5" pathLength="100"></circle></svg>
        </button>
      </div>
    </div>
  `
  const sfx = scrim.querySelector<HTMLInputElement>('[data-mix="sfx"]')!
  const music = scrim.querySelector<HTMLInputElement>('[data-mix="music"]')!
  const voice = scrim.querySelector<HTMLButtonElement>('.voice-toggle')!
  const reset = scrim.querySelector<HTMLButtonElement>('.reset-hold')!
  sfx.value = String(Math.round(save.data.sfx * 100))
  music.value = String(Math.round(save.data.music * 100))
  voice.classList.toggle('off', !save.data.voice)
  const steer = scrim.querySelector<HTMLButtonElement>('.steer-toggle')!
  steer.classList.toggle('off', !steerHalves())
  steer.addEventListener('click', () => {
    const on = !steerHalves()
    try {
      localStorage.setItem(STEER_KEY, on ? 'halves' : 'drag')
    } catch {
      /* blocked storage: drag stays */
    }
    steer.setAttribute('aria-pressed', String(on))
    steer.classList.toggle('off', !on)
    audio.play('ui')
  })

  const apply = () => {
    const sfxValue = Number(sfx.value) / 100
    const musicValue = Number(music.value) / 100
    save.setAudio(sfxValue, musicValue)
    audio.setSfxVolume(save.data.sfx)
    audio.setMusicVolume(save.data.music)
    audio.unlock()
  }
  sfx.addEventListener('input', apply)
  music.addEventListener('input', apply)
  const close = () => scrim.remove()
  voice.addEventListener('click', () => {
    save.setVoice(!save.data.voice)
    audio.voiceOn = save.data.voice
    voice.setAttribute('aria-pressed', String(save.data.voice))
    voice.classList.toggle('off', !save.data.voice)
    if (save.data.voice) audio.speak('welcome')
    else audio.cancelSpeech()
  })
  bindHold(reset, 1200, () => {
    save.resetProgress()
    window.dispatchEvent(new Event('tinyzoo-progress-reset'))
    audio.play('ui')
    close()
  })

  scrim.querySelector('.close')?.addEventListener('click', close)
  scrim.addEventListener('pointerdown', (event) => {
    if (event.target === scrim) close()
  })
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      close()
      window.removeEventListener('keydown', onKey)
    }
  }
  window.addEventListener('keydown', onKey)
  document.body.append(scrim)
}
