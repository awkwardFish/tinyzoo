import beach from './backgrounds/beach.webp'
import beachLand from './backgrounds/beach-land.webp'
import candy from './backgrounds/candy.webp'
import candyLand from './backgrounds/candy-land.webp'
import elephant from './backgrounds/elephant.webp'
import hub from './backgrounds/hub.webp'
import hubLand from './backgrounds/hub-land.webp'
import monkey from './backgrounds/monkey.webp'
import monkeyLand from './backgrounds/monkey-land.webp'
import night from './backgrounds/night.webp'
import nightLand from './backgrounds/night-land.webp'
import snow from './backgrounds/snow.webp'
import snowLand from './backgrounds/snow-land.webp'

export const SCENE_SRC = {
  hub,
  hubLand,
  elephant,
  monkey,
  monkeyLand,
  beach,
  beachLand,
  night,
  nightLand,
  snow,
  snowLand,
  candy,
  candyLand,
}

export function preloadScenes() {
  for (const src of Object.values(SCENE_SRC)) {
    const image = new Image()
    image.decoding = 'sync'
    image.src = src
  }
}
