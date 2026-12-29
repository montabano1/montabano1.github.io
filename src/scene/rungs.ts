import { categories, sequences } from '../data/resume'

const names: Record<string, string> = {
  'experience-capital-one': 'Capital One',
  'experience-meta': 'Meta',
  'experience-earthcam': 'EarthCam',
  'craft-field': 'In the field',
  'craft-ai': 'AI agents',
  'craft-discovery': 'Discovery',
  'craft-teaching': 'Math & coaching',
  'contact-resume': 'Résumé',
  'contact-collaborate': 'Collaboration',
  'contact-signal': 'Contact',
}

// Weave the four categories together, one item per physical crossbar.
// Reading order within each color is also the order of the panel pager.
const groups = categories.map(({ id }) => sequences.filter((s) => s.categoryId === id))
const ordered = Array.from({ length: Math.max(...groups.map((g) => g.length)) }, (_, i) =>
  groups.flatMap((group) => group[i] ? [group[i]] : []),
).flat()

export const rungs = ordered.map(({ id, label, title, color, categoryId }, index) => ({
  id, label, color, categoryId, name: names[id] ?? title,
  height: 59 * (index - (ordered.length - 1) / 2),
}))

export const restingAngle = -1
export const restingTilt = .095

// The same orthographic camera and twist as the WebGL vertex shader.
// Keep a useful target even when the bar turns almost edge-on.
export function bridgeProjection(height: number, angle = restingAngle, tilt = restingTilt) {
  const a = .0077 * height + angle
  const x = Math.cos(a)
  const y = tilt * Math.sin(a)
  const extent = Math.hypot(x, y)
  // Use the front face on each half-turn. The sign of the depth tells
  // perspective which end of the inscription is nearer to the viewer.
  const depth = (x < 0 ? -1 : 1) * Math.sin(a)
  return {
    '--length': (extent * 39).toFixed(2) + 'cqw',
    '--yaw': Math.atan2(-depth, extent).toFixed(3) + 'rad',
    '--reveal': Math.min(1, Math.max(0, (extent - .39) * 6)).toFixed(2),
    '--slope': Math.atan2(x < 0 ? -y : y, Math.abs(x)).toFixed(3) + 'rad',
    // The readable face reverses when a bar passes edge-on. Ease the
    // inscription through that crossing without flipping the words.
    '--label-slope': Math.atan2(x * y, x * x + .065).toFixed(3) + 'rad',
    '--label-yaw': Math.atan2(-x * Math.sin(a), extent * extent + .16).toFixed(3) + 'rad',
  }
}

// Favor the selected item while keeping enough of every related bar in view
// for its label. A half turn covers both readable faces of each inscription.
export function readingAngle(current: typeof rungs[number]) {
  const related = rungs.filter((rung) => rung.categoryId === current.categoryId)
  let best = -1
  let angle = 0
  for (let degree = 0; degree < 180; degree++) {
    const turn = degree * Math.PI / 180
    const width = (item: typeof current) => Math.abs(Math.cos(.0077 * item.height + turn))
    const score = Math.min(.57, ...related.map(width)) + .32 * width(current)
    if (score > best) {
      angle = turn
      best = score
    }
  }
  return angle
}
