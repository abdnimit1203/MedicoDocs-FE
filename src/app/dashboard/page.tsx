'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FileText, Loader2, Plus, Search, X } from 'lucide-react'
import { AccountNotice } from '@/components/AccountNotice'
import { AddTypeSelectorModal } from '@/components/AddTypeSelectorModal'
import { AssistantChat } from '@/components/AssistantChat'
import { MedicalTimeline } from '@/components/MedicalTimeline'
import { Navbar, NavTab } from '@/components/Navbar'
import { RecordCard } from '@/components/RecordCard'
import { RecordModal } from '@/components/RecordModal'
import { SettingsView } from '@/components/SettingsView'
import { TrendsView } from '@/components/TrendsView'
import { useAuth } from '@/context/AuthContext'
import { DocumentType, fetchWithAuth, IMedicalRecord } from '@/lib/api'
import { useVisibleArea } from '@/lib/useVisibleArea'
import { isTestReport, listPeople, matchesSearch, personKey, recordDate } from '@/lib/records'

const TABS: NavTab[] = ['records', 'trends', 'ask', 'settings']
const TYPES = [
  { id: 'all', label: 'All' },
  { id: 'prescription', label: 'Prescriptions' },
  { id: 'test_report', label: 'Test reports' },
] as const

const yearOf = (r: IMedicalRecord) => new Date(recordDate(r)).getUTCFullYear()

