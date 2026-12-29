import { createHelix, type Rung } from './helixRenderer'
import type { Pulse } from './pulse'

export type HelixFrame = {
  size: number
  time: number
  angle: number
  highlight: number
  light: number[]
  tilt: number
  pulse: Pulse | null
}

// GPU context creation and shader compilation can take hundreds of milliseconds
// on a cold browser. Leave the main thread free for navigation during startup.
let scene: ReturnType<typeof createHelix> = null
let size = 0
self.onmessage = ({ data }: MessageEvent<{ canvas: OffscreenCanvas; rungs: Rung[] } | HelixFrame>) => {
  if ('canvas' in data) {
    data.canvas.addEventListener('webglcontextlost', () => postMessage('unavailable'))
    scene = createHelix(data.canvas, data.rungs)
    if (!scene) postMessage('unavailable')
    return
  }
  if (!scene) return
  if (size !== data.size) {
    size = data.size
    scene.resize(size)
  }
  scene.draw(data.time, data.angle, data.tilt, data.pulse, data.highlight, data.light)
  postMessage('drawn')
}
postMessage('started')
