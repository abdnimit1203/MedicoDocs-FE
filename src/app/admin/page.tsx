'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'react-hot-toast'
import { AlertTriangle, ArrowLeft, HardDrive, Loader2, RefreshCw, Search } from 'lucide-react'
import { AccountPanel } from '@/components/admin/AccountPanel'
import { AiDaysChart } from '@/components/admin/AiDaysChart'
import { AdminAccount, AdminOverview, formatBytes, spaceOf } from '@/components/admin/types'
import { Navbar } from '@/components/Navbar'
import { useAuth } from '@/context/AuthContext'
import { fetchWithAuth } from '@/lib/api'
import { formatDate, toDay } from '@/lib/dates'

const DAY = 24 * 60 * 60 * 1000
const FILTERS = {
  all: { label: 'Everyone', test: () => true },
  look: { label: 'Worth a look', test: (a: AdminAccount) => a.signs.length > 0 },
  warned: { label: 'Warned', test: (a: AdminAccount) => !!a.warning },
  blocked: { label: 'Blocked', test: (a: AdminAccount) => a.blocked },
}
const SORTS = {
  active: { label: 'Last active', value: (a: AdminAccount) => (a.lastActiveAt ? Date.parse(a.lastActiveAt) : 0) },
  joined: { label: 'Newest', value: (a: AdminAccount) => Date.parse(a.joinedAt) },
  ai: { label: 'Most AI use', value: (a: AdminAccount) => a.aiWeek },
  space: { label: 'Most space', value: spaceOf },
}

const within = (value: string | null, days: number) => !!value && Date.now() - Date.parse(value) < days * DAY
const day = (value: string | null) => (value ? formatDate(toDay(new Date(value))) : 'Not known')

function Badges({ account: a }: { account: AdminAccount }) {
  return (
    <>
      {a.blocked && <span className="px-2 py-0.5 rounded bg-rx text-white text-sm font-semibold">Blocked</span>}
      {!a.blocked && a.warning && <span className="px-2 py-0.5 rounded bg-unsure-wash text-unsure text-sm font-semibold">{a.warning.seenAt ? 'Warned, read' : 'Warned'}</span>}
      {a.signs.length > 0 && <AlertTriangle aria-label="Worth a look" className="w-4 h-4 text-unsure" />}
    </>
  )
}

