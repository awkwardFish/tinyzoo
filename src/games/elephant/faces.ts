import type { FaceId } from './logic.ts'

function wrap(uid: string, body: string, clay: [string, string, string]): string {
  const defs = `<defs><radialGradient id="g-${uid}" cx="34%" cy="28%" r="74%"><stop offset="0" stop-color="${clay[0]}"/><stop offset="0.52" stop-color="${clay[1]}"/><stop offset="1" stop-color="${clay[2]}"/></radialGradient></defs>`
  return `<svg viewBox="0 0 120 120" aria-hidden="true" data-face="${uid}">${defs}${body}</svg>`
}

const shine = `<ellipse cx="46" cy="52" rx="12" ry="8" fill="#fff" opacity=".45"/>`
const fill = (uid: string) => `url(#g-${uid})`

export function faceSvg(face: FaceId, uid: string): string {
  switch (face) {
    case 'apple':
      return wrap(
        uid,
        `<ellipse cx="60" cy="70" rx="34" ry="32" fill="${fill(uid)}"/>${shine}
         <path d="M60 42c2-16 18-16 16-4" fill="none" stroke="#3d9a45" stroke-width="5" stroke-linecap="round"/>
         <ellipse cx="78" cy="34" rx="12" ry="7" fill="#6ed36a" transform="rotate(-28 78 34)"/>`,
        ['#ffd0d4', '#ef4454', '#c81d38'],
      )
    case 'banana':
      return wrap(
        uid,
        `<path d="M34 34c-6 22 0 42 16 58 8 6 14 2 10-8-8-16-6-36 2-54 4-8-10-12-16-4z" fill="${fill(uid)}"/>
         <path d="M40 40c-2 16 2 30 10 44" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>
         <ellipse cx="34" cy="32" rx="7" ry="5" fill="#c4843a"/><ellipse cx="64" cy="94" rx="8" ry="5" fill="#d4923a"/>`,
        ['#fff7c4', '#ffe14a', '#e39a14'],
      )
    case 'orange':
      return wrap(
        uid,
        `<circle cx="60" cy="66" r="34" fill="${fill(uid)}"/>${shine}
         <ellipse cx="74" cy="32" rx="12" ry="7" fill="#6ed36a" transform="rotate(20 74 32)"/>
         <circle cx="48" cy="58" r="3" fill="#fff" opacity=".4"/><circle cx="66" cy="70" r="3" fill="#fff" opacity=".3"/>`,
        ['#ffe0a8', '#ff9a2e', '#e06a10'],
      )
    case 'grapes':
      return wrap(
        uid,
        `<circle cx="48" cy="58" r="14" fill="${fill(uid)}"/><circle cx="70" cy="58" r="14" fill="${fill(uid)}"/>
         <circle cx="58" cy="74" r="14" fill="${fill(uid)}"/><circle cx="46" cy="86" r="13" fill="${fill(uid)}"/>
         <circle cx="68" cy="86" r="13" fill="${fill(uid)}"/><ellipse cx="58" cy="66" rx="8" ry="5" fill="#fff" opacity=".35"/>
         <path d="M58 44c6-14 18-12 16-2" fill="none" stroke="#3d9a45" stroke-width="5" stroke-linecap="round"/>
         <ellipse cx="78" cy="34" rx="11" ry="6" fill="#6ed36a" transform="rotate(24 78 34)"/>`,
        ['#e4c6ff', '#8d4ad4', '#5c28a8'],
      )
    case 'pear':
      return wrap(
        uid,
        `<ellipse cx="60" cy="78" rx="28" ry="26" fill="${fill(uid)}"/><ellipse cx="60" cy="52" rx="18" ry="20" fill="${fill(uid)}"/>
         <ellipse cx="50" cy="58" rx="8" ry="6" fill="#fff" opacity=".4"/>
         <path d="M60 34c2-12 12-14 12-4" fill="none" stroke="#8a5a32" stroke-width="5" stroke-linecap="round"/>`,
        ['#f4ffc4', '#c8ee6a', '#7fb83a'],
      )
    case 'flower':
      return wrap(
        uid,
        `<g fill="${fill(uid)}">
           <circle cx="60" cy="34" r="16"/><circle cx="86" cy="54" r="16"/><circle cx="76" cy="84" r="16"/>
           <circle cx="44" cy="84" r="16"/><circle cx="34" cy="54" r="16"/>
         </g>
         <circle cx="60" cy="62" r="16" fill="#ffd24a"/><circle cx="54" cy="56" r="5" fill="#fff" opacity=".6"/>`,
        ['#ffd0e4', '#ff7eaa', '#e04a84'],
      )
    case 'fish':
      return wrap(
        uid,
        `<ellipse cx="58" cy="64" rx="34" ry="22" fill="${fill(uid)}"/>
         <path d="M90 64l22-16v32z" fill="#3b93db"/>
         <circle cx="42" cy="60" r="6" fill="#fff"/><circle cx="43" cy="60" r="3" fill="#243044"/>
         <path d="M34 72c6 6 14 6 20 0" fill="none" stroke="#1d6eae" stroke-width="3" stroke-linecap="round"/>
         <ellipse cx="48" cy="54" rx="8" ry="4" fill="#fff" opacity=".4"/>`,
        ['#d4f2ff', '#4aa8ef', '#1d6eae'],
      )
    case 'star':
      return wrap(
        uid,
        `<path d="M60 12l12 26 28 3-21 18 6 28-25-15-25 15 6-28-21-18 28-3z" fill="${fill(uid)}"/>
         <ellipse cx="50" cy="46" rx="8" ry="5" fill="#fff" opacity=".5"/>
         <circle cx="50" cy="58" r="3" fill="#6a4632"/><circle cx="70" cy="58" r="3" fill="#6a4632"/>
         <path d="M52 70c5 6 12 6 17 0" fill="none" stroke="#6a4632" stroke-width="3" stroke-linecap="round"/>`,
        ['#fff6c4', '#ffd24a', '#e09818'],
      )
  }
}

export const pawSvg = `<svg viewBox="0 0 80 80" aria-hidden="true">
  <ellipse cx="40" cy="52" rx="18" ry="14" fill="#fff" stroke="#21753a" stroke-width="3"/>
  <circle cx="20" cy="30" r="8" fill="#fff" stroke="#21753a" stroke-width="3"/>
  <circle cx="34" cy="20" r="8" fill="#fff" stroke="#21753a" stroke-width="3"/>
  <circle cx="52" cy="22" r="8" fill="#fff" stroke="#21753a" stroke-width="3"/>
  <circle cx="64" cy="36" r="7" fill="#fff" stroke="#21753a" stroke-width="3"/>
</svg>`
