export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function watchReducedMotion(onChange: (reduced: boolean) => void): () => void {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  const handler = () => onChange(media.matches)
  media.addEventListener('change', handler)
  return () => media.removeEventListener('change', handler)
}
