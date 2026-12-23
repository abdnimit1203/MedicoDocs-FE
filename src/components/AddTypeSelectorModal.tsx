'use client'

import React, { useEffect } from 'react'
import { ChevronRight, FlaskConical, Pill, X } from 'lucide-react'
import { DocumentType } from '@/lib/api'

interface AddTypeSelectorModalProps {
  isOpen: boolean
  onClose: () => void
  onSelectType: (type: DocumentType) => void
}

const TYPES = [
  { type: 'prescription' as const, title: 'Prescription', text: 'Medicines and advice from a doctor', Icon: Pill, color: 'text-rx' },
  { type: 'test_report' as const, title: 'Test report', text: 'Blood test, urine test or other lab result', Icon: FlaskConical, color: 'text-leaf' },
]

export function AddTypeSelectorModal({ isOpen, onClose, onSelectType }: AddTypeSelectorModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/50 flex items-end sm:items-center justify-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="add-title" className="bg-white w-full max-w-md rounded-t-lg sm:rounded-lg shadow-sheet pb-4 sm:pb-0">
        <div className="flex items-center justify-between pl-5 pr-2 py-2 border-b border-line">
          <h2 id="add-title" className="text-lg font-bold">What are you adding?</h2>
          <button onClick={onClose} aria-label="Close" className="icon-btn"><X className="w-5 h-5" /></button>
        </div>
        {TYPES.map(({ type, title, text, Icon, color }, i) => (
          <button
            key={type}
            autoFocus={i === 0}
            onClick={() => onSelectType(type)}
            className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-desk border-b border-line last:border-0"
          >
            <Icon aria-hidden className={`w-6 h-6 shrink-0 ${color}`} />
            <span className="flex-1">
              <span className="block font-semibold text-[17px]">{title}</span>
              <span className="block text-muted">{text}</span>
            </span>
            <ChevronRight aria-hidden className="w-5 h-5 text-muted" />
          </button>
        ))}
      </div>
    </div>
  )
}
