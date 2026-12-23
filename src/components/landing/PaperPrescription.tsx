import React from 'react'

const MEDICINES = [
  { text: 'Tab. Paracetamol 500 mg', dose: '1 + 1 + 1', note: 'after food, 5 days' },
  { text: 'Cap. Omeprazole 20 mg', dose: '1 + 0 + 1', note: 'before food, 14 days' },
  { text: 'Tab. Losartan 50 mg', dose: '1 + 0 + 0', note: 'contd.' },
]

/** A sample prescription drawn in HTML. The doctor and patient are invented. */
export function PaperPrescription({ active, onActive }: { active: number | null; onActive: (i: number | null) => void }) {
  return (
    <div
      role="img"
      aria-label="A sample handwritten prescription listing three medicines"
      className="relative bg-[#FDFDFB] shadow-sheet px-5 sm:px-7 pt-5 pb-6 text-[#22324a] select-none"
      style={{
        // Two soft folds, the way paper looks after living in a file.
        backgroundImage:
          'linear-gradient(to bottom, transparent 49.7%, rgb(27 36 33 / 0.07) 50%, transparent 50.6%), linear-gradient(to right, transparent 49.7%, rgb(27 36 33 / 0.05) 50%, transparent 50.5%)',
      }}
    >
      <div className="flex justify-between gap-4 border-b-2 border-leaf pb-2 text-leaf-dark leading-tight">
        <div>
          <p className="font-bold text-base sm:text-lg">Dr. Farhana Islam</p>
          <p className="text-[11px] sm:text-xs">MBBS, FCPS (Medicine)</p>
        </div>
        <div className="text-right text-[11px] sm:text-xs">
          <p className="font-bold">Sample General Hospital</p>
          <p>Visiting hours: 5:00 PM to 9:00 PM</p>
        </div>
      </div>

      <div className="flex justify-between gap-2 border-b border-leaf/40 py-1.5 text-[11px] sm:text-xs text-leaf-dark items-baseline">
        <span>Name: <span className="font-hand text-xl sm:text-2xl leading-none text-[#22324a]">Rahima Khatun</span></span>
        <span>Age: <span className="font-hand text-xl sm:text-2xl leading-none text-[#22324a]">58</span></span>
        <span>Date: <span className="font-hand text-xl sm:text-2xl leading-none text-[#22324a]">14/11/26</span></span>
      </div>

      <div className="grid grid-cols-[30%_1fr] min-h-[17rem] sm:min-h-[20rem]">
        <div className="border-r border-leaf/40 pr-2 pt-3 font-hand text-xl sm:text-2xl leading-[1.15]">
          <p className="underline">C/C</p>
          <p>Fever 3 d</p>
          <p>Headache</p>
          <p className="mt-3 underline">O/E</p>
          <p>BP 150/90</p>
          <p>Temp 101</p>
          <p className="mt-3 underline">Adv.</p>
          <p>CBC</p>
        </div>
        <div className="pl-4 sm:pl-5 pt-2">
          <p className="font-serif italic font-bold text-3xl text-leaf-dark">℞</p>
          <ol className="font-hand text-[1.35rem] sm:text-[1.6rem] leading-[1.02] space-y-3 mt-1">
            {MEDICINES.map((m, i) => (
              <li
                key={m.text}
                onMouseEnter={() => onActive(i)}
                onMouseLeave={() => onActive(null)}
                onClick={() => onActive(i)}
                className={`-mx-2 px-2 rounded-sm transition-colors ${active === i ? 'bg-[#FFE680]/70' : ''}`}
                style={{ transform: `rotate(${[-1.2, 0.5, -0.6][i]}deg)` }}
              >
                {i + 1}. {m.text}
                <span className="block pl-5">
                  <span className="tracking-wide">{m.dose}</span>
                  <span className="pl-3">{m.note}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="flex justify-between items-end">
        <p className="text-[11px] text-muted font-sans">Sample. Not a real doctor or patient.</p>
        <svg aria-hidden viewBox="0 0 120 40" className="w-24 h-8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M4 28c8-18 16-24 18-18s-10 22-6 22 12-20 18-20-6 18-1 18 9-12 13-12-3 11 2 11 8-9 12-9 1 8 6 8 14-14 22-16M10 35c30-5 60-7 98-6" />
        </svg>
      </div>
    </div>
  )
}
