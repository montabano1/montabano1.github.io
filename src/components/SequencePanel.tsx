import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { rungs } from '../scene/rungs'
import { sequences, type Sequence } from '../data/resume'
import { PanelFigure } from './PanelFigure'
import { Arrow } from './Icons'
import { HelixItems } from './HelixItems'
import { TypeRolodex } from './TypeRolodex'
import { capturePanel } from './panelMotion'
import { dna } from '../data/dna'
import { onVisibleFor, track, type PanelMethod } from '../analytics'

type Props = {
  sequence: Sequence
  reducedMotion: boolean
  preview: (color?: string) => void
  onNavigate: (id: string, method: PanelMethod) => void
  onClose: () => void
}

export function SequencePanel({ sequence, reducedMotion, preview, onNavigate, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const animate = useRef<(() => void) | null>(null)
  const [origin, result, story] = dna[sequence.id]
  const start = useRef<{ x: number; y: number } | null>(null)
  const closing = useRef(false)
  const close = () => {
    const node = dialog.current
    if (!node || reducedMotion) return onClose()
    if (closing.current) return
    closing.current = true
    node.classList.add('leaving')
    const exit = node.querySelector('.panel-shell')!.animate([{ transform: 'translateX(100%)' }], {
      duration: 220, fill: 'forwards', easing: 'cubic-bezier(.6, 0, .85, .5)',
    })
    exit.onfinish = () => { if (node.isConnected) onClose() }
  }
  const siblings = sequences.filter((s) => s.categoryId === sequence.categoryId)
  const index = siblings.indexOf(sequence)
  const select = (id: string, step: number, method: PanelMethod) => {
    if (closing.current) return
    if (dialog.current && !reducedMotion) {
      content.current?.scrollTo({ top: 0 })
      animate.current = capturePanel(dialog.current, step)
    }
    onNavigate(id, method)
  }
  const navigate = (step: number, method: PanelMethod) =>
    select(siblings[(index + step + siblings.length) % siblings.length].id, step, method)
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    node.querySelector<HTMLButtonElement>('.close-button')?.focus({ preventScroll: true })
    return () => node.close()
  }, [])

  useLayoutEffect(() => {
    content.current?.scrollTo({ top: 0 })
    animate.current?.()
    animate.current = null
    return onVisibleFor(content.current!, 8000, () => track('panel_engaged'))
  }, [sequence])

  return (
    <dialog className="sequence-panel" ref={dialog} data-panel={sequence.id} aria-label={`${sequence.label} details`}
      style={{ '--sequence-color': sequence.color } as CSSProperties}
      onCancel={(event) => { event.preventDefault(); close() }}
      onClick={(event) => { if (event.target === event.currentTarget) close() }}
      onKeyDown={(event) => {
        if (event.target instanceof HTMLInputElement) return
        if (event.key === 'ArrowRight') navigate(1, 'keyboard')
        if (event.key === 'ArrowLeft') navigate(-1, 'keyboard')
      }}>
      <div className="dna-story">
        <div className="dna-loci">
          <HelixItems active={sequence.id} onSelect={(id) => select(id, 1, 'story_rung')} />
        </div>
        <div className="dna-heading">
          <span className="eyebrow">My DNA</span>
          <p>This is what<br />I’m made of<i>.</i></p>
        </div>
        <div className="dna-pair" data-part="pair">
          <div className="strand-labels">
            <div><small>What shaped me</small>{origin}</div>
            <div><small>What I build</small>{result}</div>
          </div>
          <p>{story}</p>
        </div>
      </div>
      <div className="panel-shell">
        <header className="panel-header">
          <TypeRolodex sequence={sequence} select={select} preview={preview} reducedMotion={reducedMotion} />
          <div className="panel-pager">
            <button type="button" aria-label="Previous" onClick={() => navigate(-1, 'previous')}><Arrow direction="left" /></button>
            <span><b data-part="page">{index + 1}</b> / {siblings.length}</span>
            <button type="button" aria-label="Next" onClick={() => navigate(1, 'next')}><Arrow direction="right" /></button>
          </div>
          <button className="close-button" type="button" onClick={close} aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M5 19 19 5" fill="none" stroke="currentColor" strokeWidth="1.7"/></svg>
          </button>
        </header>
        <nav className="category-links" aria-label={sequence.label}>
          {rungs.filter((item) => item.categoryId === sequence.categoryId).map(({ id, name }, i) => (
            <button key={id} type="button" aria-current={id === sequence.id ? 'step' : undefined}
              onClick={() => { if (id !== sequence.id) select(id, Math.sign(i - index), 'mobile_rung') }}>
              {name}
              <svg className="mobile-rung" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 10 C17 2 33 2 50 2 S83 2 100 10" />
                <path d="M0 10 C17 18 33 18 50 18 S83 18 100 10" />
                <path className="mobile-bond" d="M47 2L53 18" pathLength="1" />
                <path className="mobile-ends" d="M47 2h.01 M53 18h.01" />
              </svg>
            </button>
          ))}
        </nav>
        <div className="panel-scroll" ref={content} tabIndex={0} role="region" aria-label={sequence.title}
          onTouchStart={(event) => {
            const touch = event.touches[0]
            start.current = event.touches.length === 1 && !(event.target instanceof HTMLInputElement) ? { x: touch.clientX, y: touch.clientY } : null
          }}
          onTouchEnd={(event) => {
            const origin = start.current
            if (!origin) return
            start.current = null
            const touch = event.changedTouches[0]
            const dx = touch.clientX - origin.x
            const dy = touch.clientY - origin.y
            if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) navigate(dx < 0 ? 1 : -1, 'swipe')
          }}>
          <div className="panel-content">
            <h2 aria-live="polite" aria-label={sequence.title}>
              {sequence.title.split(' ').map((word, i) => (
                <span key={i} aria-hidden="true">{i > 0 && ' '}<span className="word">
                  {Array.from(word).map((letter, j) => <span key={j} data-letter={letter}>{letter}</span>)}
                </span></span>
              ))}
            </h2>
            <p className="panel-intro" data-part="intro">{sequence.intro}</p>
            {sequence.action && (
              <div className="actions" data-part="actions">
                {[sequence.action, sequence.secondaryAction].map((link, i) => !link ? null : (
                  <a key={link.href} aria-label={link.label} className={`button ${i ? '' : 'primary'}`} href={link.href}
                    {...(link.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
                    {link.label.replace('Read the case study', 'Case study').replace('Try the live demo', 'Live demo')} <Arrow direction={link.href.startsWith('http') ? 'up-right' : 'right'} />
                  </a>
                ))}
              </div>
            )}
            <div data-part="figure">
              {sequence.figure && <PanelFigure kind={sequence.figure} sequenceId={sequence.id} reducedMotion={reducedMotion} />}
            </div>
            <div className="mobile-pair" data-part="mobile-pair">
              <div className="strand-labels">
                <div><small>What shaped me</small>{origin}</div>
                <div><small>What I build</small>{result}</div>
              </div>
              <p>{story}</p>
            </div>
            <p data-part="detail">{sequence.detail}</p>
            {sequence.stats && <dl className="panel-stats" data-part="stats">
              {sequence.stats.map((stat) => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}
            </dl>}
            <ul className="tags" data-part="tags" aria-label={sequence.tagLinks ? 'Other ways to reach me' : 'Related capabilities'}>
              {sequence.tags.map((tag) => {
                const href = sequence.tagLinks?.[tag]
                return (
                  <li key={tag}>
                    {href
                      ? <a href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{tag} <Arrow /></a>
                      : tag}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
      <div className="letter-trails" aria-hidden="true" />
    </dialog>
  )
}