export default function DashboardPage() {
  const { user, authInitializing, getToken, logout } = useAuth()
  const router = useRouter()

  const [tab, setTab] = useState<NavTab>('records')
  const [records, setRecords] = useState<IMedicalRecord[] | null>(null)
  const [error, setError] = useState('')

  const [query, setQuery] = useState('')
  const [type, setType] = useState<(typeof TYPES)[number]['id']>('all')
  const [person, setPerson] = useState('')
  const [byMonth, setByMonth] = useState(false)

  const [choosingType, setChoosingType] = useState(false)
  const [open, setOpen] = useState<{ type: DocumentType; record: IMedicalRecord | null } | null>(null)

  useEffect(() => {
    if (!authInitializing && !user) router.replace('/login')
  }, [user, authInitializing, router])

  // The tab lives in the address (#ask), so refresh and the back button keep your place.
  useEffect(() => {
    const read = () => {
      const hash = window.location.hash.slice(1) as NavTab
      setTab(TABS.includes(hash) ? hash : 'records')
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])

  // The chat fills the screen and scrolls inside itself, so the page behind it must not move.
  const chatting = tab === 'ask'
  const area = useVisibleArea(chatting)
  const keyboard = chatting && !!area?.keyboard

  const goTo = (next: NavTab) => {
    window.location.hash = next
    window.scrollTo(0, 0)
  }

  const load = useCallback(async () => {
    setError('')
    try {
      const res = await fetchWithAuth('/records', await getToken())
      setRecords(res.data ?? [])
    } catch (err: any) {
      if (err.status === 401) logout()
      else setError(err.message)
    }
    // getToken and logout are recreated each render but always act on the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const userId = user?.uid
  useEffect(() => {
    if (userId) load()
  }, [userId, load])

  const all = useMemo(() => records ?? [], [records])
  const people = useMemo(() => listPeople(all), [all])
  const shown = useMemo(
    () =>
      all.filter(
        (r) =>
          (type === 'all' || isTestReport(r) === (type === 'test_report')) &&
          (!person || personKey(r.patientName) === person) &&
          matchesSearch(r, query)
      ),
    [all, type, person, query]
  )
  const filtered = !!query.trim() || type !== 'all' || !!person

  const save = async (data: Partial<IMedicalRecord>) => {
    await fetchWithAuth(data._id ? `/records/${data._id}` : '/records', await getToken(), {
      method: data._id ? 'PUT' : 'POST',
      body: JSON.stringify(data),
    })
    await load()
  }

  const remove = async (id: string) => {
    await fetchWithAuth(`/records/${id}`, await getToken(), { method: 'DELETE' })
    await load()
  }

  const removePhoto = async (id: string) => {
    const { data } = await fetchWithAuth('/records/photos', await getToken(), { method: 'DELETE', body: JSON.stringify({ recordIds: [id] }) })
    if (data.failed) throw new Error('The photo could not be deleted. Please try again.')
    await load()
  }

  const openRecord = (record: IMedicalRecord) =>
    setOpen({ record, type: isTestReport(record) ? 'test_report' : 'prescription' })

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 aria-label="Loading" className="w-7 h-7 animate-spin text-rx" />
      </div>
    )
  }

  return (
    <div
      className={chatting ? 'fixed inset-x-0 top-0 h-dvh flex flex-col overflow-hidden' : 'min-h-screen pb-24 md:pb-10'}
      style={chatting && area ? { top: area.top, height: area.height } : undefined}
    >
      {!keyboard && <Navbar activeTab={tab} onTabChange={goTo} onAdd={() => setChoosingType(true)} />}

      <main
        className={
          chatting
            ? `flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col md:px-4 md:py-5 ${keyboard ? '' : 'max-md:pb-[calc(4.1rem+env(safe-area-inset-bottom))]'}`
            : 'max-w-4xl mx-auto px-3 sm:px-4 py-4 sm:py-6'
        }
      >
        <AccountNotice onOpenSettings={() => goTo('settings')} />
        {error && (
          <div role="alert" className="sheet p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
            <p>{error}</p>
            <button onClick={load} className="btn-plain">Try again</button>
          </div>
        )}

        {tab === 'ask' && (
          <AssistantChat userId={user.uid} records={all} onOpenRecord={openRecord} onOpenSettings={() => goTo('settings')} compact={keyboard} />
        )}
        {tab === 'trends' && <TrendsView records={all} onOpenRecord={openRecord} />}
        {tab === 'settings' && <SettingsView records={all} onRecordsChanged={load} />}

        {tab === 'records' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-2xl font-bold">Records</h1>
              {all.length > 0 && (
                <Link href="/summary" className="btn-plain"><FileText className="w-4 h-4" /> Summary for a doctor</Link>
              )}
            </div>

            {all.length > 0 && (
              <>
                <div className="grid sm:grid-cols-[1fr_14rem] gap-2">
                  <div className="relative">
                    <Search aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
                    <input
                      type="search"
                      aria-label="Search records"
                      placeholder="Medicine, doctor, test or hospital"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="field pl-10 [&::-webkit-search-cancel-button]:hidden"
                    />
                    {query && (
                      <button onClick={() => setQuery('')} aria-label="Clear search" className="icon-btn absolute right-0.5 top-0.5"><X className="w-4 h-4" /></button>
                    )}
                  </div>
                  <select aria-label="Person" value={person} onChange={(e) => setPerson(e.target.value)} className="field">
                    <option value="">Everyone</option>
                    {people.map((p) => <option key={p.key} value={p.key}>{p.name} ({p.count})</option>)}
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div role="group" aria-label="Type of record" className="flex rounded-md border border-line bg-white overflow-hidden">
                    {TYPES.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setType(t.id)}
                        aria-pressed={type === t.id}
                        className={`px-3 sm:px-4 min-h-10 text-[15px] font-semibold border-r border-line last:border-0 ${type === t.id ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 min-h-10 text-[15px] cursor-pointer">
                    <input type="checkbox" checked={byMonth} onChange={(e) => setByMonth(e.target.checked)} className="w-4 h-4 accent-rx" />
                    Show by month
                  </label>
                </div>
              </>
            )}

            {!records && !error ? (
              <div className="sheet divide-y divide-line" aria-label="Loading records">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="p-4 space-y-2 animate-pulse">
                    <div className="h-5 w-1/2 bg-desk rounded" />
                    <div className="h-4 w-3/4 bg-desk rounded" />
                  </div>
                ))}
              </div>
            ) : shown.length > 0 ? (
              byMonth ? (
                <MedicalTimeline records={shown} onSelectRecord={openRecord} />
              ) : (
                <div className="sheet overflow-hidden divide-y divide-line">
                  {shown.map((r, i) => (
                    <React.Fragment key={r._id}>
                      {(i === 0 || yearOf(shown[i - 1]) !== yearOf(r)) && (
                        <h2 className="px-4 py-1.5 bg-desk/70 font-bold tabular-nums">{yearOf(r)}</h2>
                      )}
                      <RecordCard record={r} onClick={openRecord} />
                    </React.Fragment>
                  ))}
                </div>
              )
            ) : filtered ? (
              <div className="sheet p-6">
                <p className="font-semibold text-lg">Nothing matches that</p>
                <button onClick={() => { setQuery(''); setType('all'); setPerson('') }} className="btn-plain mt-3">Show all records</button>
              </div>
            ) : (
              records && (
                <div className="sheet p-6 sm:p-10">
                  <h2 className="text-xl font-bold">Start with the prescription on top of the pile</h2>
                  <p className="mt-2 text-muted max-w-prose">
                    Take a photo of it. MedicoDocs types out the medicines and doses, and you check them against the paper before saving.
                  </p>
                  <button onClick={() => setChoosingType(true)} className="btn-primary mt-5"><Plus className="w-5 h-5" /> Add your first record</button>
                </div>
              )
            )}
          </div>
        )}
      </main>

      <AddTypeSelectorModal
        isOpen={choosingType}
        onClose={() => setChoosingType(false)}
        onSelectType={(docType) => {
          setChoosingType(false)
          setOpen({ type: docType, record: null })
        }}
      />
      <RecordModal
        isOpen={!!open}
        initialDocumentType={open?.type}
        record={open?.record}
        existingRecords={all}
        onClose={() => setOpen(null)}
        onSave={save}
        onDelete={remove}
        onDeletePhoto={removePhoto}
        onOpenSettings={() => goTo('settings')}
      />
    </div>
  )
}
