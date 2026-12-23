'use client'

import React, { useState } from 'react'
import { toast } from 'react-hot-toast'
import { AlertTriangle, Ban } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { fetchWithAuth } from '@/lib/api'

/** A warning or block from the admin, shown above everything else. */
export function AccountNotice() {
  const { dbUser, getToken } = useAuth()
  const [seen, setSeen] = useState('')

  if (dbUser?.blocked) {
    return (
      <div role="alert" className="mb-4 p-4 rounded-lg bg-rx-wash border border-rx/40 flex gap-3">
        <Ban aria-hidden className="w-6 h-6 shrink-0 text-rx" />
        <div>
          <p className="font-bold">Your account is blocked</p>
          <p>{dbUser.blockReason}</p>
          <p className="mt-1 text-[15px] text-muted">You can still read, download and delete your records. You cannot add records or use the AI.</p>
        </div>
      </div>
    )
  }

  const warning = dbUser?.warning
  if (!warning || seen === warning.sentAt) return null

  const dismiss = async () => {
    try {
      await fetchWithAuth('/account/warning/seen', await getToken(), { method: 'POST' })
      setSeen(warning.sentAt)
    } catch (err: any) {
      toast.error(err.message)
    }
  }

  return (
    <div role="alert" className="mb-4 p-4 rounded-lg bg-unsure-wash border border-unsure-line flex gap-3">
      <AlertTriangle aria-hidden className="w-6 h-6 shrink-0 text-unsure" />
      <div>
        <p className="font-bold">A message from MedicoDocs</p>
        <p className="whitespace-pre-line break-words">{warning.message}</p>
        <button onClick={dismiss} className="btn-plain mt-3">I understand</button>
      </div>
    </div>
  )
}
