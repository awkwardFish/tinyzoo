import type { AudioEngine } from '../audio/engine.ts'
import type { SaveStore } from '../progress/save.ts'
import { iconClose, iconNote, iconSpeaker, iconVoice } from './icons.ts'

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
      <button type="button" class="voice-toggle" aria-pressed="${save.data.voice}" aria-label="Voice">
        ${iconVoice}
      </button>
    </div>
  `
  const sfx = scrim.querySelector<HTMLInputElement>('[data-mix="sfx"]')!
  const music = scrim.querySelector<HTMLInputElement>('[data-mix="music"]')!
  const voice = scrim.querySelector<HTMLButtonElement>('.voice-toggle')!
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
  voice.addEventListener('click', () => {
    save.setVoice(!save.data.voice)
    audio.voiceOn = save.data.voice
    voice.setAttribute('aria-pressed', String(save.data.voice))
    voice.classList.toggle('off', !save.data.voice)
    if (save.data.voice) audio.speak('welcome')
    else audio.cancelSpeech()
  })

  const close = () => scrim.remove()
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
