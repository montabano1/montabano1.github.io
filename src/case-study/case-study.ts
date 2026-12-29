/*
 * Shared behavior for the static case-study pages: reading progress, scroll
 * rails that light each stage as it passes, and one-shot reveals (count-ups
 * and anything marked to animate in once it scrolls into view).
 */

import { initAnalytics, observeSections, onVisibleFor, track } from '../analytics'
import '../inputModality'

export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Create an SVG element with attributes, optionally appending it to a parent. */
export function el(tag: string, attrs: Record<string, string | number>, parent?: Element) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value))
  parent?.appendChild(node)
  return node
}

function countUp(node: HTMLElement) {
  const target = Number(node.dataset.count)
  const suffix = node.dataset.suffix ?? ''
  if (reduced) return
  const start = performance.now()
  const tick = (now: number) => {
    const t = Math.max(0, Math.min((now - start) / 1000, 1))
    node.textContent = Math.round(target * (1 - Math.pow(1 - t, 4))).toLocaleString('en-US') + suffix
    if (t < 1) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

export function initCaseStudy() {
  initAnalytics()
  const sections = Array.from(document.querySelectorAll<HTMLElement>('main section'))
  const markSection = addContents(sections)
  observeSections(sections)
  observeVideos()
  // Reaching the closing call to action is a completion signal, not a
  // guarantee that someone read every section.
  const finale = document.querySelector('.demo-banner')
  if (finale) onVisibleFor(finale, 850, () => track('case_study_read'))

  const bar = document.querySelector<HTMLElement>('.top-bar')
  const rails = [...document.querySelectorAll<HTMLElement>('.pipeline .rail')].map((rail) => ({
    rail, top: 0, height: 1,
    stages: Array.from(rail.closest('.pipeline')!.querySelectorAll<HTMLElement>('.pipe-stage'),
      node => ({ node, top: 0 })),
  }))
  let sectionTops: number[] = []
  let pageHeight = 0
  const onScroll = () => {
    const y = scrollY
    const viewport = innerHeight
    const max = pageHeight - viewport
    markSection?.(sectionTops, y + Math.max(90, viewport * .32))
    bar?.style.setProperty('--progress', max > 0 ? Math.max(0, Math.min(1, y / max)).toFixed(4) : '0')
    // Each rail fills to the reading line and lights the stages it has passed.
    const line = y + viewport * 0.62
    for (const { rail, top, height, stages } of rails) {
      rail.style.setProperty('--fill', Math.min(Math.max((line - top) / height, 0), 1).toFixed(4))
      for (const stage of stages) stage.node.classList.toggle('is-lit', stage.top + 30 < line)
    }
  }
  // After layout, cache document coordinates in one read pass. Changes to
  // typography, media and viewport width can all move the reading markers.
  const layout = new ResizeObserver(() => {
    const y = scrollY
    pageHeight = document.documentElement.scrollHeight
    sectionTops = sections.map(section => section.getBoundingClientRect().top + y)
    for (const item of rails) {
      const box = item.rail.getBoundingClientRect()
      item.top = box.top + y
      item.height = Math.max(box.height, 1)
      for (const stage of item.stages) stage.top = stage.node.getBoundingClientRect().top + y
    }
    onScroll()
  })
  layout.observe(document.body)
  sections.forEach(section => layout.observe(section))
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onScroll, { passive: true })

  const reveal = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        reveal.unobserve(entry.target)
        const node = entry.target as HTMLElement
        if (node.dataset.count) countUp(node)
        else node.classList.add('is-in')
      }
    },
    { threshold: 0.1 },
  )
  document.querySelectorAll('[data-count], [data-reveal], .patch, .bars, section h2, .shot, .video-frame').forEach((node) => reveal.observe(node))
}

/** Keep the diagrams in step with the visitor's motion preference. */
export function playDiagram(figure: Element, tick: (now: number) => void) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'motion-toggle'
  let playing = true
  let visible = false
  let frame = 0
  function update() {
    cancelAnimationFrame(frame)
    button.setAttribute('aria-label', playing ? 'Pause diagram' : 'Play diagram')
    figure.classList.toggle('paused', !playing)
    if (playing && visible) frame = requestAnimationFrame(render)
  }
  function render(now: number) {
    tick(now)
    frame = requestAnimationFrame(render)
  }
  button.addEventListener('click', () => {
    playing = !playing
    track(playing ? 'diagram_play' : 'diagram_pause')
    update()
  })
  figure.appendChild(button)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    update()
  }).observe(figure)
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => {
    playing = !event.matches
    update()
  })
}

function addContents(sections: HTMLElement[]) {
  const top = document.querySelector('.top-bar .wrap')
  if (!top) return
  const contents = document.createElement('details')
  contents.className = 'contents'
  const toggle = document.createElement('summary')
  toggle.textContent = 'Contents'
  const links = document.createElement('nav')
  links.setAttribute('aria-label', 'Case study contents')
  sections.forEach((section, index) => {
    const title = section.querySelector('h2')
    if (!title) return
    if (!section.id) section.id = 'section-' + (index + 1)
    const link = document.createElement('a')
    link.href = '#' + section.id
    link.textContent = title.textContent
    link.addEventListener('click', () => {
      track('section_jump', { placement: 'contents', section_name: section.dataset.section ?? section.id })
      contents.open = false
      title.tabIndex = -1
      title.focus({ preventScroll: true })
    })
    links.appendChild(link)
  })
  contents.append(toggle, links)
  top.querySelector('.demo-link')?.before(contents)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && contents.open) {
      contents.open = false
      toggle.focus()
    }
  })
  const dismiss = (e: Event) => {
    if (!contents.contains(e.target as Node)) contents.open = false
  }
  document.addEventListener('pointerdown', dismiss)
  document.addEventListener('focusin', dismiss)
  let current = -1
  return (tops: number[], line: number) => {
    let index = tops.length - 1
    while (index >= 0 && tops[index] > line) index--
    if (current === index) return
    links.children[current]?.removeAttribute('aria-current')
    links.children[index]?.setAttribute('aria-current', 'location')
    current = index
  }
}

// Wait for half the clip before starting it. A lower exit threshold keeps
// small scroll corrections from repeatedly stopping and starting playback.
function observeVideos() {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  for (const video of document.querySelectorAll('video')) {
    let ratio = 0
    let manualPause = false
    function updateVideo() {
      if (ratio < .1 || document.hidden) video.pause()
      else if (ratio >= .5 && !motion.matches && !manualPause && video.paused) {
        video.dataset.play = 'in_view'
        void video.play().catch(() => { delete video.dataset.play })
      }
    }
    video.addEventListener('pause', () => {
      if (ratio >= .1 && !document.hidden && !motion.matches) manualPause = true
    })
    video.addEventListener('play', () => { manualPause = false })
    motion.addEventListener('change', () => motion.matches ? video.pause() : updateVideo())
    document.addEventListener('visibilitychange', updateVideo)
    new IntersectionObserver(([entry]) => {
      ratio = entry.intersectionRatio
      updateVideo()
    }, { threshold: [.1, .5] }).observe(video)
  }
}
