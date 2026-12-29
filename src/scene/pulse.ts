// A wave travels in the same 1000-unit square as the projected helix.
// Each group of three floats is the displacement and light at one inscription.
export type Pulse = {
  x: number
  y: number
  radius: number
  strength: number
  offsets: Float32Array
}

export const waveWidth = .021
export const waveTravel = 20

export function projectPulse(
  rungs: { height: number }[], origin: { x: number; y: number; start: number }, time: number,
): Pulse | null {
  const age = time - origin.start
  const strength = 1 - age * .7
  if (strength <= 0) return null
  const { x, y } = origin
  const radius = age * 510
  const offsets = new Float32Array(rungs.length * 3)
  rungs.forEach(({ height }, index) => {
    // At the middle of a bar the radius is zero, so its projected position
    // depends only on height, even when the camera turns.
    const dx = -.524 * height - x
    const dy = .852 * height - y
    const distance = Math.hypot(dx, dy)
    const delta = (distance - radius) * waveWidth
    const energy = Math.exp(-delta * delta) * strength
    const displacement = waveTravel * energy / Math.max(1, distance)
    offsets[index * 3] = dx * displacement
    offsets[index * 3 + 1] = dy * displacement
    offsets[index * 3 + 2] = energy
  })
  return { x, y, radius, strength, offsets }
}
