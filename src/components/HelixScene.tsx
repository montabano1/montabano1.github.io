import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { HelixFrame } from '../scene/helix.worker'
import { projectPulse, type Pulse } from '../scene/pulse'
import { track } from '../analytics'
import { HelixItems } from './HelixItems'
import { bridgeProjection, readingAngle, restingAngle, restingTilt, rungs } from '../scene/rungs'

export type HelixProps = { reducedMotion: boolean; covered: boolean; sequence?: string; tint?: string }

// Additive light quickly turns pastel colors white. Mix the pigments in
// linear light, with a separate strength so a fade never passes through black.
function pigment(hex: string) {
  return [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2)
}

function followPulse(row: HTMLElement, index: number, pulse: Pulse | null) {
  const energy = pulse?.offsets[3 * index + 2] ?? 0
  if (!pulse || energy < .001) {
    if (row.style.translate) {
      row.style.removeProperty('translate')
      row.style.removeProperty('--pulse')
    }
    return
  }
  // Scene coordinates span 1000 units across the enclosing square. Move
  // the anchor itself so the label, focus ring and hit target stay together.
  const dx = (pulse.offsets[3 * index] / 10).toFixed(3)
  const dy = (pulse.offsets[3 * index + 1] / 10).toFixed(3)
  row.style.translate = `calc(-50% + ${dx}cqw) calc(-50% + ${dy}cqw)`
  row.style.setProperty('--pulse', energy.toFixed(3))
}

