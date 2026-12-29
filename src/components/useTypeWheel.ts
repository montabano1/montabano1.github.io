import { useLayoutEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react'

// Keep the dial unbounded until paint. Each card wraps behind the cylinder,
// while the story changes only when the closest card has come to rest.
export function useTypeWheel(current: number, item: string, reduced: boolean,
  commit: (index: number, method: 'type_drag' | 'type_scroll') => void) {
  const [position, setPosition] = useState<number | null>(null)
  const dial = useRef({ position: current, frame: 0, timer: 0 })
  const pointer = useRef<{
    id: number; origin: number; start: number; last: number; time: number
    velocity: number; step: number; moved: boolean
  } | null>(null)

  function stop() {
    cancelAnimationFrame(dial.current.frame)
    clearTimeout(dial.current.timer)
    dial.current.frame = dial.current.timer = 0
  }
  function move(value: number) {
    dial.current.position = value
    setPosition(value)
  }
  function reset() {
    stop()
    pointer.current = null
    dial.current.position = current
    setPosition(null)
  }

  useLayoutEffect(() => {
    reset()
    return stop
  }, [current, item, reduced])

  function settle(method: 'type_drag' | 'type_scroll', speed = 0) {
    stop()
    const from = dial.current.position
    // Velocity is in rows per second. Suppress drift for deliberate placement
    // and use a longer deceleration for a fast flick.
    const throwDistance = reduced ? 0 : Math.sign(speed) * Math.pow(Math.max(0, Math.abs(speed) - 5), 1.5) * .012
    const target = Math.round(from + throwDistance)
    const duration = reduced ? 0 : Math.min(840, 165 + Math.abs(target - from) * 62)
    const start = performance.now()
    function tick(now: number) {
      const t = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1
      if (t < 1 && Math.abs(target - from) > .001) {
        move(target + (from - target) * Math.pow(1 - t, 3))
        dial.current.frame = requestAnimationFrame(tick)
      } else {
        dial.current.frame = 0
        dial.current.position = current
        setPosition(null)
        commit(target, method)
      }
    }
    tick(start)
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0) return
    const catching = !!(dial.current.frame || dial.current.timer)
    stop()
    // Capture on the original card so taps still activate the real button.
    const node = (event.target as Element).closest('button') ?? event.currentTarget
    node.setPointerCapture(event.pointerId)
    pointer.current = {
      id: event.pointerId, origin: dial.current.position, start: event.clientY, last: event.clientY,
      time: event.timeStamp, velocity: 0, moved: catching,
      step: parseFloat(getComputedStyle(event.currentTarget).getPropertyValue('--step')),
    }
    if (catching) event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const drag = pointer.current
    if (!drag || event.pointerId !== drag.id) return
    const distance = drag.start - event.clientY
    if (!drag.moved && Math.abs(distance) < 5) return
    if (!drag.moved) {
      drag.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const dt = Math.max(1, event.timeStamp - drag.time)
    const speed = (drag.last - event.clientY) * 1000 / (drag.step * dt)
    drag.velocity += (Math.max(-80, Math.min(80, speed)) - drag.velocity) * (1 - Math.exp(-dt / 42))
    drag.last = event.clientY
    drag.time = event.timeStamp
    move(drag.origin + distance / drag.step)
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const drag = pointer.current
    if (!drag || event.pointerId !== drag.id) return
    pointer.current = null
    if (drag.moved) settle('type_drag', drag.velocity * Math.exp(-Math.max(0, event.timeStamp - drag.time - 25) / 42))
  }

  function onWheel(event: WheelEvent<HTMLElement>) {
    if (pointer.current || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
    stop()
    // Trackpads already report their own inertial tail. Wait for its end
    // instead of applying another throw to the native wheel events.
    const rows = event.deltaY / (event.deltaMode === 0 ? 70 : event.deltaMode === 1 ? 3 : 1)
    move(dial.current.position + rows)
    dial.current.timer = window.setTimeout(() => settle('type_scroll'), 95)
  }

  return { position, reset, bindings: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: reset, onWheel } }
}
