'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { AlertTriangle, Ban, Loader2, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { fetchWithAuth } from '@/lib/api'
import { formatDate, formatTime, toDay } from '@/lib/dates'
import { AiDaysChart } from './AiDaysChart'
import { AccountDetail, AdminAccount, formatBytes } from './types'

const READY_WARNINGS = [
  { label: 'Too many AI requests', text: 'You are using far more AI requests than other people, so others cannot use the shared key. Please slow down, or add your own free Google key in Settings.' },
  { label: 'Too many photos', text: 'You have uploaded a very large number of photos. Please keep only prescriptions and test reports here, and delete what you do not need.' },
  { label: 'Not medical', text: 'MedicoDocs is only for prescriptions and medical reports. Please remove anything else, or your account may be blocked.' },
]

const ACTIONS = { warn: 'Warned', clear_warning: 'Warning removed', block: 'Blocked', unblock: 'Unblocked' }

const moment = (value: string) => `${formatDate(toDay(new Date(value)))}, ${formatTime(value)}`

export function AccountPanel({ uid, onClose, onChange }: { uid: string; onClose: () => void; onChange: (account: AdminAccount) => void }) {
  const { getToken } = useAuth()
  const [detail, setDetail] = useState<AccountDetail | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')

  const call = useCallback(async (path: string, options: RequestInit = {}) => {
    const res = await fetchWithAuth(`/admin/users/${encodeURIComponent(uid)}${path}`, await getToken(), options)
    setDetail(res.data)
    return res.data as AccountDetail
    // getToken is recreated on every auth render but always reads the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  useEffect(() => {
    call('').catch((err) => setError(err.message))
  }, [call])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const act = async (name: string, path: string, method: 'POST' | 'DELETE', done: string, body?: object) => {
    setBusy(name)
    try {
      onChange((await call(path, { method, ...(body && { body: JSON.stringify(body) }) })).account)
      if (body) setMessage('')
      toast.success(done)
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setBusy('')
    }
  }

  const a = detail?.account
  const facts = a && [
    ['Joined', formatDate(toDay(new Date(a.joinedAt)))],
    ['Last active', a.lastActiveAt ? moment(a.lastActiveAt) : 'Not known'],
    ['Signs in with', a.provider === 'google.com' ? 'Google' : 'Email and password'],
    ['Records', `${a.records} (${formatBytes(a.recordBytes)})`],
    ['Photos', a.photosCountedAt ? `${a.photos} (${formatBytes(a.photoBytes)})` : 'Not measured yet'],
    ['AI today', `${a.sharedToday} shared, ${a.ownToday} own`],
  ]

  return (
    <div className="fixed inset-0 z-50 bg-ink/50 flex items-end sm:items-stretch sm:justify-end" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="account-title" onClick={(e) => e.stopPropagation()} className="bg-white w-full sm:max-w-lg max-h-[94dvh] sm:max-h-none rounded-t-lg sm:rounded-none flex flex-col">
        <div className="flex items-start justify-between gap-3 pl-5 pr-2 py-3 border-b border-line">
          <div className="min-w-0">
            <h2 id="account-title" className="text-lg font-bold break-words">{a ? a.name || a.email : 'Account'}</h2>
            {a?.name && <p className="text-[15px] text-muted break-all">{a.email}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="icon-btn"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto">
          {error && <p role="alert">{error}</p>}
          {!a && !error && <div className="h-64 rounded-md bg-desk animate-pulse" />}
          {a && detail && (
            <>
              {a.blocked && <p className="p-3 rounded-md bg-rx-wash border border-rx/30"><span className="font-bold">Blocked.</span> {a.blockReason}</p>}
              {a.signs.length > 0 && (
                <div className="p-3 rounded-md bg-unsure-wash border border-unsure-line">
                  <p className="font-semibold">Worth a look</p>
                  <ul className="list-disc pl-5">{a.signs.map((s) => <li key={s}>{s}</li>)}</ul>
                </div>
              )}

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                {facts!.map(([label, value]) => (
                  <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>
                ))}
              </dl>
              <button onClick={() => act('photos', '/photos', 'POST', 'Photo space measured')} disabled={!!busy} className="btn-plain">
                {busy === 'photos' && <Loader2 className="w-4 h-4 animate-spin" />} Measure photo space
              </button>

              <section>
                <h3 className="font-bold text-[17px] mb-2">AI requests, last 30 days</h3>
                <AiDaysChart days={detail.days} />
              </section>

              <section>
                <h3 className="font-bold text-[17px]">Warn or block</h3>
                {a.warning && (
                  <div className="mt-2 p-3 rounded-md border border-line text-[15px]">
                    <p className="whitespace-pre-line break-words">{a.warning.message}</p>
                    <p className="mt-1 text-muted">Sent {moment(a.warning.sentAt)}. {a.warning.seenAt ? `Read ${moment(a.warning.seenAt)}.` : 'Not read yet.'}</p>
                    <button onClick={() => act('clear', '/warn', 'DELETE', 'Warning removed')} disabled={!!busy} className="btn-text">Remove this warning</button>
                  </div>
                )}
                <label htmlFor="admin-message" className="label mt-3">Message to this person</label>
                <div className="mb-2 flex flex-wrap gap-2">
                  {READY_WARNINGS.map((w) => (
                    <button key={w.label} type="button" onClick={() => setMessage(w.text)} className="px-3 min-h-9 rounded-md border border-line text-sm hover:border-muted">{w.label}</button>
                  ))}
                </div>
                <textarea id="admin-message" rows={4} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} className="field" />
                <p className="mt-1 text-sm text-muted">They see this in the app. Blocked people can still read, download and delete their own records.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => act('warn', '/warn', 'POST', 'Warning sent', { message })} disabled={!!busy || !message.trim()} className="btn-plain">
                    <AlertTriangle className="w-4 h-4" /> Send warning
                  </button>
                  {a.blocked ? (
                    <button onClick={() => act('unblock', '/block', 'DELETE', 'Account unblocked')} disabled={!!busy} className="btn-primary">Unblock</button>
                  ) : (
                    <button
                      onClick={() => confirm(`Block ${a.email}?`) && act('block', '/block', 'POST', 'Account blocked', { message })}
                      disabled={!!busy || !message.trim()}
                      className="btn-primary"
                    >
                      <Ban className="w-4 h-4" /> Block
                    </button>
                  )}
                </div>
              </section>

              {detail.history.length > 0 && (
                <section>
                  <h3 className="font-bold text-[17px]">What was done before</h3>
                  <ul className="mt-1 divide-y divide-line">
                    {detail.history.map((h) => (
                      <li key={h._id} className="py-2 text-[15px]">
                        <span className="font-semibold">{ACTIONS[h.action]}</span> <span className="text-muted">{moment(h.createdAt)}, by {h.admin}</span>
                        {h.note && <span className="block break-words">{h.note}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
