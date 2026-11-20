import { CHARACTER_SRC } from '../assets/characters.ts'
import type { AppContext } from '../app.ts'
import { iconPlay } from '../ui/icons.ts'
import { createSun } from '../ui/hold.ts'
import { idleWatch } from '../ui/hand.ts'

const scenery = `
<svg class="scenery" viewBox="0 0 400 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b6e87a"/>
      <stop offset="1" stop-color="#63c24c"/>
    </linearGradient>
  </defs>
  <ellipse cx="80" cy="250" rx="160" ry="70" fill="#9ed96a"/>
  <ellipse cx="300" cy="240" rx="180" ry="80" fill="#8ed15f"/>
  <rect x="0" y="300" width="400" height="260" fill="url(#hill)"/>
  <g fill="#e7c07a" stroke="#c99455" stroke-width="6" stroke-linecap="round">
    <path d="M20 318h360"/>
    <path d="M20 344h360"/>
  </g>
  <g fill="#d7a15e">
    <rect x="36" y="300" width="10" height="58" rx="5"/>
    <rect x="110" y="300" width="10" height="58" rx="5"/>
    <rect x="190" y="300" width="10" height="58" rx="5"/>
    <rect x="270" y="300" width="10" height="58" rx="5"/>
    <rect x="346" y="300" width="10" height="58" rx="5"/>
  </g>
  <g transform="translate(318,210)">
    <rect x="-12" y="36" width="24" height="78" rx="12" fill="#d08a45"/>
    <circle cx="-28" cy="30" r="36" fill="#3eaf52"/>
    <circle cx="30" cy="26" r="34" fill="#2f9a44"/>
    <circle cx="0" cy="4" r="40" fill="#63d06a"/>
    <circle cx="-8" cy="-8" r="14" fill="#8ee08a" opacity=".7"/>
  </g>
  <g class="path-stones" fill="#f3e2b8" stroke="#e4d0a2" stroke-width="2">
    <ellipse cx="200" cy="470" rx="28" ry="16"/>
    <ellipse cx="186" cy="430" rx="24" ry="14"/>
    <ellipse cx="214" cy="392" rx="22" ry="13"/>
    <ellipse cx="198" cy="356" rx="20" ry="12"/>
  </g>
  <g>
    <g transform="translate(36,500)" fill="#ff7eaa"><circle cx="0" cy="0" r="10"/><circle cx="14" cy="-6" r="10"/><circle cx="8" cy="12" r="10"/><circle cx="8" cy="2" r="6" fill="#ffe27a"/></g>
    <g transform="translate(78,530)" fill="#ffe14a"><circle cx="0" cy="0" r="9"/><circle cx="12" cy="4" r="9"/><circle cx="4" cy="12" r="9"/><circle cx="6" cy="5" r="5" fill="#fff"/></g>
    <g transform="translate(330,520)" fill="#ff9a3c"><circle cx="0" cy="0" r="10"/><circle cx="-12" cy="6" r="10"/><circle cx="4" cy="14" r="10"/><circle cx="-2" cy="6" r="6" fill="#fff3c4"/></g>
    <g transform="translate(368,490)" fill="#c9a6ff"><circle cx="0" cy="0" r="9"/><circle cx="-10" cy="8" r="9"/><circle cx="8" cy="10" r="9"/><circle cx="0" cy="6" r="5" fill="#fff"/></g>
  </g>
</svg>`

export function mountTitle(screen: HTMLElement, ctx: AppContext): () => void {
  screen.classList.add('title')
  screen.dataset.screen = 'title'
  screen.innerHTML = `
    <div class="sky"></div>
    <div class="cloud puff a"></div>
    <div class="cloud puff b"></div>
    ${scenery}
    <div class="logo-wrap">
      <div class="cloud-badge">
        <svg class="leaves" viewBox="0 0 80 36" aria-hidden="true">
          <ellipse cx="28" cy="20" rx="16" ry="8" fill="#6ed36a" transform="rotate(-30 28 20)"/>
          <ellipse cx="52" cy="18" rx="16" ry="8" fill="#8ee08a" transform="rotate(28 52 18)"/>
        </svg>
        <div class="word" aria-hidden="true">
          <span class="ch" style="--c:#b15cff;--r:-3deg">t</span>
          <span class="ch" style="--c:#ff62a8;--r:2deg">i</span>
          <span class="ch" style="--c:#ffcf4a;--r:-1deg">n</span>
          <span class="ch" style="--c:#62c85a;--r:3deg">y</span>
          <span class="ch z" style="--c:#f0943a;--r:-2deg">Z<i class="mini-heart"></i></span>
          <span class="ch" style="--c:#d4884a;--r:2deg">o</span>
          <span class="ch" style="--c:#c46b32;--r:-2deg">o</span>
        </div>
      </div>
    </div>
    <div class="heroes">
      <img class="buddy" alt="" src="${CHARACTER_SRC.elephant}" style="animation-delay:0s"/>
      <img class="buddy" alt="" src="${CHARACTER_SRC.penguin}" style="animation-delay:.2s"/>
      <img class="buddy" alt="" src="${CHARACTER_SRC.lion}" style="animation-delay:.4s"/>
    </div>
    <div class="play-slot">
      <button type="button" class="play" aria-label="Play">${iconPlay}</button>
    </div>
  `
  const sun = createSun('Grown-up settings. Press and hold.', () => ctx.openSettings())
  screen.append(sun)
  const play = screen.querySelector<HTMLButtonElement>('.play')!
  play.addEventListener('click', () => {
    ctx.audio.unlock()
    ctx.audio.play('ui')
    const rect = play.getBoundingClientRect()
    ctx.particles.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, '#fff', 18)
    ctx.go({ name: 'hub' })
  })
  ctx.speak('welcome')
  const stopIdle = idleWatch(
    ctx.hand,
    () => play,
    () => ctx.speak('welcome'),
    5000,
  )
  return () => stopIdle()
}
