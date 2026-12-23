'use client'

import React, { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { PaperPrescription } from './PaperPrescription'
import { Pill } from './Pill'

const TYPED = [
  { name: 'Paracetamol', strength: '500 mg', how: '1+1+1, after food', long: '5 days' },
  { name: 'Omeprazole', strength: '20 mg', how: '1+0+1, before food', long: '14 days' },
  { name: 'Losartan', strength: '50 mg', how: '1+0+0', long: null },
]

/** The paper and the typed record. Pointing at a medicine in one marks it in the other. */
export function HeroSample() {
  const [active, setActive] = useState<number | null>(null)

  return (
    <div className="relative max-w-xl mx-auto w-full mt-10 sm:mt-0 sm:pb-52 sm:pr-10">
      <div className="-rotate-[1.4deg]"><PaperPrescription active={active} onActive={setActive} /></div>

      <div className="relative -mt-6 ml-auto w-[88%] sm:absolute sm:mt-0 sm:bottom-0 sm:-right-2 sm:w-[18rem]">
        <div className="bg-white rounded-lg border border-line shadow-sheet p-4 sm:p-5">
          <p className="font-bold text-[17px]">Dr. Farhana Islam</p>
          <p className="text-[15px] text-muted">Rahima Khatun, 14/11/2026</p>
          <ul className="mt-2 divide-y divide-line border-t border-line text-[15px]">
            {TYPED.map((m, i) => (
              <li key={m.name}>
                <button
                  type="button"
                  aria-pressed={active === i}
                  aria-label={`Show ${m.name} on the paper`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  onClick={() => setActive(i)}
                  className={`block w-[calc(100%+1rem)] -mx-2 px-2 py-2 text-left rounded transition-colors ${active === i ? 'bg-leaf-wash' : ''}`}
                >
                  <span className="flex justify-between gap-3">
                    <span><span className="font-semibold">{m.name}</span> {m.strength}</span>
                    {m.long && <span className="text-muted whitespace-nowrap">{m.long}</span>}
                  </span>
                  <span className="block text-muted">{m.how}</span>
                  {!m.long && (
                    <span className="mt-1 flex items-center gap-1.5 px-2 py-1 rounded bg-unsure-wash text-unsure text-sm">
                      <AlertTriangle aria-hidden className="w-4 h-4 shrink-0" /> How long? Check the paper
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Pill kind="capsule" className="w-24 sm:w-32 right-2 -top-[5.75rem] sm:right-auto sm:top-auto sm:left-2 sm:bottom-16" />
      <Pill kind="tablet" className="w-16 sm:w-24 right-28 -top-[4.75rem] sm:right-auto sm:top-auto sm:left-36 sm:bottom-24" />
      <Pill kind="caplet" className="hidden sm:block sm:w-24 sm:left-28 sm:bottom-1" />
    </div>
  )
}
