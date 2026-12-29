import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { track } from '../analytics'

const ENDPOINT = 'https://portfolio-contact-eight.vercel.app/api/contact'
export const CONTACT_EMAIL = 'montabano1@gmail.com'

type ContactDialogProps = {
  /** Why the form was opened, e.g. "role" from the availability pill; null keeps it closed. */
  context: string | null
  onClose: () => void
}

type Status = 'idle' | 'sending' | 'sent' | 'error'
type FieldErrors = Partial<Record<'name' | 'email' | 'company' | 'message', string>>

const COPY: Record<string, { title: string; intro: string; placeholder: string }> = {
  role: {
    title: 'Hiring for a forward-deployed role?',
    intro: 'Tell me about the team and the problem. I read everything and reply personally.',
    placeholder: 'The role, the team, and what you’d want me to build…',
  },
  general: {
    title: 'Get in touch',
    intro: 'A role, a project, or a hard problem — tell me what you’re working on.',
    placeholder: 'What you’re working on and how I can help…',
  },
}

export function ContactDialog({ context, onClose }: ContactDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const openedAt = useRef(0)
  const editing = useRef(false)
  const closing = useRef(false)
  const [status, setStatus] = useState<Status>('idle')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [copyStatus, setCopyStatus] = useState('Copy')
  const [early, setEarly] = useState(false)
  const focusError = (fields: FieldErrors) => {
    setErrors(fields)
    const first = Object.keys(fields)[0]
    dialogRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
  }
  const copy = COPY[context ?? 'general'] ?? COPY.general

  // Return focus only after history has restored the underlying story.
  // Otherwise a second Escape can be handled against the old contact URL.
  const requestClose = () => {
    if (closing.current) return
    closing.current = true
    onClose()
  }

  useLayoutEffect(() => {
    closing.current = false
    const dialog = dialogRef.current
    if (!dialog) return
    if (context && !dialog.open) {
      if (status !== 'sending') setStatus('idle')
      setEarly(false)
      setErrors({})
      openedAt.current = Date.now()
      editing.current = false
      dialog.showModal()
      track('contact_open', { context, placement: history.state?.placement ?? 'direct' })
    } else if (!context && dialog.open) {
      dialog.close()
    }
  }, [context])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (status === 'sending') return
    const form = new FormData(event.currentTarget)
    const payload = {
      name: String(form.get('name') ?? ''),
      email: String(form.get('email') ?? ''),
      company: String(form.get('company') ?? ''),
      message: String(form.get('message') ?? ''),
      website: String(form.get('website') ?? ''),
      context: context ?? 'general',
      elapsedMs: Date.now() - openedAt.current,
    }
    const fields: FieldErrors = {}
    if (!payload.name.trim()) fields.name = 'Please add your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email.trim())) fields.email = 'Please use a valid email address.'
    if (payload.message.trim().length < 10) fields.message = 'Please write at least 10 characters.'
    if (Object.keys(fields).length) {
      track('contact_validation', { reason: Object.keys(fields)[0] })
      focusError(fields)
      return
    }
    // The API silently discards submissions inside its anti-spam window.
    if (payload.elapsedMs < 3000) {
      setEarly(true)
      track('contact_validation', { reason: 'too_early' })
      return
    }
    setEarly(false)
    setStatus('sending')
    setErrors({})
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json().catch(() => ({}))
      if (response.ok && result.ok) {
        setStatus('sent')
        track('contact_submit', { context: payload.context })
        return
      }
      if (result.fields) focusError(result.fields)
      setStatus(result.fields ? 'idle' : 'error')
      track('contact_error', { reason: result.fields ? 'invalid_fields' : 'http_' + response.status })
    } catch {
      setStatus('error')
      track('contact_error', { reason: 'network' })
    }
  }

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL)
      setCopyStatus('Copied')
      track('email_copy', { context: context ?? 'general' })
    } catch {
      setCopyStatus('Select the address to copy')
    }
    window.setTimeout(() => setCopyStatus('Copy'), 2200)
  }

  return (
    <dialog
      ref={dialogRef}
      className="contact-dialog"
      aria-labelledby="contact-title"
      onCancel={(event) => { event.preventDefault(); requestClose() }}
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <div className="contact-card">
        <button className="contact-close" type="button" aria-label="Close" onClick={requestClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>

        {status === 'sent' ? (
          <div className="contact-sent" role="status">
            <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" /><path d="M14 25l7 7 13-15" /></svg>
            <h2 id="contact-title">Message sent</h2>
            <p>Thanks — it’s in my inbox, and I’ll reply personally.</p>
            <button className="contact-submit" type="button" onClick={requestClose}>Done</button>
          </div>
        ) : (
          <>
            <h2 id="contact-title">{copy.title}</h2>
            <p className="contact-intro">{copy.intro}</p>
            <form onSubmit={submit} noValidate onInput={(event) => {
              const field = (event.target as HTMLInputElement).name as keyof FieldErrors
              if (!['name', 'email', 'message', 'company'].includes(field)) return
              if (!editing.current) {
                editing.current = true
                track('contact_start', { context: context ?? 'general' })
              }
              if (errors[field]) setErrors(previous => ({ ...previous, [field]: undefined }))
              setEarly(false)
            }}>
              <div className="contact-row">
                <label>
                  <span>Name</span>
                  <input name="name" autoComplete="name" required maxLength={100} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined} />
                  {errors.name ? <em role="alert" id="name-error">{errors.name}</em> : null}
                </label>
                <label>
                  <span>Email</span>
                  <input name="email" type="email" autoComplete="email" required maxLength={200} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
                  {errors.email ? <em role="alert" id="email-error">{errors.email}</em> : null}
                </label>
              </div>
              <label>
                <span>Company <small>optional</small></span>
                <input name="company" autoComplete="organization" maxLength={150} aria-invalid={Boolean(errors.company)} aria-describedby={errors.company ? "company-error" : undefined} />
                {errors.company ? <em role="alert" id="company-error">{errors.company}</em> : null}
              </label>
              <label>
                <span>Message</span>
                <textarea name="message" rows={5} required maxLength={5000} placeholder={copy.placeholder} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "message-error" : undefined} />
                {errors.message ? <em role="alert" id="message-error">{errors.message}</em> : null}
              </label>
              {/* Honeypot: invisible to people, irresistible to bots. */}
              <label className="contact-trap" aria-hidden="true">
                Website <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
              {early && <p className="contact-error" role="alert">Please wait a few seconds, then press Send again.</p>}
              {status === 'error' ? (
                <p className="contact-error" role="alert">
                  That didn’t send. Please try again, or email me directly below.
                </p>
              ) : null}
              <button className="contact-submit" type="submit" disabled={status === 'sending'}>
                {status === 'sending' ? 'Sending…' : 'Send message'}
              </button>
            </form>
            <p className="contact-direct">
              Prefer your own email? Write to{' '}
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
              <button type="button" aria-live="polite" onClick={copyEmail}>{copyStatus}</button>
            </p>
          </>
        )}
      </div>
    </dialog>
  )
}
