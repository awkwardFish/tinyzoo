import { HELD } from '../../fx/rive.ts'
import type { BalloonColor, BalloonShape } from './logic.ts'

export const COLOR_HEX: Record<BalloonColor, string> = {
  red: '#ff4b5c',
  blue: '#3aa0ff',
  yellow: '#ffd23a',
  green: '#3dce5a',
  orange: '#ff8a2a',
  purple: '#b06bff',
  pink: '#ff8ab8',
}

function balloonBody(shape: BalloonShape): string {
  if (shape === 'heart') return 'M40 62C16 46 8 30 16 18c8-12 20-8 24 4 4-12 16-16 24-4 8 12 0 28-24 44z'
  if (shape === 'star') return 'M40 6l8.5 18 20 2.2-15 13.2 4.6 19.4L40 48.2 21.9 58.8l4.6-19.4L11.5 26.2 31.5 24z'
  if (shape === 'moon') return 'M18 36c0-16 12-28 28-28 6 0 11 1.4 15 4-12 5-19 16-19 28s7 23 19 28c-4 2.6-9 4-15 4-16 0-28-12-28-36z'
  if (shape === 'triangle') return 'M40 8 74 66H6z'
  return ''
}

/** Glossy balloon, tapered to a knot, with a soft curved string and no outline. */
export function balloonSvg(shape: BalloonShape, options?: { rainbow?: boolean; clip?: string }): string {
  const clip = options?.clip ?? `c${shape}`
  const round = shape === 'circle'
  const body = round
    ? 'M50 4C78 4 94 32 94 62C94 98 72 116 50 124C28 116 6 98 6 62C6 32 22 4 50 4Z'
    : balloonBody(shape)
  const bands = options?.rainbow
    ? `<g clip-path="url(#${clip})">
        <rect x="0" y="10" width="100" height="18" fill="#ff5a6a"/>
        <rect x="0" y="28" width="100" height="18" fill="#ff8a2a"/>
        <rect x="0" y="46" width="100" height="18" fill="#ffe14a"/>
        <rect x="0" y="64" width="100" height="18" fill="#3dce5a"/>
        <rect x="0" y="82" width="100" height="18" fill="#3aa0ff"/>
        <rect x="0" y="100" width="100" height="30" fill="#b06bff"/>
      </g>`
    : `<path d="${body}" fill="currentColor" clip-rule="evenodd"/>`
  const view = round ? '0 0 100 156' : '0 0 80 118'
  const string = round
    ? 'M50 126 Q 62 142 44 154'
    : 'M40 72 Q 50 92 34 110'
  const knot = round ? 'M44 118 L50 130 L56 118 Z' : 'M35 68 L40 78 L45 68 Z'
  const shine = round
    ? `<ellipse cx="34" cy="40" rx="14" ry="22" fill="url(#${clip}h)" transform="rotate(-18 34 40)"/>`
    : `<ellipse cx="30" cy="28" rx="10" ry="14" fill="url(#${clip}h)" transform="rotate(-18 30 28)"/>`
  return `<svg viewBox="${view}" overflow="visible" aria-hidden="true">
    <defs>
      <clipPath id="${clip}"><path d="${body}" clip-rule="evenodd"/></clipPath>
      <linearGradient id="${clip}s" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".5"/>
        <stop offset=".4" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#000" stop-opacity=".18"/>
      </linearGradient>
      <radialGradient id="${clip}h" cx="30%" cy="28%" r="46%">
        <stop offset="0" stop-color="#fff" stop-opacity=".95"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <path class="twine" d="${string}" fill="none" stroke="#8a6244" stroke-width="2.2" stroke-linecap="round"/>
    ${bands}
    <path d="${body}" fill="url(#${clip}s)" clip-rule="evenodd"/>
    ${shine}
    <path d="${knot}" fill="#c4843a"/>
  </svg>`
}

/** Where the knot sits inside a balloonSvg viewBox, so a string can be drawn to it. */
function knotIn(shape: BalloonShape): { w: number; h: number; x: number; y: number } {
  return shape === 'circle' ? { w: 100, h: 156, x: 50, y: 130 } : { w: 80, h: 118, x: 40, y: 78 }
}

async function svgImage(markup: string, color: string): Promise<HTMLImageElement> {
  const svg = markup
    .replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" style="color:${color}" `)
    // The knot string is drawn on the canvas as one line into the fist, not the loose curl.
    .replace(/<path class="twine"[^>]*\/>/, '')
  const image = new Image()
  image.decoding = 'async'
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  return image
}

export interface HeldArt {
  shape: BalloonShape
  color: string
  rainbow?: boolean
  glow?: string | null
  /** More than one fans out as a bunch (finale). */
  count?: number
  /** Draw even a single balloon at bunch size (the finale's flying bunch). */
  bunch?: boolean
  /** v4 Fly up!: one colour per balloon of the bunch (otherwise every balloon is `color`). */
  colors?: string[]
}

/** Size of the held balloon in Rive artboard px (the rig's head is ~830 px wide with ears). */
export const HELD_SIZE = { body: 500, reach: 640 }

/**
 * Draw the balloon (or bunch) the monkey holds, as the replacement for `balloon_img` in monkey.riv.
 * Coordinates are artboard px. The fist sits at a fixed point relative to the canvas centre (HELD).
 * Since monkey.riv v3 the rig keeps this image upright (HELD.heldTilt is 0), so the string goes
 * straight up from the fist to the knot and the balloon floats above it.
 */
export async function paintHeld(art: HeldArt): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  // The image is centred on its pivot, so it must extend equally around the centre.
  const W = 1700
  const H = 2400
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  if (!g) return canvas
  const fistX = W / 2 + HELD.fistFromCentre[0]
  const fistY = H / 2 + HELD.fistFromCentre[1]
  g.translate(fistX, fistY)
  g.rotate((-HELD.heldTilt * Math.PI) / 180)
  const count = Math.max(1, art.count ?? 1)
  const shape = art.shape
  const image = await svgImage(balloonSvg(shape, { rainbow: art.rainbow, clip: 'held' }), art.color)
  const images = art.colors ? await Promise.all(art.colors.map((c) => svgImage(balloonSvg(shape, { clip: 'held' }), c))) : null
  const knot = knotIn(shape)
  const body = count > 1 || art.bunch ? HELD_SIZE.body * 0.5 : HELD_SIZE.body
  const scale = body / (knot.w * 0.88)
  // A bunch is a tight upright cluster fanned evenly about the string line (no lean since v3).
  const spread = count > 1 ? Math.min(20, 6 + count * 1.6) : 0
  const lean = 0
  for (let i = 0; i < count; i++) {
    const f = count === 1 ? 0 : i / (count - 1) - 0.5
    const angle = ((lean + f * spread * 2) * Math.PI) / 180
    const reach = HELD_SIZE.reach * (count > 1 ? 0.86 + (i % 3) * 0.07 : art.bunch ? 0.93 : 1)
    const kx = Math.sin(angle) * reach
    const ky = -Math.cos(angle) * reach
    g.save()
    g.strokeStyle = '#7a4a28'
    g.lineWidth = 9
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(kx, ky)
    g.stroke()
    g.restore()
    g.save()
    const dw = knot.w * scale
    const dh = knot.h * scale
    if (art.glow) {
      g.shadowColor = art.glow
      g.shadowBlur = 46
    }
    g.drawImage(images ? images[i % images.length]! : image, kx - knot.x * scale, ky - knot.y * scale, dw, dh)
    g.restore()
  }
  return canvas
}
