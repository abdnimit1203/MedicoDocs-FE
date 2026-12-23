'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { Ban, Loader2, MessageSquareText, X, Zap } from 'lucide-react'
import { askFirst } from '@/components/ConfirmDialog'
import { NoticeCard } from '@/components/NoticeCard'
import { useAuth } from '@/context/AuthContext'
import { fetchWithAuth } from '@/lib/api'
import { formatDate, formatTime, toDay } from '@/lib/dates'
import { formatBytes } from '@/lib/photo'
import { AiDaysChart } from './AiDaysChart'
import { AccountDetail, AdminAccount, AdminTool, nameOf } from './types'

const READY_TEXT = [
  { label: 'Too many AI requests', text: 'You are using far more AI requests than other people, so others cannot use the shared key. Will you slow down, or add your own free Google key in Settings?' },
  { label: 'Too many photos', text: 'Your photos take a lot of space. Will you delete old ones in Settings? The typed medicines and results stay.' },
  { label: 'Not medical', text: 'MedicoDocs is only for prescriptions and medical reports. Will you remove anything else? Otherwise your account may be blocked.' },
]

const TOOLS: { id: AdminTool; label: string; Icon: typeof Ban }[] = [
  { id: 'message', label: 'Message', Icon: MessageSquareText },
  { id: 'ai', label: 'AI limit', Icon: Zap },
  { id: 'block', label: 'Block', Icon: Ban },
]

const ACTIONS = {
  message: 'Message sent', warning: 'Warning sent', take_back: 'Message taken back', answer: 'They answered',
  block: 'Blocked', unblock: 'Unblocked', ai_limit: 'AI limit set',
}

const moment = (value: string) => `${formatDate(toDay(new Date(value)))}, ${formatTime(value)}`

interface AccountPanelProps {
  uid: string
  tool: AdminTool
  sharedLimit: number
  onClose: () => void
  onChange: (account: AdminAccount) => void
}