export default function AdminPage() {
  const { user, authInitializing, getToken, logout } = useAuth()
  const router = useRouter()
  const [data, setData] = useState<AdminOverview | null>(null)
  const [error, setError] = useState('')
  const [refused, setRefused] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<keyof typeof FILTERS>('all')
  const [sort, setSort] = useState<keyof typeof SORTS>('active')
  const [open, setOpen] = useState<string | null>(null)
  const [measuring, setMeasuring] = useState('')

  useEffect(() => {
    if (!authInitializing && !user) router.replace('/admin/login')
  }, [user, authInitializing, router])

  const load = useCallback(async () => {
    setError('')
    try {
      setData((await fetchWithAuth('/admin/overview', await getToken())).data)
    } catch (err: any) {
      setRefused(err.status === 403)
      setError(err.message)
    }
    // getToken is recreated on every auth render but always reads the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const uid = user?.uid
  useEffect(() => {
    if (uid) load()
  }, [uid, load])

  const replace = useCallback((account: AdminAccount) => {
    setData((d) => d && { ...d, accounts: d.accounts.map((a) => (a.uid === account.uid ? account : a)) })
  }, [])
  const close = useCallback(() => setOpen(null), [])

  const accounts = useMemo(() => data?.accounts ?? [], [data])
  const shown = useMemo(() => {
    const words = query.toLowerCase().trim()
    return accounts
      .filter((a) => FILTERS[filter].test(a) && `${a.name} ${a.email}`.toLowerCase().includes(words))
      .sort((a, b) => SORTS[sort].value(b) - SORTS[sort].value(a))
  }, [accounts, query, filter, sort])

  const measureAll = async () => {
    let failed = 0
    for (const [i, a] of accounts.entries()) {
      setMeasuring(`${i + 1} of ${accounts.length}`)
      try {
        replace((await fetchWithAuth(`/admin/users/${encodeURIComponent(a.uid)}/photos`, await getToken(), { method: 'POST' })).data.account)
      } catch {
        failed++
      }
    }
    setMeasuring('')
    if (failed) toast.error(`${failed} could not be measured. Try again in a minute.`)
    else toast.success('Photo space measured')
  }

  const sum = (pick: (a: AdminAccount) => number) => accounts.reduce((total, a) => total + pick(a), 0)
  const unmeasured = accounts.filter((a) => !a.photosCountedAt).length
  const totals = [
    { label: 'People', value: accounts.length, note: `${accounts.filter((a) => within(a.joinedAt, 7)).length} joined this week` },
    { label: 'Active this week', value: accounts.filter((a) => within(a.lastActiveAt, 7)).length, note: `${accounts.filter((a) => a.blocked).length} blocked` },
    { label: 'Records', value: sum((a) => a.records), note: formatBytes(sum((a) => a.recordBytes)) },
    { label: 'Photo space', value: formatBytes(sum((a) => a.photoBytes)), note: unmeasured ? `${unmeasured} people not measured yet` : `${sum((a) => a.photos)} photos` },
  ]

  return (
    <div className="min-h-screen pb-10">
      <Navbar />
      <main className="max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/dashboard#settings" className="btn-text"><ArrowLeft className="w-4 h-4" /> Settings</Link>
            <h1 className="text-2xl font-bold">Admin</h1>
          </div>
          {data && (
            <div className="flex gap-2">
              <button onClick={measureAll} disabled={!!measuring} className="btn-plain">
                {measuring ? <Loader2 className="w-4 h-4 animate-spin" /> : <HardDrive className="w-4 h-4" />}
                {measuring ? `Measuring ${measuring}` : 'Measure photo space'}
              </button>
              <button onClick={load} aria-label="Refresh" className="btn-plain px-3"><RefreshCw className="w-4 h-4" /></button>
            </div>
          )}
        </div>

        {error && (
          <div role="alert" className="sheet p-5 flex flex-wrap items-center justify-between gap-3">
            <p>{error}</p>
            {refused
              ? <button onClick={logout} className="btn-plain">Sign in with another account</button>
              : <button onClick={load} className="btn-plain">Try again</button>}
          </div>
        )}
        {!data && !error && <div className="sheet h-80 animate-pulse" />}

        {data && (
          <>
            <dl className="sheet grid grid-cols-2 lg:grid-cols-4 divide-line max-lg:[&>*:nth-child(-n+2)]:border-b [&>*:nth-child(odd)]:border-r lg:[&>*:nth-child(2)]:border-r [&>*]:border-line">
              {totals.map((t) => (
                <div key={t.label} className="p-4 sm:p-5">
                  <dt className="text-[15px] text-muted">{t.label}</dt>
                  <dd className="text-2xl sm:text-3xl font-bold">{t.value}</dd>
                  <dd className="text-sm text-muted">{t.note}</dd>
                </div>
              ))}
            </dl>

            <section className="sheet p-4 sm:p-5">
              <h2 className="text-lg font-bold mb-2">AI requests, last 14 days</h2>
              <AiDaysChart days={data.days} />
              <p className="mt-3 text-sm text-muted">Each person gets {data.limits.sharedAi} shared requests and {data.limits.uploads} photo uploads a day.</p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold">People</h2>
              <div className="grid sm:grid-cols-[1fr_12rem] gap-2">
                <div className="relative">
                  <Search aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
                  <input type="search" aria-label="Search people" placeholder="Name or email" value={query} onChange={(e) => setQuery(e.target.value)} className="field pl-10" />
                </div>
                <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className="field">
                  {Object.entries(SORTS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
                </select>
              </div>
              <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
                {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((id) => (
                  <button key={id} onClick={() => setFilter(id)} aria-pressed={filter === id} className={`px-3 min-h-10 rounded-md border text-[15px] font-semibold ${filter === id ? 'bg-ink border-ink text-white' : 'bg-white border-line text-muted hover:text-ink'}`}>
                    {FILTERS[id].label} ({accounts.filter(FILTERS[id].test).length})
                  </button>
                ))}
              </div>

              <div className="sheet overflow-hidden">
                <div aria-hidden className="hidden md:grid grid-cols-[2.4fr_1fr_1fr_1fr_1fr] gap-4 px-4 py-2 bg-desk/70 text-sm font-semibold text-muted">
                  <span>Person</span><span>Last active</span><span>Records</span><span>AI, 7 days</span><span>Space</span>
                </div>
                <ul className="divide-y divide-line">
                  {shown.map((a) => (
                    <li key={a.uid}>
                      <button onClick={() => setOpen(a.uid)} className="w-full text-left px-4 py-3 grid grid-cols-3 md:grid-cols-[2.4fr_1fr_1fr_1fr_1fr] gap-x-4 gap-y-1 md:items-center hover:bg-desk/60">
                        <span className="col-span-3 md:col-span-1 min-w-0">
                          <span className="flex flex-wrap items-center gap-2"><span className="font-semibold truncate max-w-full">{a.name || a.email}</span><Badges account={a} /></span>
                          {a.name && <span className="block text-[15px] text-muted truncate">{a.email}</span>}
                        </span>
                        <span className="hidden md:block tabular-nums">{day(a.lastActiveAt)}</span>
                        <span className="tabular-nums">{a.records}<span className="md:hidden text-muted"> {a.records === 1 ? 'record' : 'records'}</span></span>
                        <span className="tabular-nums">{a.aiWeek}<span className="md:hidden text-muted"> AI</span></span>
                        <span className="tabular-nums">{formatBytes(spaceOf(a))}{!a.photosCountedAt && <span className="text-muted">+</span>}</span>
                      </button>
                    </li>
                  ))}
                  {shown.length === 0 && <li className="p-5 text-muted">Nobody here.</li>}
                </ul>
              </div>
              <p className="text-sm text-muted">
                You see how much people use, never what is in their records.{unmeasured > 0 && ' A + means their photos have not been measured yet.'}
              </p>
            </section>
          </>
        )}
      </main>
      {open && <AccountPanel key={open} uid={open} onClose={close} onChange={replace} />}
    </div>
  )
}
