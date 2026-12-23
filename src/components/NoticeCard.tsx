import React from 'react'
import { AlertTriangle, MessageSquareText } from 'lucide-react'

export interface Notice {
  kind: 'message' | 'warning'
  message: string
  sentAt: string
}

/** How an admin's message looks to the person who gets it. */
export function NoticeCard({ kind, message, children }: Pick<Notice, 'kind' | 'message'> & { children: React.ReactNode }) {
  const warning = kind === 'warning'
  const Icon = warning ? AlertTriangle : MessageSquareText
  return (
    <div className={`p-4 rounded-lg border flex gap-3 ${warning ? 'bg-unsure-wash border-unsure-line' : 'bg-leaf-wash border-leaf/30'}`}>
      <Icon aria-hidden className={`w-6 h-6 shrink-0 ${warning ? 'text-unsure' : 'text-leaf-dark'}`} />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{warning ? 'A warning from MedicoDocs' : 'A message from MedicoDocs'}</p>
        <p className="whitespace-pre-line break-words">{message}</p>
        {children}
      </div>
    </div>
  )
}
