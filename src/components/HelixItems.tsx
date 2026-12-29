import type { CSSProperties } from 'react'
import { bridgeProjection, rungs } from '../scene/rungs'

type Props = {
  active?: string
  onSelect?: (id: string) => void
}

export function HelixItems({ active, onSelect }: Props) {
  const category = rungs.find((rung) => rung.id === active)?.categoryId
  return (
    <nav className="sequence-nav" aria-label="Explore résumé sequences">
      {rungs.map(({ id, height, name, color, label, categoryId }) => (
        <a key={id} draggable={false} href={`#${id}`} aria-label={`${name} · ${label}`} aria-current={active === id ? 'step' : undefined}
          data-rung={height} data-related={category === categoryId || undefined} className="connector-row"
          style={{
            '--rung-color': color,
            left: `${50 - height * .0524}%`,
            top: `${50 + height * .0852}%`,
            ...bridgeProjection(height),
          } as CSSProperties}
          onClick={(event) => {
            if (!onSelect || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            if (active !== id) onSelect(id)
          }}>
          <span className="bridge">
            <span className="rung-name">{name}</span>
          </span>
        </a>
      ))}
    </nav>
  )
}
