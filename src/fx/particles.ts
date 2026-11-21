interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  size: number
  color: string
  rot: number
  spin: number
  gravity: number
  shape: 'circle' | 'rect' | 'star'
}

export class Particles {
  readonly canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D | null
  private bits: Bit[] = []
  private last = 0
  private running = false
  private wave = 0

  constructor() {
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'fx'
    this.canvas.setAttribute('aria-hidden', 'true')
    this.ctx = this.canvas.getContext('2d')
    this.resize()
    window.addEventListener('resize', this.resize)
  }

  clear() {
    this.bits = []
    this.wave += 1
    this.running = false
    this.ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight)
  }

  burst(x: number, y: number, color: string, count = 14, stars = false) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4
      const speed = 80 + Math.random() * 180
      this.bits.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0,
        max: 0.45 + Math.random() * 0.35,
        size: 4 + Math.random() * 7,
        color,
        rot: Math.random() * 6,
        spin: (Math.random() - 0.5) * 8,
        gravity: 420,
        shape: stars ? 'star' : i % 3 === 0 ? 'rect' : 'circle',
      })
    }
    this.kick()
  }

  confetti(reduced: boolean, light = false) {
    const colors = ['#ff6b93', '#ffd24a', '#7ad36a', '#7ecbff', '#b15cff', '#ff9a3c']
    const count = light ? (reduced ? 8 : 24) : reduced ? 18 : 70
    const width = window.innerWidth
    for (let i = 0; i < count; i++) {
      this.bits.push({
        x: Math.random() * width,
        y: -20 - Math.random() * 80,
        vx: (Math.random() - 0.5) * 80,
        vy: 80 + Math.random() * (reduced ? 40 : 220),
        life: 0,
        max: reduced ? 0.8 : 1.6 + Math.random(),
        size: 7 + Math.random() * 8,
        color: colors[i % colors.length] ?? '#fff',
        rot: Math.random() * 6,
        spin: reduced ? 0 : (Math.random() - 0.5) * 6,
        gravity: reduced ? 0 : 80,
        shape: i % 2 ? 'rect' : 'circle',
      })
    }
    this.kick()
  }

  private resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    this.canvas.width = Math.floor(window.innerWidth * dpr)
    this.canvas.height = Math.floor(window.innerHeight * dpr)
    this.canvas.style.width = `${window.innerWidth}px`
    this.canvas.style.height = `${window.innerHeight}px`
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  private kick() {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    requestAnimationFrame(this.frame)
  }

  private frame = (now: number) => {
    const wave = this.wave
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    if (wave !== this.wave) return
    const ctx = this.ctx
    if (!ctx) return
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    this.bits = this.bits.filter((bit) => bit.life < bit.max)
    for (const bit of this.bits) {
      bit.life += dt
      bit.vy += bit.gravity * dt
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      bit.rot += bit.spin * dt
      const fade = 1 - bit.life / bit.max
      ctx.save()
      ctx.translate(bit.x, bit.y)
      ctx.rotate(bit.rot)
      ctx.globalAlpha = Math.max(0, fade)
      ctx.fillStyle = bit.color
      if (bit.shape === 'rect') ctx.fillRect(-bit.size / 2, -bit.size / 4, bit.size, bit.size / 2)
      else if (bit.shape === 'star') fillStar(ctx, bit.size / 2)
      else {
        ctx.beginPath()
        ctx.arc(0, 0, bit.size / 2, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
    if (this.bits.length) requestAnimationFrame(this.frame)
    else this.running = false
  }
}

function fillStar(ctx: CanvasRenderingContext2D, radius: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * (Math.PI / 5)
    const r = i % 2 === 0 ? radius : radius * 0.42
    const x = Math.cos(angle) * r
    const y = Math.sin(angle) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
}
