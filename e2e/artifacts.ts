import { mkdirSync } from 'node:fs'

/** Where specs write their screenshots and films. Override with E2E_ARTIFACTS on machines without /opt/cursor. */
export const ARTIFACTS = process.env.E2E_ARTIFACTS ?? '/opt/cursor/artifacts'
try {
  mkdirSync(ARTIFACTS, { recursive: true })
} catch {
  /* the spec reports the write error itself */
}