export function HelixScene({ reducedMotion, covered, sequence, tint }: HelixProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const controls = useRef({ paused: reducedMotion, covered, angle: restingAngle, target: restingAngle, time: 0, accent: -5, height: 9999, hover: 9999, pigment: null as number[] | null, wake: () => {} })
  const [paused, setPaused] = useState(reducedMotion)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [hovered, setHovered] = useState<string>()
  const color = hovered ?? tint

  useEffect(() => setPaused(reducedMotion), [reducedMotion])
  useEffect(() => {
    const state = controls.current
    state.pigment = color ? pigment(color) : null
    state.wake()
  }, [color])
  useEffect(() => {
    const state = controls.current
    const highlight = (event: Event) => {
      const row = (event.target as Element | null)?.closest?.<HTMLElement>('[data-rung]')
      const height = Number(row?.dataset.rung ?? 9999)
      if (height === state.hover) return
      state.hover = height
      setHovered(rungs.find(rung => rung.height === height)?.color)
      state.wake()
    }
    document.addEventListener('pointerover', highlight)
    document.addEventListener('focusin', highlight)
    return () => {
      document.removeEventListener('pointerover', highlight)
      document.removeEventListener('focusin', highlight)
    }
  }, [])
  useEffect(() => {
    const state = controls.current
    state.paused = paused
    // The helix stays visible alongside wide panels.
    const layout = matchMedia('(max-width: 900px), (max-height: 520px)')
    const updateVisibility = () => {
      state.covered = covered || (!!sequence && layout.matches)
      state.wake()
    }
    layout.addEventListener('change', updateVisibility)
    updateVisibility()
    const current = rungs.find((item) => item.id === sequence)
    state.height = current?.height ?? 9999
    if (current) state.target = readingAngle(current)
    state.hover = 9999
    setHovered(undefined)
    state.accent = sequence && !paused ? state.time : -5
    return () => layout.removeEventListener('change', updateVisibility)
  }, [paused, covered, sequence])

  // Keep the poster when motion is reduced unless the visitor opts in.
  const enabled = !failed && (ready || !paused)
  useEffect(() => {
    const surface = canvas.current
    if (!surface || !enabled) return
    if (!surface.transferControlToOffscreen || !window.OffscreenCanvas || !window.WebGLRenderingContext) {
      setFailed(true)
      return
    }
    let worker: Worker
    try {
      worker = new Worker(new URL('../scene/helix.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      setFailed(true)
      return
    }
    const host = surface.parentElement!
    const state = controls.current
    const wave = { x: 0, y: 0, start: -5 }
    const light = [0, 0, 0, 0]
    let visible = true
    let size = 0
    let busy = true
    let firstFrame = true
    let pending = false
    let submitted: HelixFrame | null = null
    let rows: HTMLElement[] = []
    let previousAngle = Infinity
    let previousHeight = Infinity
    let previousTilt = Infinity
    let pulsing = false
    function alignRows({ angle, tilt, pulse }: HelixFrame) {
      if (state.height !== previousHeight || !rows[0]?.isConnected) {
        if (pulsing) rows.forEach((row, index) => followPulse(row, index, null))
        previousHeight = state.height
        rows = Array.from(document.querySelectorAll<HTMLElement>(state.height === 9999
          ? '.hero [data-rung]' : '.dna-story [data-rung]'))
        previousAngle = Infinity
      }
      if (Math.abs(angle - previousAngle) > .003 || Math.abs(tilt - previousTilt) > .004) {
        previousAngle = angle
        previousTilt = tilt
        for (const row of rows) {
          const projection = bridgeProjection(Number(row.dataset.rung), angle, tilt)
          for (const [key, value] of Object.entries(projection)) row.style.setProperty(key, value)
        }
      }
      if (pulse || pulsing) {
        rows.forEach((row, index) => followPulse(row, index, pulse))
        pulsing = !!pulse
      }
    }
    // Never queue a backlog of frames on a slower GPU.
    function draw() {
      if (busy) {
        pending = true
        return
      }
      const origin = state.time - state.accent < 1.5 ? { x: 0, y: 0, start: state.accent } : wave
      const pulse = state.paused ? null : projectPulse(rungs, origin, state.time)
      const highlight = state.hover === 9999 ? state.height : state.hover
      const angle = state.angle + x * .08
      const tilt = restingTilt + y * .01
      submitted = { size, time: state.time, angle, tilt, pulse, highlight, light }
      busy = true
      pending = false
      worker.postMessage(submitted)
    }
    let frame = 0
    let last = 0
    let x = 0, y = 0, targetX = 0, targetY = 0
    let grab: number | null = null
    let rotated = false
    let previous = 0, velocity = 0

    function wake() {
      if (!frame && visible && !document.hidden && !state.covered) frame = requestAnimationFrame(animate)
    }
    function animate(now: number) {
      frame = 0
      if (!visible || state.covered) return
      const dt = Math.min(.05, (now - last) / 1000)
      last = now
      const mix = state.paused ? 1 : 1 - Math.exp(-dt * 10)
      if (state.pigment) {
        const weight = light[3] < .01 ? 1 : mix
        for (let i = 0; i < 3; i++) light[i] += (state.pigment[i] - light[i]) * weight
      }
      light[3] += ((state.pigment ? 1 : 0) - light[3]) * mix
      if (!state.paused) {
        state.time += dt
        const exploring = state.height === 9999
        x += ((exploring ? targetX : 0) - x) * (1 - Math.exp(-dt * 5))
        y += ((exploring ? targetY : 0) - y) * (1 - Math.exp(-dt * 5))
        if (grab === null) {
          if (state.height !== 9999) {
            const target = state.target
            const turns = Math.round((state.angle - target) / Math.PI)
            state.angle += (target + turns * Math.PI - state.angle) * (1 - Math.exp(-dt * 5))
          } else if (state.hover === 9999) {
            state.angle += (.14 + velocity) * dt
          }
          velocity *= Math.exp(-dt * 3.8)
        }
      }
      draw()
      if (!state.paused) wake()
    }
    const resize = () => {
      const density = Math.min(2, Math.max(1.35, window.devicePixelRatio))
      // Quantize the backing store to avoid reallocating on every step
      // of the CSS camera move into the reading layout.
      size = Math.min(1800, Math.ceil(surface.clientWidth * density / 128) * 128)
      draw()
    }
    const start = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return
      if (!state.paused && event.target === surface) {
        wave.start = state.time
        wave.x = (event.offsetX / surface.clientWidth - .5) * 1000
        wave.y = (event.offsetY / surface.clientHeight - .5) * 1000
      }
      grab = event.pointerId
      rotated = false
      previous = event.clientX
      velocity = 0
    }
    const move = (event: PointerEvent) => {
      if (grab === event.pointerId) {
        // Let a tap follow its link. A deliberate drag captures the pointer
        // on the canvas even when the gesture began on the text of a rung.
        if (!surface.hasPointerCapture(event.pointerId)) {
          if (Math.abs(event.clientX - previous) < 6) return
          surface.setPointerCapture(event.pointerId)
        }
        if (!rotated) {
          rotated = true
          setDragging(true)
          track('dna_rotate', { method: event.pointerType || 'pointer' })
        }
        const diff = (event.clientX - previous) * .012
        previous = event.clientX
        state.angle += diff
        velocity = state.paused ? 0 : Math.max(-5, Math.min(5, diff * 36))
        wake()
      } else if (event.pointerType === 'mouse') {
        targetX = event.clientX / innerWidth * 2 - 1
        targetY = event.clientY / innerHeight * 2 - 1
      }
    }
    const finish = (event: PointerEvent) => {
      if (grab !== event.pointerId) return
      grab = null
      setDragging(false)
    }
    const lost = () => {
      visible = false
      setFailed(true)
      setReady(false)
      for (const row of document.querySelectorAll<HTMLElement>('[data-rung]')) {
        followPulse(row, 0, null)
        const projection = bridgeProjection(Number(row.dataset.rung))
        for (const [key, value] of Object.entries(projection)) row.style.setProperty(key, value)
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      wake()
    })
    observer.observe(surface)
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(surface)
    worker.onerror = lost
    worker.onmessage = ({ data }) => {
      if (data === 'unavailable') return lost()
      if (data === 'started') {
        // Transfer only after the worker has loaded. A StrictMode probe may
        // have unmounted this effect before its first frame.
        try {
          const offscreen = surface.transferControlToOffscreen()
          worker.postMessage({ canvas: offscreen, rungs }, [offscreen])
        } catch {
          return lost()
        }
      } else if (submitted) {
        // Follow the frame the worker actually drew, even if it skipped
        // steps while the tab or GPU was busy.
        alignRows(submitted)
        if (firstFrame) {
          firstFrame = false
          setReady(true)
        }
      }
      busy = false
      if (pending) draw()
    }
    host.addEventListener('pointerdown', start)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('visibilitychange', wake)
    state.wake = wake
    resize()
    wake()
    return () => {
      cancelAnimationFrame(frame)
      state.wake = () => {}
      worker.onmessage = null
      worker.onerror = null
      host.removeEventListener('pointerdown', start)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      window.removeEventListener('pointermove', move)
      document.removeEventListener('visibilitychange', wake)
      observer.disconnect()
      resizeObserver.disconnect()
      worker.terminate()
    }
  }, [enabled])

  return (
    <div className="artwork">
      <div className={`molecular-canvas ${ready ? 'is-ready' : ''} ${dragging ? 'is-grabbed' : ''}`}
        style={{ '--strand-tint': color } as CSSProperties}>
        <div className="helix-placeholder" aria-hidden="true">
          {!ready && color && <div className="strand-tint" />}
        </div>
        <canvas ref={canvas} aria-hidden="true" />
        <HelixItems />
      </div>
      <div className="scene-tools">
        <span>
          {ready && <svg viewBox="0 0 32 16" width="32" height="16" fill="none" stroke="currentColor" aria-hidden="true">
            <path d="m6 4-4 4 4 4m-4-4h9m15-4 4 4-4 4m4-4h-9"/><circle cx="16" cy="8" r="2" fill="currentColor"/>
          </svg>}
          {dragging ? 'Rotating' : <>{ready && <b>Drag to rotate</b>} Select a rung</>}
        </span>
        {!failed && (ready || paused) && <button type="button" onClick={() => {
          track(paused ? 'dna_play' : 'dna_pause')
          setPaused(!paused)
        }}
          aria-label={paused ? 'Play helix animation' : 'Pause helix animation'}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="currentColor">
            <path d={paused ? 'M5 3 17 10 5 17Z' : 'M5 4h3v12H5zM12 4h3v12h-3z'}/>
          </svg>
        </button>}
      </div>
    </div>
  )
}
