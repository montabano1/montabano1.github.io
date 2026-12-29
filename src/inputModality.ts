/*
 * Safari treats focus that a script moves as keyboard focus, so opening or
 * closing a story with a tap left a focus ring on the close button or on the
 * rung that opened it. Record how the visitor last acted; the stylesheets
 * skip focus styling while that was a tap or click. Until the first tap or
 * click nothing is recorded and focus rings show as usual.
 */
const root = document.documentElement
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable]')

addEventListener('pointerdown', () => { root.dataset.input = 'pointer' }, true)
addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  // Typing in a field is not keyboard navigation; Tab always is.
  if (event.key === 'Tab' || !typing(event.target)) root.dataset.input = 'keyboard'
}, true)
