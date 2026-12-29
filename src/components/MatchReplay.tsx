import { useEffect, useRef, useState } from 'react'
import { track } from '../analytics'

const clip = '/media/paddlescreens-overlay.mp4'
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

export function MatchReplay({ reducedMotion }: { reducedMotion: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [slow, setSlow] = useState(false)
  const [duration, setDuration] = useState(0)
  const [time, setTime] = useState(0)
  const [failed, setFailed] = useState(false)
  // A deliberate pause or seek takes precedence over hover previews.
  const manual = useRef(false)
  const play = () => {
    if (!video.current) return
    video.current.dataset.play = manual.current ? 'manual' : 'hover'
    void video.current.play().catch(() => {})
  }
  const toggle = () => {
    manual.current = true
    if (video.current?.paused) play()
    else video.current?.pause()
  }

  useEffect(() => {
    const element = video.current
    if (!element) return
    if (reducedMotion) element.pause()
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) element.pause()
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      element.pause()
    }
  }, [reducedMotion])

  return (
    <figure className="match-replay" aria-label="PaddleScreens match replay"
      onPointerLeave={() => { if (!manual.current) video.current?.pause() }}>
      <video ref={video} data-clip="match_overlay" muted playsInline preload="metadata" width="1280" height="720"
        aria-label="Real tracking from a PaddleScreens match, showing the ball flight, player poses and court lines"
        src={clip} poster="/media/paddlescreens-preview.webp" onClick={toggle}
        onPointerMove={(event) => {
          if (event.pointerType !== 'mouse' || reducedMotion || manual.current || !matchMedia('(hover: hover)').matches) return
          if (event.currentTarget.paused && !event.currentTarget.ended) play()
        }}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)} />
      {failed ? <a href={clip}>Open match footage</a> : (
        <div className="replay-controls">
          <button type="button" onClick={toggle} aria-label={playing ? 'Pause replay' : 'Play replay'}>
            <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d={playing ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2l13 8-13 8z'} />
            </svg>
          </button>
          <span>{clock(time)}</span>
          <input type="range" aria-label="Replay position" min={0} max={duration} step={1 / 30}
            style={{ backgroundSize: `${duration ? 100 * time / duration : 0}% 3px, 100% 3px` }}
            disabled={!duration} value={time} aria-valuetext={`${clock(time)} of ${clock(duration)}`}
            onChange={(event) => {
              manual.current = true
              video.current!.currentTime = event.currentTarget.valueAsNumber
              setTime(event.currentTarget.valueAsNumber)
            }} />
          <span>{duration ? clock(duration) : '–:––'}</span>
          <button type="button" aria-label={slow ? '0.5× speed, switch to normal speed' : '1× speed, switch to half speed'} onClick={() => {
            manual.current = true
            video.current!.playbackRate = slow ? 1 : .5
            track('replay_speed', { playback_rate: video.current!.playbackRate })
            setSlow(!slow)
          }}>{slow ? '0.5×' : '1×'}</button>
        </div>
      )}
    </figure>
  )
}
