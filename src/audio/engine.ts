import { LINES, type LineId } from './lines.ts'

export type SfxName = 'tap' | 'match' | 'miss' | 'pop' | 'special' | 'cheer' | 'snore' | 'win' | 'ui' | 'boing' | 'chime' | 'gold' | 'uhuh' | 'happy' | 'boop' | 'whoosh' | 'crunch' | 'splash'

const MELODY: Array<[number, number]> = [
  [523.25, 1],
  [587.33, 1],
  [659.25, 1],
  [523.25, 1],
  [783.99, 1.5],
  [659.25, 1.5],
  [587.33, 2],
  [0, 1],
  [392, 1],
  [440, 1],
  [523.25, 1],
  [587.33, 1],
  [523.25, 1.5],
  [440, 1.5],
  [392, 2],
  [0, 1.5],
]

export class AudioEngine {
  sfxVolume = 0.85
  musicVolume = 0.32
  voiceOn = true

  private ctx: AudioContext | null = null
  private sfx: GainNode | null = null
  private music: GainNode | null = null
  private noise: AudioBuffer | null = null
  private started = false
  private armed = false
  private queued: string | null = null
  private step = 0
  private voice: SpeechSynthesisVoice | null = null
  /** The background melody is held silent (one game has no music yet); musicVolume is untouched. */
  private musicHeld = false

