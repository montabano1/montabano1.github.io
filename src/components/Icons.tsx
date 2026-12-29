export function Arrow({ direction = 'up-right' }: { direction?: 'right' | 'left' | 'up' | 'down' | 'up-right' }) {
  return <svg className={`arrow ${direction}`} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 12h16m-7-7 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

export function SocialLinks({ label = "Social links" }: { label?: string }) {
  return (
    <nav className="social" aria-label={label}>
      <a href="https://github.com/montabano1" aria-label="GitHub" target="_blank" rel="noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.59.1.8-.25.8-.56v-2.16c-3.28.72-3.96-1.4-3.96-1.4-.54-1.35-1.31-1.71-1.31-1.71-1.08-.73.08-.72.08-.72 1.18.08 1.81 1.22 1.81 1.22 1.06 1.8 2.77 1.28 3.43.98.11-.77.42-1.29.76-1.59-2.62-.3-5.38-1.3-5.38-5.79 0-1.28.46-2.33 1.22-3.15-.12-.29-.53-1.5.12-3.12 0 0 1-.32 3.25 1.2a11.45 11.45 0 0 1 5.92 0c2.25-1.52 3.24-1.2 3.24-1.2.65 1.62.24 2.83.12 3.12a4.53 4.53 0 0 1 1.22 3.15c0 4.5-2.77 5.49-5.4 5.78.43.36.81 1.09.81 2.2v3.2c0 .31.22.67.81.55A11.6 11.6 0 0 0 12 .7Z" /></svg>
      </a>
      <a href="https://www.linkedin.com/in/michael-montalbano-47832114/" aria-label="LinkedIn" target="_blank" rel="noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M3 1h18a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Zm1 8h3.4v11H4zm1.7-5.4a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM10 9h3.25v1.5h.05c.45-.85 1.58-1.76 3.25-1.76 3.47 0 4.1 2.24 4.1 5.19V20h-3.43v-5.39c0-1.28-.03-2.93-1.79-2.93-1.79 0-2.06 1.4-2.06 2.84V20H10z"/></svg>
      </a>
      <a href="mailto:montabano1@gmail.com" aria-label="Email">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="1.5" y="4" width="21" height="16" rx="3"/><path d="m2 6 9 7q1 1 2 0l9-7"/></svg>
      </a>
    </nav>
  )
}
