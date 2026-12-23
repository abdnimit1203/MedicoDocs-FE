'use client'

import React, { useState } from 'react'
import { toast } from 'react-hot-toast'
import { Ban } from 'lucide-react'
import { NoticeCard } from './NoticeCard'
import { useAuth } from '@/context/AuthContext'
import { fetchWithAuth } from '@/lib/api'
import { formatBytes } from '@/lib/photo'

const PHOTO_WARNING_BYTES = 100 * 1024 * 1024

/** A message or block from the admin, on top of every tab. A message stays until it is answered. */
export function AccountNotice({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { dbUser, getToken, refreshAccount } = useAuth()
  const [refusing, setRefusing] = useState(false)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  if (!dbUser) return null
  const { notice } = dbUser

  const answer = async (value: 'yes' | 'no') => {
    setBusy(true)
    try {
      await fetchWithAuth('/account/notice/answer', await getToken(), {
        method: 'POST',
        body: JSON.stringify({ answer: value, reply: value === 'no' ? reply : '', sentAt: notice!.sentAt }),
      })
      await refreshAccount()
      setRefusing(false)
      setReply('')
      toast.success('Your answer was sent.')
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const roomy = dbUser.photoBytes < PHOTO_WARNING_BYTES
  if (!dbUser.blocked && !notice && roomy) return null

  return (
    <div className="shrink-0 max-h-[55%] overflow-y-auto mb-4 space-y-3 max-md:[main.flex>&]:m-3">
      {dbUser.blocked && (
        <div role="alert" className="p-4 rounded-lg bg-rx-wash border border-rx/40 flex gap-3">
          <Ban aria-hidden className="w-6 h-6 shrink-0 text-rx" />
          <div className="min-w-0">
            <p className="font-bold">Your account is blocked</p>
            <p className="break-words">{dbUser.blockReason}</p>
            <p className="mt-1 text-[15px] text-muted">You can still read, download and delete your records. You cannot add records or use the AI.</p>
          </div>
        </div>
      )}
      {notice && (
        <div role="alert">
          <NoticeCard kind={notice.kind} message={notice.message}>
            {refusing ? (
              <form onSubmit={(e) => { e.preventDefault(); answer('no') }} className="mt-3">
                <label htmlFor="notice-reply" className="label">Tell us why (you can leave this empty)</label>
                <textarea id="notice-reply" rows={2} maxLength={300} value={reply} onChange={(e) => setReply(e.target.value)} className="field" />
                <div className="mt-2 flex gap-2">
                  <button type="submit" disabled={busy} className="btn-primary">Send</button>
                  <button type="button" onClick={() => setRefusing(false)} disabled={busy} className="btn-plain">Back</button>
                </div>
              </form>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => answer('yes')} disabled={busy} className="btn-primary">Yes, I understand</button>
                <button onClick={() => setRefusing(true)} disabled={busy} className="btn-plain">No</button>
              </div>
            )}
          </NoticeCard>
        </div>
      )}
      {!roomy && !dbUser.blocked && !notice && (
        <div className="p-3 rounded-lg bg-white border border-unsure-line flex flex-wrap items-center justify-between gap-2">
          <p>Your photos take {formatBytes(dbUser.photoBytes)}. Deleting old ones keeps the typed text.</p>
          <button onClick={onOpenSettings} className="btn-plain">Make space</button>
        </div>
      )}
    </div>
  )
}