  constructor() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const pick = () => {
      const voices = window.speechSynthesis.getVoices()
      this.voice =
        voices.find((item) => /en(-|_)?(US|GB)/i.test(item.lang) && /samantha|google uk english female|karen|moira|serena|female/i.test(item.name)) ??
        voices.find((item) => item.lang.toLowerCase().startsWith('en')) ??
        null
    }
    pick()
    window.speechSynthesis.addEventListener('voiceschanged', pick)
  }

  unlock() {
    const ctx = this.ensure()
    if (ctx && ctx.state === 'suspended') void ctx.resume()
    if (!this.started && ctx) {
      this.started = true
      this.step = 0
      this.schedule()
    }
    if (!this.armed) {
      this.armed = true
      const line = this.queued
      this.queued = null
      if (line) this.speakText(line)
    }
  }

  setSfxVolume(value: number) {
    this.sfxVolume = value
    if (this.sfx) this.sfx.gain.value = value
  }

  setMusicVolume(value: number) {
    this.musicVolume = value
    if (this.music) this.music.gain.value = this.musicHeld ? 0 : value
  }

  /** Hold the background melody silent (true) or let it play again at the saved volume (false). */
  holdMusic(held: boolean) {
    this.musicHeld = held
    if (this.music) this.music.gain.value = held ? 0 : this.musicVolume
  }

  /** Stop any line being spoken and drop one waiting to be spoken. */
  hush() {
    this.queued = null
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  play(name: SfxName, pitch = 1) {
    const ctx = this.ensure()
    if (!ctx || !this.sfx || this.sfxVolume <= 0.001) return
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    if (name === 'tap' || name === 'ui') this.blip(now, 620, 0.09, 0.2)
    if (name === 'match') {
      this.blip(now, 523, 0.16, 0.22)
      this.blip(now + 0.08, 659, 0.16, 0.22)
      this.blip(now + 0.16, 784, 0.22, 0.24)
    }
    if (name === 'miss') {
      this.blip(now, 392, 0.14, 0.1)
      this.blip(now + 0.09, 330, 0.16, 0.08)
    }
    if (name === 'pop') {
      const tone = 480 * pitch
      this.burst(now, 0.12, 1400, 280, 0.45)
      this.blip(now, tone, 0.08, 0.12)
    }
    if (name === 'happy') {
      this.blip(now, 784, 0.07, 0.14)
      this.blip(now + 0.07, 1046, 0.1, 0.12)
    }
    if (name === 'special') {
      this.burst(now, 0.1, 1800, 500, 0.3)
      this.blip(now, 659, 0.1, 0.18)
      this.blip(now + 0.08, 880, 0.12, 0.18)
      this.blip(now + 0.16, 1175, 0.18, 0.16)
    }
    if (name === 'cheer') {
      this.blip(now, 523, 0.12, 0.18)
      this.blip(now + 0.1, 659, 0.14, 0.2)
      this.blip(now + 0.2, 784, 0.2, 0.2)
    }
    if (name === 'snore') this.blip(now, 180, 0.35, 0.08, 'sine')
    if (name === 'win') {
      ;[523, 659, 784, 1046].forEach((freq, index) => this.blip(now + index * 0.12, freq, 0.22, 0.2))
    }
    if (name === 'boing') this.spring(now)
    if (name === 'chime') {
      this.blip(now, 523, 0.1, 0.16)
      this.blip(now + 0.08, 659, 0.12, 0.18)
      this.blip(now + 0.16, 880, 0.14, 0.2)
      this.blip(now + 0.26, 1175, 0.2, 0.18)
    }
    if (name === 'uhuh') {
      this.blip(now, 311, 0.14, 0.22, 'sine')
      this.blip(now + 0.18, 196, 0.2, 0.2, 'sine')
    }
    if (name === 'boop') this.blip(now, 392, 0.09, 0.12, 'sine')
    // Penguin ski: a soft hop whoosh, a snow crunch and a comic splash (temporary, not designed yet).
    if (name === 'whoosh') this.burst(now, 0.16 / pitch, 600 * pitch, 1700 * pitch, 0.22)
    if (name === 'crunch') this.burst(now, 0.08, 2400 * pitch, 900 * pitch, 0.16)
    if (name === 'splash') {
      this.burst(now, 0.5, 1300, 260, 0.5)
      this.burst(now + 0.06, 0.32, 3200, 1200, 0.2)
      this.blip(now + 0.02, 220, 0.12, 0.12, 'sine')
    }
    if (name === 'gold') {
      ;[659, 880, 1175, 1568].forEach((freq, index) => this.blip(now + index * 0.07, freq, 0.16, 0.16))
    }
  }

  speak(id: LineId) {
    this.say(LINES[id])
  }

  /** Speak a short made-up line, such as a balloon color. */
  say(text: string) {
    if (!this.voiceOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    if (!this.armed) {
      this.queued = text
      return
    }
    this.speakText(text)
  }

  private speakText(text: string) {
    if (!this.voiceOn || !('speechSynthesis' in window)) return
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = 'en-US'
    utter.rate = 0.94
    utter.pitch = 1.08
    utter.volume = Math.min(1, this.sfxVolume + 0.1)
    if (this.voice) utter.voice = this.voice
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utter)
  }

  cancelSpeech() {
    this.queued = null
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    try {
      const ctx = new Ctx()
      const sfx = ctx.createGain()
      const music = ctx.createGain()
      sfx.gain.value = this.sfxVolume
      music.gain.value = this.musicHeld ? 0 : this.musicVolume
      sfx.connect(ctx.destination)
      music.connect(ctx.destination)
      const length = Math.floor(ctx.sampleRate * 0.4)
      const noise = ctx.createBuffer(1, length, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
      this.ctx = ctx
      this.sfx = sfx
      this.music = music
      this.noise = noise
      return ctx
    } catch {
      return null
    }
  }

  private blip(when: number, freq: number, dur: number, gain: number, type: OscillatorType = 'triangle') {
    const ctx = this.ctx
    const bus = this.sfx
    if (!ctx || !bus) return
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, when)
    amp.gain.setValueAtTime(0.0001, when)
    amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), when + 0.02)
    amp.gain.exponentialRampToValueAtTime(0.0001, when + dur)
    osc.connect(amp)
    amp.connect(bus)
    osc.start(when)
    osc.stop(when + dur + 0.02)
  }

  /** A soft spring, never a buzzer. */
  private spring(when: number) {
    const ctx = this.ctx
    const bus = this.sfx
    if (!ctx || !bus) return
    const osc = ctx.createOscillator()
    const amp = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(340, when)
    osc.frequency.exponentialRampToValueAtTime(150, when + 0.32)
    amp.gain.setValueAtTime(0.0001, when)
    amp.gain.exponentialRampToValueAtTime(0.16, when + 0.03)
    amp.gain.exponentialRampToValueAtTime(0.0001, when + 0.36)
    osc.connect(amp)
    amp.connect(bus)
    osc.start(when)
    osc.stop(when + 0.4)
  }

  private burst(when: number, dur: number, from: number, to: number, gain: number) {
    const ctx = this.ctx
    const bus = this.sfx
    if (!ctx || !bus || !this.noise) return
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.6
    filter.frequency.setValueAtTime(from, when)
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, to), when + dur)
    const amp = ctx.createGain()
    amp.gain.setValueAtTime(gain, when)
    amp.gain.exponentialRampToValueAtTime(0.0001, when + dur)
    src.connect(filter)
    filter.connect(amp)
    amp.connect(bus)
    src.start(when)
    src.stop(when + dur + 0.02)
  }

  private schedule = () => {
    const ctx = this.ensure()
    if (!ctx || !this.music || !this.started) return
    const [freq, beats] = MELODY[this.step % MELODY.length] ?? [0, 1]
    const beat = 0.42
    if (freq > 0 && this.musicVolume > 0.001 && !this.musicHeld) {
      const osc = ctx.createOscillator()
      const amp = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.value = freq
      const now = ctx.currentTime
      amp.gain.setValueAtTime(0.0001, now)
      amp.gain.exponentialRampToValueAtTime(0.09, now + 0.03)
      amp.gain.exponentialRampToValueAtTime(0.0001, now + beats * beat * 0.92)
      osc.connect(amp)
      amp.connect(this.music)
      osc.start(now)
      osc.stop(now + beats * beat)
      if (this.step % 4 === 0) {
        const bass = ctx.createOscillator()
        const bassAmp = ctx.createGain()
        bass.type = 'sine'
        bass.frequency.value = 196
        bassAmp.gain.setValueAtTime(0.04, now)
        bassAmp.gain.exponentialRampToValueAtTime(0.0001, now + beat * 2)
        bass.connect(bassAmp)
        bassAmp.connect(this.music)
        bass.start(now)
        bass.stop(now + beat * 2)
      }
    }
    this.step++
    window.setTimeout(this.schedule, beats * beat * 1000)
  }
}
