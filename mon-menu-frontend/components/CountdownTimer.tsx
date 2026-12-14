'use client'

import { useState, useEffect, Fragment } from 'react'

const TARGET_DATE = new Date('2026-04-15T23:59:59')

interface TimeLeft {
  days: number
  hours: number
  minutes: number
  seconds: number
}

function calcTimeLeft(): TimeLeft | null {
  const diff = TARGET_DATE.getTime() - Date.now()
  if (diff <= 0) return null
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  }
}

export function CountdownTimer() {
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setTimeLeft(calcTimeLeft())
    const id = setInterval(() => setTimeLeft(calcTimeLeft()), 1000)
    return () => clearInterval(id)
  }, [])

  if (!mounted || timeLeft === null) return null

  const units = [
    { label: 'Dias', value: timeLeft.days },
    { label: 'Horas', value: timeLeft.hours },
    { label: 'Min', value: timeLeft.minutes },
    { label: 'Seg', value: timeLeft.seconds },
  ]

  return (
    <div className="flex items-center justify-center gap-2 mt-4">
      {units.map(({ label, value }, i) => (
        <Fragment key={label}>
          <div className="flex flex-col items-center">
            <div className="bg-zinc-950 border border-purple-500/40 rounded-xl px-4 py-2.5 min-w-[68px] text-center shadow-lg shadow-purple-900/20">
              <span className="text-3xl font-black text-white tabular-nums leading-none">
                {String(value).padStart(2, '0')}
              </span>
            </div>
            <span className="text-[10px] text-zinc-500 font-bold mt-1.5 uppercase tracking-widest">
              {label}
            </span>
          </div>
          {i < units.length - 1 && (
            <span className="text-2xl font-black text-purple-500 mb-5 select-none">:</span>
          )}
        </Fragment>
      ))}
    </div>
  )
}
