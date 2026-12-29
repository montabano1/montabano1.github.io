import { useEffect, useRef, useState } from 'react'
import { sequences } from '../data/resume'
import { HelixScene, type HelixProps } from './HelixScene'
import { Arrow, SocialLinks } from './Icons'

const links = ['Home', 'Work', 'Experience', 'About']
const projects = sequences.filter((s) => s.categoryId === 'work')
const roles = sequences.filter((s) => s.categoryId === 'experience')
const skills = sequences.filter((s) => s.categoryId === 'craft')
const captions: Record<string, string> = {
  'work-paddlescreens': 'Two cameras track the ball and every player, then reconstruct close line calls in 3D. Now on court at eight clubs.',
  'work-beleeg': 'A league organizer can postpone a rainy night of matches and notify the captains with one sentence and a tap.',
  'work-recruitplan': 'A model trained on 34,000 commitments helps lacrosse players find college programs that fit.',
  'work-tutorius': 'Adaptive SAT and ACT practice for iOS, with 10,000+ downloads in its first year.',
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [current, setCurrent] = useState('Home')
  const [scrolled, setScrolled] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const header = useRef<HTMLElement>(null)
  useEffect(() => {
    const sections = links.map((title) => document.getElementById(title.toLowerCase())!)
    function update() {
      setScrolled(window.scrollY > 24)
      const index = sections.filter((section) => section.getBoundingClientRect().top < innerHeight * .32).length
      setCurrent(links[Math.max(0, index - 1)])
    }
    const closeOutside = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
    }
  }, [])

  return (
    <header ref={header} className={`masthead ${scrolled ? 'scrolled' : ''} ${menuOpen ? 'open' : ''}`}
      onKeyDown={(e) => {
        if (menuOpen && e.key === 'Escape') {
          setMenuOpen(false)
          toggle.current?.focus()
        }
      }}
      onClick={(e) => { if ((e.target as Element).closest('a')) setMenuOpen(false) }}>
      <div className="wrap">
        <a className="brand" href="#home" aria-label="Michael Montalbano home"><img src="/mark.svg" width="58" height="36" alt="" /></a>
        <button type="button" className="menu-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-controls="navigation" aria-expanded={menuOpen} ref={toggle} onClick={() => setMenuOpen(!menuOpen)}>
          <i /><i />
        </button>
        <nav id="navigation" aria-label="Main navigation">
          {links.map((link) => (
            <a key={link} aria-current={current === link ? 'location' : undefined}
              href={`#${link.toLowerCase()}`}>{link}</a>
          ))}
        </nav>
        <a className="button talk" href="#contact">Let’s talk <Arrow /></a>
      </div>
    </header>
  )
}

function Hero(props: HelixProps) {
  return (
    <section className={`hero ${props.sequence ? "reading" : ""}`} id="home" aria-label="Introduction">
      <div className="wrap">
        <div className="hero-copy">
          <p className="eyebrow roles">
            <span>Principal Engineer</span><span>Forward Deployed Engineer</span>
          </p>
          <h1 aria-label="Michael Montalbano">
            <span><span>Michael</span></span>{' '}
            <span><span>Montalbano<i>.</i></span></span>
          </h1>
          <p className="intro">
            I build computer vision systems, AI agents, and mobile apps. Currently at <strong>Capital One</strong>, previously at <strong>Meta</strong>.
          </p>
          <div className="actions">
            <a className="button primary" href="#work-paddlescreens">
              <svg className="dna-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" aria-hidden="true">
                <path d="M5 2c0 12 14 8 14 20M19 2C19 14 5 10 5 22M6 5h12M9 9h6M9 15h6M6 19h12" />
              </svg>
              Explore my DNA
            </a>
            <a className="button" href="/resume.pdf" target="_blank" rel="noreferrer" data-analytics="Hero résumé button">
              View résumé <Arrow />
            </a>
          </div>
        </div>
        <HelixScene {...props} />
        <div className="hero-foot">
          <SocialLinks />
          <a className="availability" href="#contact" data-contact="role">
            <i aria-hidden="true" />Open to forward-deployed roles
          </a>
        </div>
      </div>
    </section>
  )
}

