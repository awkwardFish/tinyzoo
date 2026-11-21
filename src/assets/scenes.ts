import elephant from './backgrounds/elephant.webp'
import hub from './backgrounds/hub.webp'
import monkey from './backgrounds/monkey.webp'

export const SCENE_SRC = {
  hub,
  elephant,
  monkey,
}

export function preloadScenes() {
  for (const src of Object.values(SCENE_SRC)) {
    const image = new Image()
    image.decoding = 'sync'
    image.src = src
  }
}
