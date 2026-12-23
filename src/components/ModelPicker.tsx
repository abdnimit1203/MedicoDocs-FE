'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Check, Gauge, ScanSearch, Zap } from 'lucide-react'
import { CHAT_MODELS } from '@/lib/chatModels'

const ICONS = [Zap, Gauge, ScanSearch]

/** A small round button that opens the list of models. */
export function ModelPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const index = Math.max(0, CHAT_MODELS.findIndex((m) => m.id === value))
  const Icon = ICONS[index]

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => !boxRef.current?.contains(e.target as Node) && setOpen(false)
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`AI model: ${CHAT_MODELS[index].name}. Change`}
        title={`AI model: ${CHAT_MODELS[index].name}`}
        className="w-11 h-11 inline-flex items-center justify-center rounded-full bg-leaf-wash text-leaf-dark hover:bg-leaf hover:text-white transition-colors"
      >
        <Icon className="w-5 h-5" />
      </button>
      {open && (
        <div role="group" aria-label="AI model" className="absolute bottom-full left-0 mb-3 w-72 p-1.5 rounded-xl bg-white border border-line shadow-sheet z-20">
          {CHAT_MODELS.map((m, i) => {
            const RowIcon = ICONS[i]
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={i === index}
                onClick={() => { onChange(m.id); setOpen(false) }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left ${i === index ? 'bg-leaf-wash' : 'hover:bg-desk'}`}
              >
                <RowIcon aria-hidden className="w-5 h-5 text-leaf-dark shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold leading-tight">{m.name}</span>
                  <span className="block text-sm text-muted leading-snug">{m.about}</span>
                </span>
                {i === index && <Check aria-hidden className="w-4 h-4 text-leaf-dark" />}
              </button>
            )
          })}
          <p className="px-3 pt-1.5 pb-1 text-sm text-muted">If one is busy, another answers for it.</p>
        </div>
      )}
    </div>
  )
}
