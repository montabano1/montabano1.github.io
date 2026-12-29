import { useEffect, useRef, useState } from 'react'
import { ContactDialog } from './components/ContactDialog'
import { useReducedMotion } from './hooks/useReducedMotion'
import { observeSections, panelEntry, track, type PanelMethod } from './analytics'
import { Interface } from './components/Interface'
import { SequencePanel } from './components/SequencePanel'
import { sequences } from './data/resume'

const currentHash = () => location.hash.slice(1)
const findSequence = (id: string) => sequences.find((item) => item.id === id)

export default function App() {
  const reducedMotion = useReducedMotion()
  const [hash, setHash] = useState(currentHash)
  const [previewColor, setPreviewColor] = useState<string>()
  const contact = hash === 'contact' ? history.state?.contactContext ?? 'general' : null
  const selected = findSequence(contact ? history.state?.parent : hash)
  const method = useRef<PanelMethod>('deep_link')
  const lastPanel = useRef<string | undefined>(undefined)

  useEffect(() => observeSections(Array.from(document.querySelectorAll<HTMLElement>('main > .chapter'))), [])

  useEffect(() => {
    // One history entry per open panel. Paging replaces only that entry,
    // so Back always returns to the section the visitor was reading.
    let returnPosition: number | null = null
    const openLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
      if (!link) return
      const target = link.hash.slice(1)
      if (target !== 'contact' && !findSequence(target)) return
      event.preventDefault()
      returnPosition ??= window.scrollY
      link.focus({ preventScroll: true })
      const state = target === 'contact'
        ? { contactContext: link.dataset.contact ?? 'general', parent: currentHash(),
            placement: link.closest('dialog') ? 'story' : link.closest('footer') ? 'footer' : link.closest('header') ? 'header' : 'hero' }
        : { portfolioPanel: true }
      if (target !== 'contact') method.current = panelEntry(link)
      history.pushState(state, '', link.hash)
      setHash(target)
    }
    const sync = () => {
      method.current = 'history'
      // Browsers may scroll to the section anchor on Back, discarding
      // the exact location the panel was opened from.
      const inDialog = currentHash() === 'contact' || findSequence(currentHash())
      if (returnPosition !== null && !inDialog) {
        window.scrollTo({ top: returnPosition, behavior: 'instant' })
        returnPosition = null
      } else if (returnPosition === null && inDialog) {
        returnPosition = window.scrollY
      }
      setHash(currentHash())
    }
    const anchor = document.getElementById(currentHash())
    anchor?.scrollIntoView({ behavior: 'instant' })
    document.addEventListener('click', openLink)
    window.addEventListener('hashchange', sync)
    return () => {
      document.removeEventListener('click', openLink)
      window.removeEventListener('hashchange', sync)
    }
  }, [])

  useEffect(() => {
    const previous = lastPanel.current
    if (previous === selected?.id) return
    lastPanel.current = selected?.id
    if (selected) {
      track('panel_open', {
        panel: selected.id, panel_title: selected.title, category: selected.categoryId,
        method: method.current, previous_panel: previous ?? 'none',
      })
    } else if (previous) track('panel_close', { panel: previous, category: previous.split('-')[0] })
  }, [selected])

  function replace(id: string) {
    history.replaceState(history.state, '', location.pathname + location.search + (id ? '#' + id : ''))
    setHash(id)
  }

  return (
    <>
      <Interface reducedMotion={reducedMotion} covered={Boolean(contact)} sequence={selected?.id}
        tint={selected && (previewColor ?? selected.color)} />
      {selected && (
        <SequencePanel
          sequence={selected}
          preview={setPreviewColor}
          reducedMotion={reducedMotion}
          onNavigate={(id, via) => { method.current = via; replace(id) }}
          onClose={() => history.state?.portfolioPanel ? history.back() : replace('')}
        />
      )}
      <ContactDialog context={contact} onClose={() => {
        if (currentHash() !== 'contact') return
        if (history.state?.contactContext) history.back()
        else replace('')
      }} />
    </>
  )
}
