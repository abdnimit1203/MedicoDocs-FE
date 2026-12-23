'use client'

import React from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { Conversation } from '@/lib/chatStore'
import { toDay } from '@/lib/dates'

const DAY = 24 * 60 * 60 * 1000

function groupOf(updatedAt: number): string {
  const day = toDay(new Date(updatedAt))
  if (day === toDay(new Date())) return 'Today'
  if (day === toDay(new Date(Date.now() - DAY))) return 'Yesterday'
  return Date.now() - updatedAt < 7 * DAY ? 'Last 7 days' : 'Older'
}

interface ChatHistoryProps {
  chats: Conversation[]
  activeId: string | null
  busy: boolean
  onNew: () => void
  onOpen: (id: string) => void
  onDelete: (id: string) => void
  onDeleteAll: () => void
  /** Only in the phone drawer. */
  onClose?: () => void
}

export function ChatHistory({ chats, activeId, busy, onNew, onOpen, onDelete, onDeleteAll, onClose }: ChatHistoryProps) {
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center gap-1 p-3 border-b border-line">
        <button onClick={onNew} className="btn-plain flex-1"><Plus className="w-4 h-4" /> New chat</button>
        {onClose && <button onClick={onClose} aria-label="Close" className="icon-btn"><X className="w-5 h-5" /></button>}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2">
        {chats.length === 0 && <p className="p-2 text-[15px] text-muted">Your past chats will show here.</p>}
        {chats.map((c, i) => {
          const group = groupOf(c.updatedAt)
          const title = c.messages[0]?.text || 'Empty chat'
          return (
            <React.Fragment key={c.id}>
              {(i === 0 || groupOf(chats[i - 1].updatedAt) !== group) && (
                <h2 className="px-2 pt-3 pb-1 first:pt-1 text-sm font-semibold text-muted">{group}</h2>
              )}
              <div className={`flex items-center rounded-lg ${c.id === activeId ? 'bg-leaf-wash' : 'hover:bg-desk'}`}>
                <button
                  onClick={() => onOpen(c.id)}
                  disabled={busy}
                  aria-current={c.id === activeId ? 'true' : undefined}
                  className="flex-1 min-w-0 min-h-11 pl-3 text-left text-[15px] truncate"
                >
                  {title}
                </button>
                <button onClick={() => onDelete(c.id)} disabled={busy} aria-label={`Delete chat: ${title}`} title="Delete" className="icon-btn hover:!text-rx">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </React.Fragment>
          )
        })}
      </div>

      {chats.length > 0 && (
        <div className="px-4 py-2 border-t border-line">
          <button onClick={onDeleteAll} disabled={busy} className="btn-text !text-rx"><Trash2 className="w-4 h-4" /> Delete all chats</button>
        </div>
      )}
    </div>
  )
}
