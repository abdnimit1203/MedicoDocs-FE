'use client'

import React from 'react'
import { ExternalLink } from 'lucide-react'
import { IMedicalRecord, IMedicineItem, MedicineInfo } from '@/lib/api'
import { formatDate } from '@/lib/dates'
import { isUnclear } from '@/lib/records'
import { useMedicineInfo } from '@/lib/useMedicineInfo'

export const Shown = ({ value }: { value?: string }) =>
  isUnclear(value) ? <span className="px-1 bg-unsure-wash text-unsure font-normal">could not read, check the paper</span> : <>{value}</>

/** The sheet itself: off-white, a little shadow, two soft folds. */
export function Paper({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`bg-[#FDFDFB] shadow-sheet ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(to bottom, transparent 49.8%, rgb(27 36 33 / 0.05) 50%, transparent 50.3%), linear-gradient(to right, transparent 49.8%, rgb(27 36 33 / 0.035) 50%, transparent 50.3%)',
      }}
    >
      {children}
    </div>
  )
}

export const RxMark = () => <p aria-hidden className="font-serif italic font-bold text-3xl leading-none text-leaf-dark">℞</p>

/**
 * MedEx's own search page. A plain link the reader follows: its terms do not
 * allow programs to collect its data, so nothing is fetched from it.
 */
function medexUrl(m: IMedicineItem): string {
  const name = m.name.replace(/^(tab(let)?|cap(sule)?|syp|syr(up)?|susp|inj(ection)?|supp|oint)\b[.\s:-]*/i, '')
  const strength = isUnclear(m.strength) ? '' : m.strength ?? ''
  return `https://medex.com.bd/search?search=${encodeURIComponent(`${name} ${strength}`.trim())}`
}

/** What the brand contains, and a way to check it. */
export function MedicineReference({ medicine, info }: { medicine: IMedicineItem; info: MedicineInfo | null }) {
  if (!medicine.name?.trim() || isUnclear(medicine.name)) return null
  return (
    <p className="text-sm text-muted">
      {info && <>Contains <span className="text-ink">{info.generic}</span>{info.company && `, ${info.company.replace(/\.$/, '')}`}. </>}
      <a href={medexUrl(medicine)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 py-1 font-semibold text-leaf hover:underline underline-offset-4 whitespace-nowrap">
        See on MedEx <ExternalLink aria-hidden className="w-3.5 h-3.5" />
      </a>
    </p>
  )
}

/** Reads "1+0+1" as morning, noon and night. Anything else is left exactly as written. */
export function dosesOf(frequency?: string): [string, string, string] | null {
  const amount = '([\\d০-৯]+(?:[./][\\d০-৯]+)?|[½¼])'
  const match = new RegExp(`^\\s*${amount}\\s*([+-])\\s*${amount}\\s*\\2\\s*${amount}\\s*$`).exec(frequency ?? '')
  return match && [match[1], match[3], match[4]]
}

function Doses({ frequency }: { frequency: string }) {
  const doses = dosesOf(frequency)
  if (!doses) return <p className="font-semibold first-letter:uppercase"><Shown value={frequency} /></p>
  return (
    <dl aria-label={`Written as ${frequency}`} className="inline-grid grid-cols-3 rounded border border-leaf/40 divide-x divide-leaf/40 text-center overflow-hidden">
      {['Morning', 'Noon', 'Night'].map((time, i) => {
        const none = /^[0০]$/.test(doses[i])
        return (
          <div key={time} className={`px-3 py-1 ${none ? 'text-muted' : 'bg-leaf-wash text-leaf-dark'}`}>
            <dt className="text-[13px] leading-tight">{time}</dt>
            <dd className="font-bold text-lg leading-tight">{none ? <span aria-label="none">–</span> : doses[i]}</dd>
          </div>
        )
      })}
    </dl>
  )
}

/** The saved prescription, laid out like the paper it came from. */
export function PrescriptionPaper({ record }: { record: Partial<IMedicalRecord> & { medicines: IMedicineItem[] } }) {
  const infoFor = useMedicineInfo(record.medicines.map((m) => m.name))
  const anyInfo = record.medicines.some((m) => infoFor(m.name))

  return (
    <Paper className="px-4 sm:px-6 pt-5 pb-5">
      <header className="flex flex-wrap justify-between gap-x-6 gap-y-1 pb-3 border-b-2 border-leaf text-leaf-dark">
        <div>
          <p className="font-bold text-xl leading-tight">{record.doctorName ? <Shown value={record.doctorName} /> : 'Doctor not noted'}</p>
          {record.doctorSpecialty && <p className="text-[15px]"><Shown value={record.doctorSpecialty} /></p>}
        </div>
        {record.clinicLocation && <p className="text-[15px] sm:text-right sm:max-w-[50%]"><Shown value={record.clinicLocation} /></p>}
      </header>
      <dl className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-2.5 border-b border-leaf/40">
        <div><dt className="inline text-muted text-[15px]">Name: </dt><dd className="inline font-semibold">{record.patientName} <span className="font-normal text-muted">({record.relationship})</span></dd></div>
        {record.visitDate && <div><dt className="inline text-muted text-[15px]">Date: </dt><dd className="inline font-semibold tabular-nums">{formatDate(record.visitDate)}</dd></div>}
      </dl>

      <section aria-label="Medicines" className="pt-4">
        <RxMark />
        {record.medicines.length === 0 && <p className="mt-3 text-muted">No medicines typed in yet. Press Edit to add them.</p>}
        <ol className="mt-1">
          {record.medicines.map((m, i) => (
            <li key={i} className="grid grid-cols-[1.75rem_1fr] py-4 border-b border-dashed border-leaf/40 last:border-0 last:pb-1">
              <span className="font-bold text-leaf-dark text-lg leading-snug tabular-nums">{i + 1}.</span>
              <div className="space-y-2 min-w-0">
                <div>
                  <h3 className="text-lg font-bold leading-snug break-words">
                    <Shown value={m.name} /> {m.strength && <span className="font-semibold whitespace-nowrap"><Shown value={m.strength} /></span>}
                  </h3>
                  <MedicineReference medicine={m} info={infoFor(m.name)} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {m.frequency && <Doses frequency={m.frequency} />}
                  {(m.instructions || m.duration) && (
                    <div>
                      {m.instructions && <p className="first-letter:uppercase"><Shown value={m.instructions} /></p>}
                      {m.duration && <p><span className="text-muted">For </span><span className="font-semibold"><Shown value={m.duration.replace(/^for\s+/i, '')} /></span></p>}
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {record.followUpDate && <p className="mt-3 pt-3 border-t border-leaf/40"><span className="text-muted">Come back on </span><span className="font-semibold">{formatDate(record.followUpDate)}</span></p>}
      {anyInfo && <p className="mt-3 pt-3 border-t border-leaf/40 text-sm text-muted">“Contains” comes from a public list that is a few years old. Go by the paper and the pack.</p>}
    </Paper>
  )
}

const HEADINGS = 'C/C|Complaints?|O/E|Examination|On examination|Dx|D/D|Diagnosis|Adv|Advice|Tests?|Investigations?|History|H/O|Findings?|Impression|Comments?|Notes?|Follow[- ]?up'
const LONG_FORM: Record<string, string> = { 'c/c': 'Complaints', 'o/e': 'Examination', dx: 'Diagnosis', adv: 'Advice', 'h/o': 'History' }

/** Notes as separate points, with the doctor's headings picked out. */
export function Notes({ text }: { text: string }) {
  const lines = text
    // Older scans put every heading in one paragraph.
    .replace(new RegExp(`([.;,])\\s+(?=(?:${HEADINGS})\\s*:)`, 'gi'), '$1\n')
    .split('\n')
    .map((line) => line.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean)

  return (
    <dl className="divide-y divide-line">
      {lines.map((line, i) => {
        const match = new RegExp(`^(${HEADINGS})\\s*:\\s*(.+)$`, 'i').exec(line)
        return (
          <div key={i} className="py-2.5 first:pt-0 last:pb-0 sm:grid sm:grid-cols-[8rem_1fr] sm:gap-4">
            {match && <dt className="font-semibold text-leaf-dark">{LONG_FORM[match[1].toLowerCase()] ?? match[1]}</dt>}
            <dd className={`leading-relaxed break-words ${match ? '' : 'sm:col-span-2'}`}>{match ? match[2] : line}</dd>
          </div>
        )
      })}
    </dl>
  )
}
