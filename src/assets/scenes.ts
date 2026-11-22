import elephant from './backgrounds/elephant.webp'
import hub from './backgrounds/hub.webp'
import hubLand from './backgrounds/hub-land.webp'
import monkey from './backgrounds/monkey.webp'
import monkeyLand from './backgrounds/monkey-land.webp'

export const SCENE_SRC = {
  hub,
  hubLand,
  elephant,
  monkey,
  monkeyLand,
}

export function preloadScenes() {
  for (const src of Object.values(SCENE_SRC)) {
    const image = new Image()
    image.decoding = 'sync'
    image.src = src
  }
}
