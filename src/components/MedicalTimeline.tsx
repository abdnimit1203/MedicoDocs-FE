'use client'

import React, { useState, useMemo } from 'react'
import { IMedicalRecord } from '@/lib/api'
import { Calendar, ChevronRight } from 'lucide-react'

interface MedicalTimelineProps {
  records: IMedicalRecord[]
  onSelectRecord: (record: IMedicalRecord) => void
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

export function MedicalTimeline({ records, onSelectRecord }: MedicalTimelineProps) {
  // Extract unique years from records
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>()
    records.forEach((r) => {
      const dateStr = r.visitDate || r.prescriptionDate || r.createdAt
      if (dateStr) {
        const year = new Date(dateStr).getUTCFullYear()
        if (!isNaN(year)) yearsSet.add(year)
      }
    })
    const currentYear = new Date().getFullYear()
    yearsSet.add(currentYear)
    return Array.from(yearsSet).sort((a, b) => b - a)
  }, [records])

  const [selectedYear, setSelectedYear] = useState<number>(
    availableYears[0] || new Date().getFullYear()
  )

  // Group records for selected year by month
  const monthGroupedRecords = useMemo(() => {
    const grouped: Record<number, IMedicalRecord[]> = {}
    for (let m = 0; m < 12; m++) grouped[m] = []

    records.forEach((r) => {
      const dateStr = r.visitDate || r.prescriptionDate || r.createdAt
      if (!dateStr) return
      const date = new Date(dateStr)
      if (date.getUTCFullYear() === selectedYear) {
        const m = date.getUTCMonth()
        grouped[m].push(r)
      }
    })

    return grouped
  }, [records, selectedYear])

  return (
    <div className="bg-white border border-line rounded-lg p-4 space-y-4 w-full max-w-full min-w-0">
      {/* Timeline Header & Year Selector */}
      <div className="flex items-center justify-between border-b border-line pb-3 gap-2 w-full">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Calendar className="w-4 h-4 text-rx shrink-0" />
          <h3 className="font-bold text-[15px] text-ink truncate">
            By month
          </h3>
        </div>

        {/* Year Pills */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-[160px] sm:max-w-[200px] no-scrollbar shrink-0">
          {availableYears.map((year) => (
            <button
              key={year}
              onClick={() => setSelectedYear(year)}
              className={`px-2.5 py-1 text-[15px] font-semibold rounded-md border transition-all shrink-0 ${
                selectedYear === year
                  ? 'bg-rx text-white border-rx font-bold'
                  : 'bg-white text-muted border-line hover:text-ink'
              }`}
            >
              {year}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Timeline Spine */}
      <div className="relative pl-5 sm:pl-6 space-y-4 before:absolute before:left-2 sm:before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-line w-full min-w-0">
        {MONTH_NAMES.map((monthName, monthIdx) => {
          const monthRecords = monthGroupedRecords[monthIdx] || []
          const hasRecords = monthRecords.length > 0

          return (
            <div key={monthName} className="relative group w-full min-w-0">
              {/* Month Spine Bullet Marker */}
              <div
                className={`absolute -left-[20px] sm:-left-[21px] top-1 w-3 h-3 rounded-full border-2 transition-all ${
                  hasRecords
                    ? 'bg-leaf border-white ring-2 ring-leaf'
                    : 'bg-white border-muted'
                }`}
              />

              <div className="flex items-start gap-2 sm:gap-3 w-full min-w-0">
                {/* Month Name */}
                <span
                  className={`text-[15px] font-bold w-9 pt-0.5 shrink-0 ${
                    hasRecords ? 'text-rx' : 'text-muted'
                  }`}
                >
                  {monthName}
                </span>

                {/* Event Markers for Month */}
                <div className="flex-1 min-w-0 w-full">
                  {hasRecords ? (
                    <div className="flex flex-wrap gap-1.5 w-full">
                      {monthRecords.map((rec) => (
                        <button
                          key={rec._id}
                          onClick={() => onSelectRecord(rec)}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white hover:bg-rx-wash border border-line hover:border-rx/40 text-[15px] text-ink transition-all text-left group/btn max-w-full"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-rx shrink-0" />
                          <span className="font-semibold truncate max-w-[110px] xs:max-w-[140px] sm:max-w-[200px]">
                            {rec.patientName}, {rec.testName || rec.doctorName || 'Prescription'}
                          </span>
                          <ChevronRight className="w-3 h-3 text-muted group-hover/btn:text-rx transition-colors shrink-0" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="h-4 border-b border-dashed border-line" />
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
