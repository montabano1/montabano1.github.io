import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTypeWheel } from './useTypeWheel'
import { track, type PanelMethod } from '../analytics'
import { categories, sequences, type CategoryId, type Sequence } from '../data/resume'

const types = categories.map((type) => ({
  ...type, items: sequences.filter((item) => item.categoryId === type.id),
}))
const wrap = (value: number) => ((value % types.length) + types.length) % types.length

const symbols = {
  experience: 'M3 8h18v12H3z M8 8V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3 M3 12q9 4 18 0 M12 13v3',
  work: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
  craft: 'm7 7-5 5 5 5 M17 7l5 5-5 5 M14 4l-4 16',
  contact: 'M3 5h18v14H3z M3 6l9 7 9-7',
}

type Props = {
  sequence: Sequence
  reducedMotion: boolean
  preview: (color?: string) => void
  select: (id: string, direction: number, method: PanelMethod) => void
}

export function TypeRolodex({ sequence, select, reducedMotion, preview }: Props) {
  const nav = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const current = types.findIndex((type) => type.id === sequence.categoryId)
  const lastItem = useRef<Partial<Record<CategoryId, string>>>({})
  const [hover, setHover] = useState<number | null>(null)
  const wheel = useTypeWheel(current, sequence.id, reducedMotion, (target, method) => {
    const index = wrap(target)
    choose(index, method, Math.sign(target - current))
    if (nav.current?.contains(document.activeElement)) focusCard(index)
  })
  const spinning = wheel.position !== null
  const center = wheel.position ?? current
  const front = wrap(Math.round(center))
  const color = spinning ? types[front].color : hover === null ? undefined : types[hover].color
  useEffect(() => { if (spinning) setHover(null) }, [spinning])
  useEffect(() => { preview(color) }, [color, preview])
  useEffect(() => () => preview(undefined), [preview])

  useEffect(() => {
    lastItem.current[sequence.categoryId] = sequence.id
    setOpen(false)
    setHover(null)
  }, [sequence])

  useEffect(() => {
    if (!open) return
    const dismiss = (event: Event) => {
      if (!nav.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])

  function choose(index: number, method: PanelMethod, direction = wrap(index - current) === types.length - 1 ? -1 : 1) {
    setHover(null)
    setOpen(false)
    if (index === current) return
    const target = types[index]
    select(lastItem.current[target.id] ?? target.items[0].id, direction, method)
  }

  function focusCard(index: number) {
    nav.current?.querySelectorAll('button')[index]?.focus({ preventScroll: true })
  }

  return (
    <nav className="type-rolodex" aria-label="Browse by type" ref={nav} data-open={open}
      data-spinning={spinning || undefined}
      {...(open ? {} : wheel.bindings)}
      onPointerLeave={() => setHover(null)}
      onKeyDown={(event) => {
        if (spinning) wheel.reset()
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          setOpen(false)
          focusCard(current)
          return
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
        event.preventDefault()
        const index = Number((event.target as HTMLElement).closest('button')?.dataset.index ?? current)
        const next = wrap(index + (event.key === 'ArrowDown' ? 1 : -1))
        if (!open) choose(next, 'type_keyboard')
        focusCard(next)
      }}>
      {types.map(({ id, label, color, items }, index) => {
        const count = String(items.length).padStart(2, '0')
        const active = index === current
        const offset = wrap(index - center + types.length / 2) - types.length / 2
        const slot = -Math.round(-offset)
        const depth = Math.abs(offset)
        return (
          <button type="button" key={id} data-index={index} data-slot={slot}
            style={{
              '--type': color, '--position': index, '--offset': offset,
              '--fade': Math.max(0, Math.min(1 - depth * .12, (1.85 - depth) * 1.22)),
            } as CSSProperties}
            aria-current={active || undefined} aria-expanded={active ? open : undefined}
            aria-label={!open && active ? `${label}, browse by type` : undefined}
            onPointerMove={(event) => {
              if (!spinning && !event.buttons && event.pointerType === 'mouse') setHover(index)
            }}
            onFocus={() => { if (open) setHover(index) }}
            onBlur={() => setHover(null)}
            tabIndex={open || active ? 0 : -1}
            onClick={(event) => {
              const method = event.detail ? 'type_click' : 'type_keyboard'
              if (!active) return choose(index, method)
              if (!open) track('type_picker_open', { method })
              setOpen(!open)
            }}>
            <svg className="type-symbol" viewBox="0 0 24 24" aria-hidden="true">
              <path d={symbols[id]} />
            </svg>
            <span>{label}</span>
            <svg className="type-toggle" viewBox="0 0 16 18" aria-hidden="true">
              <path d="m4 7 4-4 4 4m-8 4 4 4 4-4" />
            </svg>
            <small>{count}</small>
          </button>
        )
      })}
    </nav>
  )
}
