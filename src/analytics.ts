// GA4 for the portfolio's existing web stream. Local previews are silent.
// ?analytics=preview records the same commands in memory without loading Google.
// ?analytics=debug is an explicit opt-in to live GA4 debugging.
const MEASUREMENT_ID = 'G-QX3J7BJKWZ'
const mode = new URLSearchParams(location.search).get('analytics')
const production = ['michaelmontalbano.com', 'www.michaelmontalbano.com'].includes(location.hostname)
const enabled = mode === 'preview' || mode === 'debug' || production
const study = location.pathname.match(/^\/(paddlescreens|beleeg)\//)?.[1]

type Gtag = (...args: unknown[]) => void
declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Gtag
  }
}

export type PanelMethod = 'deep_link' | 'history' | 'explore' | 'home_rung' | 'project' | 'career' | 'about'
  | 'story_rung' | 'mobile_rung' | 'next' | 'previous' | 'keyboard' | 'swipe'
  | 'type_click' | 'type_drag' | 'type_scroll' | 'type_keyboard'

type Params = Record<string, string | number>
let started = false

// Only callers with fixed, site-defined identifiers construct event parameters.
// Never serialize DOM text, input values, arbitrary URLs or API error messages.
export function track(event: string, params: Params = {}) {
  if (!started || !window.gtag) return
  const panel = document.querySelector<HTMLElement>('.sequence-panel[open]')?.dataset.panel
  window.gtag('event', event, {
    page_path: location.pathname,
    ...(study && { case_study: study }),
    ...(panel && { panel, category: panel.split('-')[0] }),
    ...params,
  })
}

export function panelEntry(link: HTMLAnchorElement): PanelMethod {
  if (link.matches('[data-rung]')) return 'home_rung'
  if (link.matches('.project-copy')) return 'project'
  if (link.matches('.career')) return 'career'
  if (link.closest('#about')) return 'about'
  return 'explore'
}

function placement(node: Element) {
  return node.closest('.sequence-panel') ? 'story'
    : node.closest('.contact-dialog') ? 'contact'
    : node.closest('.masthead, .top-bar') ? 'header'
    : node.closest('footer, .demo-banner') ? 'footer'
    : node.closest('.preview') ? 'project_card'
    : node.closest('.hero') ? 'hero'
    : 'article'
}

function trackClicks(event: MouseEvent) {
  const a = (event.target as Element | null)?.closest?.('a')
  if (!a || (event.type === 'auxclick' && event.button !== 1)) return
  const href = a.getAttribute('href') ?? ''
  const via = { placement: placement(a) }
  const target = href.match(/^\/(paddlescreens|beleeg)\/?$/)?.[1]
  if (href === '/resume.pdf') track('resume_open', via)
  else if (a.classList.contains('availability')) track('open_to_roles_click', via)
  else if (href.startsWith('mailto:')) track('email_click', via)
  else if (target) track('case_study_click', { ...via, case_study: target })
  else if (a.matches('.back') || href === '/#work') track('portfolio_return', via)
  else if (a.matches('.masthead nav a, .brand, .skip-link, .footer-links a[href="#home"]')) {
    track('section_jump', { ...via, section_name: a.hash.slice(1) })
  } else if (a.protocol === 'https:' && a.origin !== location.origin) {
    const domain = a.hostname.replace(/^www\./, '')
    const kind = ['linkedin.com', 'github.com'].includes(domain) ? 'social_click' : 'project_visit'
    track(kind, { ...via, link_domain: domain })
  }
}

// Count actual time in view. A background tab or an obscuring dialog pauses
// the clock. Repeated visibility changes cannot increment the same visit.
export function onVisibleFor(node: Element, delay: number, send: () => void) {
  if (!started) return
  let visible = false
  let since = 0
  let remaining = delay
  let timer = 0
  function stop() {
    clearTimeout(timer)
    observer.disconnect()
    dialogs.disconnect()
    document.removeEventListener('visibilitychange', update)
  }
  function update() {
    if (timer) {
      clearTimeout(timer)
      remaining -= performance.now() - since
      timer = 0
    }
    if (!visible || document.hidden || document.querySelector('.contact-dialog[open]')) return
    if (!node.closest('dialog') && document.querySelector('dialog[open]')) return
    since = performance.now()
    timer = window.setTimeout(() => { stop(); if (node.isConnected) send() }, remaining)
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    update()
  })
  const dialogs = new MutationObserver(update)
  dialogs.observe(document.body, { subtree: true, attributeFilter: ['open'] })
  observer.observe(node)
  document.addEventListener('visibilitychange', update)
  return stop
}

export function observeSections(sections: HTMLElement[]) {
  if (!started) return
  const cleanup = sections.map(section => onVisibleFor(section.querySelector('h2') ?? section, 850,
    () => track('section_view', { section_name: section.dataset.section ?? section.id })))
  return () => cleanup.forEach(stop => stop?.())
}

// Count unique portions actually played, so scrubbing, buffering and looping
// cannot manufacture progress. The first playing event starts one viewing.
function observePlayback() {
  const sessions = new WeakMap<HTMLVideoElement, { percent: number; params: Params }>()
  function sample(event: Event) {
    const video = event.target
    if (!(video instanceof HTMLVideoElement) || !video.dataset.clip || document.hidden) return
    let session = sessions.get(video)
    if (!session) {
      if (event.type !== 'playing') return
      const params = { placement: placement(video), video_title: video.dataset.clip, method: video.dataset.play ?? 'manual' }
      session = { percent: 0, params }
      sessions.set(video, session)
      track('replay_start', params)
    }
    if (!Number.isFinite(video.duration) || !video.duration || session.percent === 90) return
    const played = video.played
    let seconds = 0
    for (let i = 0; i < played.length; i++) seconds += played.end(i) - played.start(i)
    for (const mark of [25, 50, 75, 90]) {
      if (mark <= session.percent || seconds * 100 < video.duration * mark) continue
      session.percent = mark
      track('replay_progress', { ...session.params, video_percent: mark })
    }
  }
  for (const type of ['playing', 'timeupdate', 'ended']) document.addEventListener(type, sample, true)
}

export function initAnalytics() {
  if (!enabled || started) return
  started = true
  window.dataLayer ??= []
  window.gtag = function gtag() {
    // The Google tag loader expects the raw arguments object.
    window.dataLayer!.push(arguments)
  }
  window.gtag('js', new Date())
  const page = new URL(location.pathname, location.origin)
  // Keep ordinary campaign attribution without forwarding arbitrary query
  // strings, identifiers in hash links or the referrer's search terms.
  for (const [key, value] of new URLSearchParams(location.search)) {
    if (/^utm_(source|medium|campaign|id|term|content)$/.test(key) && /^[\w .+-]{1,80}$/.test(value)) page.searchParams.set(key, value)
  }
  window.gtag('config', MEASUREMENT_ID, {
    page_location: page.href,
    page_referrer: document.referrer ? new URL(document.referrer).origin : '',
    ...(mode === 'debug' && { debug_mode: true }),
  })
  if (mode !== 'preview') {
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`
    document.head.appendChild(script)
  }
  document.addEventListener('click', trackClicks, { capture: true })
  document.addEventListener('auxclick', trackClicks, { capture: true })
  observePlayback()
}
