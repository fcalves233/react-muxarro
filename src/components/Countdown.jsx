import { useEffect, useState } from 'react'

const MINUTE = 60 * 1000

function remainingParts(target) {
  const ms = target.getTime() - Date.now()
  if (ms <= 0) return null
  const totalMinutes = Math.ceil(ms / MINUTE)
  return {
    days: Math.floor(totalMinutes / (60 * 24)),
    hours: Math.floor(totalMinutes / 60) % 24,
    minutes: totalMinutes % 60,
  }
}

const pad = (value) => String(value).padStart(2, '0')

/** Days / hours / minutes until `target`. Renders `fallback` once the moment has passed. */
function Countdown({ target, label, units, fallback = null, children }) {
  const [parts, setParts] = useState(() => remainingParts(target))

  useEffect(() => {
    if (!parts) return undefined
    const timer = window.setInterval(() => setParts(remainingParts(target)), 15 * 1000)
    return () => window.clearInterval(timer)
  }, [target, parts])

  if (!parts) return fallback

  return (
    <>
      {children}
      <div className="countdown" role="timer" aria-label={label}>
        <div><b>{pad(parts.days)}</b><span>{units.days}</span></div>
        <div><b>{pad(parts.hours)}</b><span>{units.hours}</span></div>
        <div><b>{pad(parts.minutes)}</b><span>{units.minutes}</span></div>
      </div>
    </>
  )
}

export default Countdown