function FeaturedWork({ reducedMotion, covered }: { reducedMotion: boolean; covered: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (covered || reducedMotion) video.current?.pause()
  }, [reducedMotion, covered])
  const start = () => {
    if (!reducedMotion && !covered) void video.current?.play().catch(() => {})
  }
  const stop = () => video.current?.pause()
  return (
    <section id="work" className="chapter wrap">
      <h2 data-enter>Selected work<i>.</i></h2>
      <div className="projects">
        {projects.map(({ title, id, action, tags }, index) => (
          <article key={id} className="project" data-enter>
            {index < 2 && (
              <a className="preview" href={action?.href} aria-label={`Read the ${title} case study`}
                onMouseEnter={index === 0 ? start : undefined} onMouseLeave={stop}
                onFocus={index === 0 ? start : undefined} onBlur={stop}>
                {index === 0 ? (
                  <video muted playsInline ref={video} preload="none" data-clip="match_overlay" data-play="preview" poster="/media/paddlescreens-preview.webp"
                    src="/media/paddlescreens-overlay.mp4" aria-hidden="true" />
                ) : (
                  <img src="/media/beleeg-preview.webp" width="1600" height="900" alt="" loading="lazy" />
                )}
                <span>Case study <Arrow /></span>
              </a>
            )}
            <a className="project-copy" href={`#${id}`}>
              <div className="meta">0{index+1} &nbsp;/&nbsp; {tags[0]}</div>
              <h3>{title} <Arrow direction="right" /></h3>
              <p>{captions[id]}</p>
            </a>
          </article>
        ))}
      </div>
    </section>
  )
}

function Experience() {
  return (
    <section id="experience" className="wrap chapter">
      <h2 data-enter>Experience<i>.</i></h2>
      {roles.map(({ id, intro, tags }) => {
        const [role, company, years] = intro.split(' · ')
        return (
          <a key={id} className="career" href={`#${id}`} data-enter>
            <span className="meta">{years}</span>
            <h3>{company}</h3>
            <span>{role}<small>{tags.join(' · ')}</small></span>
            <Arrow direction="right" />
          </a>
        )
      })}
    </section>
  )
}

function About() {
  return (
    <section className="wrap chapter about" id="about">
      <div data-enter>
        <h2>About me<i>.</i></h2>
        <img src="/media/michael.jpg" fetchPriority="low" width="600" height="600" alt="Michael Montalbano" />
      </div>
      <div data-enter>
        <p>I spent seven years teaching calculus and differential equations. I also coached platform tennis and competed nationally.</p>
        <p>Today I lead the iOS team for account opening at Capital One. I still spend time on court, installing cameras and talking with the players who use PaddleScreens.</p>
        <h3 className="meta">How I work</h3>
        {skills.map((item) => <a key={item.id} href={`#${item.id}`}>{item.title}<Arrow direction="right" /></a>)}
      </div>
    </section>
  )
}

export function Interface(props: HelixProps) {
  useEffect(() => {
    if (props.reducedMotion) return
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('entered')
        observer.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -4%' })
    document.querySelectorAll('[data-enter]').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [props.reducedMotion])

  return (
    <>
      <a className="skip-link" href="#work">Skip to work</a>
      <Header />
      <main>
        <Hero {...props} />
        <FeaturedWork reducedMotion={props.reducedMotion} covered={props.covered || !!props.sequence} />
        <Experience />
        <About />
      </main>
      <footer>
        <div className="wrap">
          <a className="big-contact" href="#contact" data-enter>Let’s talk<Arrow /></a>
          <div className="footer-links">
            <a href="mailto:montabano1@gmail.com">montabano1@gmail.com</a>
            <a className="availability" href="#contact" data-contact="role"><i aria-hidden="true" />Open to forward-deployed roles</a>
            <SocialLinks label="Footer social links" />
            <a href="#home">Back to top <Arrow direction="up" /></a>
          </div>
        </div>
      </footer>
    </>
  )
}
