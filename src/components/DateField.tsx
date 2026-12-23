'use client'

import React from 'react'
import DatePicker from 'react-datepicker'
import { FaRegCalendarAlt } from 'react-icons/fa'
import { toDay } from '@/lib/dates'
import 'react-datepicker/dist/react-datepicker.css'

interface DateFieldProps {
  id: string
  /** yyyy-MM-dd, or '' for none */
  value: string
  onChange: (day: string) => void
}

export function DateField({ id, value, onChange }: DateFieldProps) {
  return (
    <div className="relative">
      <FaRegCalendarAlt
        aria-hidden
        className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-4 h-4 text-muted pointer-events-none"
      />
      <DatePicker
        id={id}
        selected={value ? new Date(`${value}T00:00:00`) : null}
        onChange={(date: Date | null) => onChange(date ? toDay(date) : '')}
        dateFormat="dd/MM/yyyy"
        placeholderText="dd/mm/yyyy"
        maxDate={new Date()}
        showMonthDropdown
        showYearDropdown
        dropdownMode="select"
        autoComplete="off"
        className="field pl-10"
      />
    </div>
  )
}