export function AccountPanel({ uid, tool: firstTool, sharedLimit, onClose, onChange }: AccountPanelProps) {
  const { getToken } = useAuth()
  const [detail, setDetail] = useState<AccountDetail | null>(null)
  const [error, setError] = useState('')
  const [tool, setTool] = useState(firstTool)
  const [kind, setKind] = useState<'message' | 'warning'>('message')
  const [message, setMessage] = useState('')
  const [reason, setReason] = useState('')
  const [limit, setLimit] = useState('')
  const [busy, setBusy] = useState(false)

  const call = useCallback(async (path: string, options: RequestInit = {}) => {
    const res = await fetchWithAuth(`/admin/users/${encodeURIComponent(uid)}${path}`, await getToken(), options)
    setDetail(res.data)
    return res.data as AccountDetail
    // getToken is recreated on every auth render but always reads the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  useEffect(() => {
    call('').then((d) => setLimit(String(d.account.aiLimit ?? ''))).catch((err) => setError(err.message))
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

  const act = async (path: string, method: 'POST' | 'PUT' | 'DELETE', done: string, body?: object) => {
    setBusy(true)
    try {
      onChange((await call(path, { method, ...(body && { body: JSON.stringify(body) }) })).account)
      toast.success(done)
      return true
    } catch (err: any) {
      toast.error(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const a = detail?.account
  const facts = a && [
    ['Joined', formatDate(toDay(new Date(a.joinedAt)))],
    ['Last active', a.lastActiveAt ? moment(a.lastActiveAt) : 'Not known'],
    ['Signs in with', a.provider === 'google.com' ? 'Google' : 'Email and password'],
    ['AI today', `${a.sharedToday} shared, ${a.ownToday} own`],
    ['Records', `${a.records} (${formatBytes(a.recordBytes)})`],
    ['Photos', a.photosCountedAt ? `${a.photos} (${formatBytes(a.photoBytes)})` : 'Not measured yet'],
  ]

  return (
    <div className="fixed inset-0 z-50 bg-ink/50 flex items-end sm:items-stretch sm:justify-end" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="account-title" onClick={(e) => e.stopPropagation()} className="bg-white w-full sm:max-w-lg max-h-[94dvh] sm:max-h-none rounded-t-lg sm:rounded-none flex flex-col">
        <div className="flex items-start justify-between gap-3 pl-5 pr-2 py-3 border-b border-line">
          <div className="min-w-0">
            <h2 id="account-title" className="text-lg font-bold break-words">{a ? nameOf(a) : 'Account'}</h2>
            {a?.name && <p className="text-[15px] text-muted break-all">{a.email}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="icon-btn"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto overscroll-contain">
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

              <section>
                <div role="group" aria-label="What to do" className="grid grid-cols-3 rounded-md border border-line overflow-hidden">
                  {TOOLS.map(({ id, label, Icon }) => (
                    <button key={id} onClick={() => setTool(id)} aria-pressed={tool === id} className={`min-h-11 inline-flex items-center justify-center gap-2 text-[15px] font-semibold border-r border-line last:border-0 ${tool === id ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}>
                      <Icon aria-hidden className="w-4 h-4" /> {id === 'block' && a.blocked ? 'Unblock' : label}
                    </button>
                  ))}
                </div>

                {tool === 'message' && (
                  <div className="mt-4 space-y-3">
                    {a.notice && (
                      <div className="p-3 rounded-md border border-line text-[15px]">
                        <p className="font-semibold">
                          {a.notice.answer === 'yes' ? 'They answered: Yes, I understand' : a.notice.answer === 'no' ? 'They answered: No' : 'Waiting for their answer'}
                        </p>
                        {a.notice.reply && <p className="break-words">“{a.notice.reply}”</p>}
                        <p className="mt-1 text-muted break-words">You wrote on {moment(a.notice.sentAt)}: {a.notice.message}</p>
                        <button onClick={() => act('/notice', 'DELETE', a.notice?.answer ? 'Cleared' : 'Message taken back')} disabled={busy} className="btn-text">{a.notice.answer ? 'Clear this' : 'Take it back'}</button>
                      </div>
                    )}
                    <div className="flex gap-5">
                      {(['message', 'warning'] as const).map((k) => (
                        <label key={k} className="flex items-center gap-2 min-h-9 cursor-pointer">
                          <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="w-4 h-4 accent-rx" />
                          {k === 'message' ? 'Friendly message' : 'Warning'}
                        </label>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {READY_TEXT.map((w) => (
                        <button key={w.label} type="button" onClick={() => setMessage(w.text)} className="px-3 min-h-9 rounded-md border border-line text-sm hover:border-muted">{w.label}</button>
                      ))}
                    </div>
                    <textarea aria-label="Your message" placeholder="Write something they can answer with yes or no" rows={4} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} className="field" />
                    {message.trim() && (
                      <div>
                        <p className="mb-1 text-sm text-muted">Preview. This stays on top of their app until they answer; the buttons only work for them.</p>
                        <NoticeCard kind={kind} message={message}>
                          <p className="mt-3 flex gap-2 text-sm text-muted select-none">
                            <span className="px-3 py-1.5 rounded-md border border-dashed border-muted/60">Yes, I understand</span>
                            <span className="px-3 py-1.5 rounded-md border border-dashed border-muted/60">No</span>
                          </p>
                        </NoticeCard>
                      </div>
                    )}
                    <button onClick={async () => (await act('/notice', 'POST', 'Sent', { kind, message })) && setMessage('')} disabled={busy || !message.trim()} className="btn-primary">
                      Send {kind}
                    </button>
                  </div>
                )}

                {tool === 'ai' && (
                  <form
                    onSubmit={(e) => { e.preventDefault(); act('/ai-limit', 'PUT', 'AI limit saved', { limit: limit.trim() === '' ? null : Number(limit) }) }}
                    className="mt-4 space-y-3"
                  >
                    <p>Now: <span className="font-semibold">{a.aiLimit === null ? `${sharedLimit} shared requests a day (normal)` : a.aiLimit === 0 ? 'only their own key' : `${a.aiLimit} shared requests a day`}</span></p>
                    <label className="block">
                      <span className="label">Shared requests a day</span>
                      <input type="number" min={0} max={1000} step={1} value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={`${sharedLimit}`} className="field !w-32" />
                    </label>
                    <p className="text-sm text-muted">0 means they can only use their own Google key. Leave it empty for the normal limit.</p>
                    <button type="submit" disabled={busy} className="btn-primary">Save limit</button>
                  </form>
                )}

                {tool === 'block' && (
                  <div className="mt-4 space-y-3">
                    <p>Blocked people can still read, download and delete their own records. They cannot add records or use the AI.</p>
                    {a.blocked ? (
                      <button onClick={() => act('/block', 'DELETE', 'Account unblocked')} disabled={busy} className="btn-primary">Unblock</button>
                    ) : (
                      <>
                        <label className="block">
                          <span className="label">Reason (they will see it)</span>
                          <textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="field" />
                        </label>
                        <button
                          onClick={async () => (await askFirst({ title: 'Block this account?', text: a.email, yes: 'Yes, block' })) && (await act('/block', 'POST', 'Account blocked', { message: reason })) && setReason('')}
                          disabled={busy || !reason.trim()}
                          className="btn-primary"
                        >
                          <Ban className="w-4 h-4" /> Block this account
                        </button>
                      </>
                    )}
                  </div>
                )}
              </section>

              <section>
                <h3 className="font-bold text-[17px] mb-2">Usage</h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                  {facts!.map(([label, value]) => (
                    <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>
                  ))}
                </dl>
                <button onClick={() => act('/photos', 'POST', 'Photo space measured')} disabled={busy} className="btn-text mt-2">
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />} Measure photo space again
                </button>
              </section>

              <section>
                <h3 className="font-bold text-[17px] mb-2">AI requests, last 30 days</h3>
                <AiDaysChart days={detail.days} />
              </section>

              {detail.history.length > 0 && (
                <section>
                  <h3 className="font-bold text-[17px]">What happened before</h3>
                  <ul className="mt-1 divide-y divide-line">
                    {detail.history.map((h) => (
                      <li key={h._id} className="py-2 text-[15px]">
                        <span className="font-semibold">{ACTIONS[h.action] ?? h.action}</span> <span className="text-muted">{moment(h.createdAt)}{h.action !== 'answer' && `, by ${h.admin}`}</span>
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
