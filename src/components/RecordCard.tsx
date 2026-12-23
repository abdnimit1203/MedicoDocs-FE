'use client'

import React from 'react'
import { IMedicalRecord } from '@/lib/api'
import { formatDate } from '@/lib/dates'
import { isOutOfRange, isPhotoOnly, isTestReport, recordDate } from '@/lib/records'
import { FlaskConical, Pill } from 'lucide-react'

interface RecordCardProps {
  record: IMedicalRecord
  onClick: (record: IMedicalRecord) => void
}

/** One line of the medical file: date, what it is, who it is for, and what it says. */
export function RecordCard({ record, onClick }: RecordCardProps) {
  const isReport = isTestReport(record)
  const Icon = isReport ? FlaskConical : Pill
  const title = isReport
    ? record.testName || 'Test report'
    : record.doctorName || record.clinicLocation || 'Prescription'
  const place = isReport ? record.labName : [record.doctorSpecialty, record.clinicLocation].filter(Boolean).join(', ')

  const outOfRange = (record.testResults ?? []).filter(isOutOfRange)
  const items = isReport
    ? outOfRange.map((t) => `${t.parameter} ${t.value}`)
    : (record.medicines ?? []).map((m) => m.name)
  const detail = items.length > 0 ? items.slice(0, 3).join(', ') : record.medicinesOrNotes
  const more = items.length - 3
  const image = record.imageRef?.thumbnail || record.imageRef?.url

  return (
    <button
      type="button"
      onClick={() => onClick(record)}
      className="w-full text-left grid grid-cols-[1fr_auto] sm:grid-cols-[6.5rem_1fr_auto] gap-x-4 px-4 py-3.5 hover:bg-desk/60 transition-colors"
    >
      <span className="hidden sm:block pt-0.5 text-[15px] tabular-nums text-muted">{formatDate(recordDate(record))}</span>

      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <Icon aria-hidden className={`w-4 h-4 shrink-0 ${isReport ? 'text-leaf' : 'text-rx'}`} />
          <span className="font-semibold text-[17px] leading-snug truncate">{title}</span>
        </span>
        <span className="block text-[15px] text-muted truncate">
          <span className="sm:hidden tabular-nums">{formatDate(recordDate(record))}, </span>
          {record.patientName}
          {place && <span className="hidden sm:inline">, {place}</span>}
        </span>
        {isPhotoOnly(record) && (
          <span className="mt-1 inline-block px-2 py-0.5 rounded bg-unsure-wash text-unsure text-sm font-semibold">{isReport ? 'Results' : 'Medicines'} not typed in yet</span>
        )}
        {detail && (
          <span className="block mt-1 text-[15px] line-clamp-2">
            {isReport && outOfRange.length > 0 && <span className="text-muted">Outside range: </span>}
            {detail}
            {more > 0 && <span className="text-muted"> and {more} more</span>}
          </span>
        )}
      </span>

      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" loading="lazy" className="w-12 h-16 object-cover object-top rounded border border-line bg-white" />
      ) : (
        <span aria-hidden className="w-12" />
      )}
    </button>
  )
}
