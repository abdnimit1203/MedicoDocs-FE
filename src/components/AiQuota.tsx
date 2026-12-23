'use client'

import React, { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { AiSettings, fetchWithAuth } from '@/lib/api'
import { formatTime } from '@/lib/dates'

/** One line on which key is in use and what is left. Changing `refreshKey` reads it again. */
export function AiQuota({ refreshKey, onOpenSettings, className = '' }: { refreshKey?: unknown; onOpenSettings: () => void; className?: string }) {
  const { getToken } = useAuth()
  const [settings, setSettings] = useState<AiSettings | null>(null)

  useEffect(() => {
    let current = true
    getToken()
      .then((token) => fetchWithAuth('/settings/ai', token))
      .then((res) => current && setSettings(res.data))
      .catch(() => {})
    return () => {
      current = false
    }
    // getToken is recreated on every auth render but always reads the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey])

  if (!settings) return null
  const { ownKey, usage } = settings
  const own = ownKey?.status === 'active'
  const left = Math.max(0, usage.sharedLimit - usage.shared)
  const finished = own ? usage.ownLimitHit : usage.sharedLimitHit || left === 0

  const text = finished
    ? `${own ? 'Your key’s limit is' : 'Your shared requests are'} used up until ${formatTime(usage.resetsAt)}.`
    : own
      ? `Your own key, ${usage.own} used today`
      : `Shared key, ${left} of ${usage.sharedLimit} left today.`

  return (
    <button type="button" onClick={onOpenSettings} className={`text-left text-sm hover:underline underline-offset-4 ${finished ? 'text-unsure font-semibold' : 'text-muted'} ${className}`}>
      {text}
      {!own && <span className="font-semibold text-leaf"> Use your own key</span>}
    </button>
  )
}
