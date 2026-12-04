/**
 * Dev-only labels (GENERATOR_SPEC.md §13). Never part of the real game:
 *   - on by default in `npm run dev`, off by default in a production build;
 *   - `?labels=1` turns them on (and remembers it on this device, so a home-screen preview keeps them),
 *     `?labels=0` turns them off (and forgets it).
 * While labels are on, two more test-only switches work: `?skiFrom=R1` starts just before that labelled
 * thing, and `?skiSpeed=120` sets the speed he starts with (for example, to try a slow ramp approach).
 */
import type { Course } from './course.ts'

export const LABELS_KEY = 'tinyzoo-penguin-ski-labels'

export interface LabelsChoice {
  on: boolean
  /** What to remember on this device: '1', '0' (forget), or nothing to change. */
  store: '1' | '0' | null
}

export function labelsChoice(search: string, dev: boolean, stored: string | null): LabelsChoice {
  const asked = new URLSearchParams(search).get('labels')
  if (asked === '1' || asked === 'on' || asked === 'true') return { on: true, store: '1' }
  if (asked === '0' || asked === 'off' || asked === 'false') return { on: false, store: '0' }
  if (stored === '1') return { on: true, store: null }
  return { on: dev, store: null }
}

/** `?skiFrom=<id>&skiSpeed=<pt/s>`: where and how fast to start (labels on only). */
export function devStart(search: string, course: Course): { x: number; speed: number } | undefined {
  const params = new URLSearchParams(search)
  const from = params.get('skiFrom')
  const speed = Number(params.get('skiSpeed'))
  if (!from && !speed) return undefined
  const item = course.labels.find((l) => l.id.toLowerCase() === from?.toLowerCase())
  // A slope piece: its start. An obstacle or wall: 400 pt before it. The ramp or sea: right before the
  // ramp, so the speed given is the speed he reaches the lip with. The finish gate: on the far ice just
  // past the sea.
  let x = 0
  if (item?.id.startsWith('S')) x = item.x
  else if (item?.id.startsWith('R') || item?.id.startsWith('G')) x = course.ramp.start - 30
  else if (item?.id.startsWith('F')) x = course.gap.end + 10
  else if (item) x = Math.max(0, item.x - 400)
  return { x, speed: speed > 0 ? speed : 160 }
}
