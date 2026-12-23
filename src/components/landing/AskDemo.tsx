'use client'

import React, { useState } from 'react'

const ASKED = [
  {
    q: 'When should she take the acidity medicine?',
    a: <><strong>Omeprazole 20 mg</strong>: one in the morning and one at night, before food, for 14 days.</>,
    source: 'Dr. Farhana Islam, 14/11/2026',
  },
  {
    q: 'Has her haemoglobin improved?',
    a: <>Yes. It was <strong>9.8 g/dL</strong> on 02/08/2026 and <strong>11.6 g/dL</strong> on 20/11/2026. The report’s range starts at 12.0, so it is still a little low.</>,
    source: 'CBC report, 20/11/2026',
  },
  {
    q: 'আম্মুর প্রেশারের ওষুধ কোনটা?',
    a: <><strong>Losartan 50 mg</strong>, প্রতিদিন সকালে ১টা। কত দিন খেতে হবে তা প্রেসক্রিপশনে লেখা নেই।</>,
    source: 'Dr. Farhana Islam, 14/11/2026',
  },
]

export function AskDemo() {
  const [open, setOpen] = useState(0)
  const { q, a, source } = ASKED[open]

  return (
    <div>
      <div className="border border-line rounded-lg p-5 sm:p-6 text-[17px] leading-relaxed min-h-[19rem] sm:min-h-[16rem] flex flex-col" aria-live="polite">
        <p className="ml-auto w-fit max-w-[88%] px-4 py-2.5 rounded-lg bg-desk">{q}</p>
        <p className="mt-5">
          {a} <span className="px-1.5 rounded bg-leaf-wash text-leaf-dark text-[13px] font-semibold">1</span>
        </p>
        <p className="mt-3 text-[15px] text-muted"><span className="font-semibold text-leaf-dark">1</span> {source}</p>
        <p className="mt-auto pt-4 text-sm text-muted">Example answers, from invented records</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Try an example question">
        {ASKED.map((item, i) => (
          <button
            key={item.q}
            type="button"
            aria-pressed={open === i}
            onClick={() => setOpen(i)}
            className={`px-3.5 min-h-11 rounded-md border text-[15px] text-left transition-colors ${
              open === i ? 'bg-leaf-dark border-leaf-dark text-white' : 'bg-white border-line hover:border-muted'
            }`}
          >
            {item.q}
          </button>
        ))}
      </div>
    </div>
  )
}
