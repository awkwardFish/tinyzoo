import type { AudioEngine } from '../audio/engine.ts'
import type { SaveStore } from '../progress/save.ts'
import { bindHold } from './hold.ts'
import { iconClose, iconNote, iconReset, iconSpeaker, iconVoice } from './icons.ts'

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
