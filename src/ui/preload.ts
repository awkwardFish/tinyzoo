/**
 * Pictures loaded ahead and kept decoded for the session, so a screen can switch only when everything
 * it shows is ready, and coming back to a screen is instant. One Image per file, held here so the
 * decoded copy stays in memory.
 */
const images = new Map<string, Promise<void>>()
const held: HTMLImageElement[] = []

/** Fetch and decode a picture once per session (a broken one never holds a screen back). */
export function warmImage(src: string, priority: 'high' | 'low' | 'auto' = 'auto'): Promise<void> {
  let done = images.get(src)
  if (!done) {
    const img = new Image()
    img.decoding = 'async'
    img.fetchPriority = priority
    img.src = src
    held.push(img)
    done = img.decode().catch(() => undefined)
    images.set(src, done)
  }
  return done
}

export function warmImages(srcs: Iterable<string>, priority: 'high' | 'low' | 'auto' = 'auto'): Promise<void> {
  return Promise.all([...srcs].map((src) => warmImage(src, priority))).then(() => undefined)
}

/** Decode the pictures already placed in a part of the page (an <img> decodes on its own element). */
export function decodeIn(root: ParentNode): Promise<void> {
  const imgs = Array.from(root.querySelectorAll<HTMLImageElement>('img')).filter((img) => img.getAttribute('src') && !img.hidden)
  return Promise.all(imgs.map((img) => img.decode().catch(() => undefined))).then(() => undefined)
}

export const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

/** Whichever comes first: the work, or `ms` (a slow network never leaves a screen stuck). */
export function atMost<T>(work: Promise<T>, ms: number): Promise<T | void> {
  return Promise.race([work, pause(ms)])
}

/** Run `fn` when the page is idle (or soon after, on browsers without requestIdleCallback). */
export function whenIdle(fn: () => void, timeout = 1500): void {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => fn(), { timeout })
  else window.setTimeout(fn, 200)
}

/** The phone asked to save data: load only what is on screen, nothing ahead. */
export function saveData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return Boolean(connection?.saveData)
}
