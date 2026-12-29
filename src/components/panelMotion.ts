// Measure before React updates the text, then let matching letters travel
// between the two layouts. The controls and timeline never leave the DOM.
const ease = 'cubic-bezier(.19,.86,.2,1)'
const selector = '[data-letter], [data-part]'
const measure = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector), (node) => ({
    node, letter: node.dataset.letter, part: node.dataset.part, rect: node.getBoundingClientRect(),
  }))

export function capturePanel(root: HTMLElement, direction: number) {
  const before = measure(root)
  const running = root.getAnimations({ subtree: true })
  for (const effect of running) {
    if (effect.id === 'reflow') effect.cancel()
  }
  return () => {
    const after = measure(root)
    // Match repeated characters by proximity, leaving the remaining letters
    // to fade out in their old positions.
    const letters = before.filter((item) => item.letter)
    const origin = root.getBoundingClientRect()
    const stage = root.querySelector<HTMLElement>('.letter-trails')!
    stage.replaceChildren()
    let order = 0
    for (const { node, letter, part, rect } of after) {
      if (letter) {
        let closest = -1
        let distance = Infinity
        letters.forEach((old, i) => {
          if (old.letter !== letter) return
          const d = Math.hypot(rect.left - old.rect.left, rect.top - old.rect.top)
          if (d < distance) { distance = d; closest = i }
        })
        const from = closest === -1 ? null : letters.splice(closest, 1)[0].rect
        const x = from ? from.left - rect.left : direction * 16
        const y = from ? from.top - rect.top : direction * 34
        node.animate([
          { transform: `translate(${x}px,${y}px)`, opacity: from ? 1 : 0, filter: from ? 'none' : 'blur(7px)' },
          { transform: `translate(${x*.42}px,${y*.45 - 9*direction}px)`, color: '#ff9966', opacity: .64, offset: .36 },
          { transform: 'none', opacity: 1, filter: 'none' },
        ], { id: 'reflow', easing: ease, duration: 630, delay: Math.min(order++ * 11, 210) + (from ? 0 : 70), fill: 'backwards' })
        continue
      }
      const old = before.find((item) => item.part === part)
      const delta = old ? Math.max(-130, Math.min(130, old.rect.top - rect.top)) : 0
      if (part === 'figure' && node.querySelector('.fig-highlight')) {
        node.animate([{ transform: `translateY(${delta}px)` }, { transform: 'none' }], { id: 'reflow', duration: 660, easing: ease })
      } else {
        const index = ['page', 'pair', 'intro', 'actions', 'figure', 'detail', 'stats', 'tags'].indexOf(part!)
        node.animate([
          { transform: `translateY(${delta + direction*14}px)`, opacity: 0, filter: 'blur(4px)' },
          { transform: 'none', opacity: 1, filter: 'none' },
        ], { id: 'reflow', duration: 470, delay: Math.max(0, index * 42), fill: 'backwards', easing: ease })
      }
    }
    for (const old of letters) {
      const ghost = document.createElement('span')
      ghost.textContent = old.letter!
      ghost.style.left = old.rect.left - origin.left + 'px'
      ghost.style.top = old.rect.top - origin.top + 'px'
      stage.appendChild(ghost)
      const fade = ghost.animate([
        { transform: 'none', opacity: 1 },
        { transform: `translate(${-direction*10}px, ${-direction*26}px)`, opacity: 0, filter: 'blur(6px)' },
      ], { easing: 'ease-in', duration: 225, fill: 'forwards' })
      fade.onfinish = () => ghost.remove()
    }
  }
}
