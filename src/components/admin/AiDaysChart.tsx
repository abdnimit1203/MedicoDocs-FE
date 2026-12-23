'use client'

import React, { useState } from 'react'
import { formatDate } from '@/lib/dates'
import { AiDay } from './types'

const SHARED = '#008A7C'
const OWN = '#C98500'

/** AI requests per day: shared key at the bottom, people's own keys on top. */
export function AiDaysChart({ days }: { days: AiDay[] }) {
  const [active, setActive] = useState<number | null>(null)
  const most = Math.max(...days.map((d) => d.shared + d.own))
  const total = days.reduce((sum, d) => sum + d.shared + d.own, 0)
  if (total === 0) return <p className="text-muted">No AI requests in these {days.length} days.</p>
  const shown = active === null ? null : days[active]

  return (
    <div>
      <ul className="flex flex-wrap gap-x-5 text-[15px] text-muted">
        <li className="flex items-center gap-2"><span aria-hidden className="w-3 h-3 rounded-sm" style={{ background: SHARED }} /> Shared key</li>
        <li className="flex items-center gap-2"><span aria-hidden className="w-3 h-3 rounded-sm" style={{ background: OWN }} /> Own keys</li>
      </ul>
      <p className="mt-2 min-h-6 text-[15px] tabular-nums" aria-live="polite">
        {shown
          ? <><span className="font-semibold">{formatDate(shown.day)}</span>: {shown.shared} shared, {shown.own} own</>
          : <span className="text-muted">{total} in {days.length} days, {most} on the busiest day</span>}
      </p>
      <div className="mt-2 flex items-end h-36 border-b border-line" onPointerLeave={() => setActive(null)}>
        {days.map((d, i) => (
          <button
            key={d.day}
            type="button"
            aria-label={`${formatDate(d.day)}: ${d.shared} shared, ${d.own} own`}
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(i)}
            className={`flex-1 h-full flex flex-col justify-end items-center gap-0.5 rounded-t ${active === i ? 'bg-desk' : ''}`}
          >
            {d.own > 0 && <span className="w-[62%] max-w-6 rounded-t" style={{ background: OWN, height: `${(d.own / most) * 94}%`, minHeight: 2 }} />}
            {d.shared > 0 && <span className={`w-[62%] max-w-6 ${d.own ? '' : 'rounded-t'}`} style={{ background: SHARED, height: `${(d.shared / most) * 94}%`, minHeight: 2 }} />}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-sm text-muted tabular-nums">
        <span>{formatDate(days[0].day)}</span>
        <span>{formatDate(days[days.length - 1].day)}</span>
      </div>
      <details className="mt-2 text-[15px]">
        <summary className="cursor-pointer text-leaf font-semibold">Show as a table</summary>
        <table className="mt-2 w-full tabular-nums text-left">
          <thead className="text-muted"><tr><th className="font-semibold">Day</th><th className="font-semibold">Shared</th><th className="font-semibold">Own</th></tr></thead>
          <tbody>{[...days].reverse().map((d) => <tr key={d.day} className="border-t border-line"><td className="py-1">{formatDate(d.day)}</td><td>{d.shared}</td><td>{d.own}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  )
}
