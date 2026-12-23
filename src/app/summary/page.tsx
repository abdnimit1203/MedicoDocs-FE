'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Printer } from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { useAuth } from '@/context/AuthContext'
import { fetchWithAuth, IMedicalRecord } from '@/lib/api'
import { formatDate, toDay } from '@/lib/dates'
import { isOutOfRange, isTestReport, isUnclear, listPeople, personKey, recordDate } from '@/lib/records'

const PERIODS = [
  { value: '12', label: 'Last 12 months' },
  { value: '36', label: 'Last 3 years' },
  { value: '0', label: 'Everything' },
]

const clean = (value?: string) => (isUnclear(value) ? '(unclear)' : value ?? '')

/** A printable page for a new doctor, built straight from saved records. No AI involved. */
export default function SummaryPage() {
  const { user, authInitializing, getToken } = useAuth()
  const router = useRouter()
  const [records, setRecords] = useState<IMedicalRecord[] | null>(null)
  const [error, setError] = useState('')
  const [chosen, setChosen] = useState('')
  const [period, setPeriod] = useState('12')

  useEffect(() => {
    if (authInitializing) return
    if (!user) return router.replace('/login')
    getToken()
      .then((token) => fetchWithAuth('/records', token))
      .then((res) => setRecords(res.data ?? []))
      .catch((err) => setError(err.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authInitializing])

  const people = useMemo(() => listPeople(records ?? []), [records])
  const person = people.find((p) => p.key === chosen) ?? people[0]

  const mine = useMemo(() => {
    const since = new Date()
    since.setMonth(since.getMonth() - Number(period))
    return (records ?? []).filter(
      (r) => personKey(r.patientName) === person?.key && (period === '0' || new Date(recordDate(r)) >= since)
    )
  }, [records, person, period])

  const prescriptions = mine.filter((r) => !isTestReport(r))
  const reports = mine.filter(isTestReport)

  return (
    <div className="min-h-screen print:bg-white">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-6 print:p-0">
        <div className="no-print mb-5 space-y-4">
          <Link href="/dashboard" className="btn-text"><ArrowLeft className="w-4 h-4" /> Records</Link>
          {people.length > 0 && (
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-40">
                <label htmlFor="sum-person" className="label">Person</label>
                <select id="sum-person" value={person?.key} onChange={(e) => setChosen(e.target.value)} className="field">
                  {people.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
                </select>
              </div>
              <div className="flex-1 min-w-40">
                <label htmlFor="sum-period" className="label">Period</label>
                <select id="sum-period" value={period} onChange={(e) => setPeriod(e.target.value)} className="field">
                  {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
              <button onClick={() => window.print()} disabled={mine.length === 0} className="btn-primary">
                <Printer className="w-4 h-4" /> Print or save as PDF
              </button>
            </div>
          )}
        </div>

        {error && <p role="alert" className="sheet p-5">{error}</p>}
        {!records && !error && <div className="sheet h-96 animate-pulse" />}
        {records && people.length === 0 && <p className="sheet p-5">Add a record first, and the summary will build itself.</p>}

        {person && (
          <article className="bg-white border border-line rounded-sm shadow-sheet p-6 sm:p-10 print:border-0 print:shadow-none print:p-0">
            <header className="flex flex-wrap justify-between gap-2 border-b-2 border-ink pb-3">
              <div>
                <h1 className="text-2xl font-bold">{person.name}</h1>
                <p className="text-muted">Medical summary, {PERIODS.find((p) => p.value === period)!.label.toLowerCase()}</p>
              </div>
              <p className="text-muted">Printed {formatDate(toDay(new Date()))}</p>
            </header>

            {mine.length === 0 && <p className="py-6">No records in this period. Choose a longer one.</p>}

            {prescriptions.length > 0 && (
              <section className="mt-6">
                <h2 className="text-lg font-bold">Prescriptions</h2>
                {prescriptions.map((r) => (
                  <div key={r._id} className="mt-4 break-inside-avoid">
                    <p className="font-semibold">
                      {formatDate(recordDate(r))}
                      {r.doctorName && `, ${clean(r.doctorName)}`}
                      {r.doctorSpecialty && <span className="font-normal text-muted"> ({clean(r.doctorSpecialty)})</span>}
                    </p>
                    {r.medicinesOrNotes && <p className="whitespace-pre-line text-[15px]">{clean(r.medicinesOrNotes)}</p>}
                    {!!r.medicines?.length && (
                      <table className="mt-1.5 w-full text-[15px]">
                        <tbody>
                          {r.medicines.map((m, i) => (
                            <tr key={i} className="border-t border-line align-top">
                              <td className="py-1 pr-3 font-semibold w-2/5">{clean(m.name)} {clean(m.strength)}</td>
                              <td className="py-1 pr-3">{[clean(m.frequency), clean(m.instructions)].filter(Boolean).join(', ')}</td>
                              <td className="py-1 text-right">{clean(m.duration)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                ))}
              </section>
            )}

            {reports.length > 0 && (
              <section className="mt-8">
                <h2 className="text-lg font-bold">Test reports</h2>
                {reports.map((r) => {
                  const outside = (r.testResults ?? []).filter(isOutOfRange)
                  return (
                    <div key={r._id} className="mt-4 break-inside-avoid">
                      <p className="font-semibold">
                        {formatDate(recordDate(r))}, {clean(r.testName) || 'Test report'}
                        {r.labName && <span className="font-normal text-muted"> ({clean(r.labName)})</span>}
                      </p>
                      {outside.length > 0 ? (
                        <table className="mt-1.5 w-full text-[15px]">
                          <tbody>
                            {outside.map((t, i) => (
                              <tr key={i} className="border-t border-line">
                                <td className="py-1 pr-3 w-2/5">{t.parameter}</td>
                                <td className="py-1 pr-3 font-semibold">{clean(t.value)} {t.unit} ({t.flag?.toLowerCase()})</td>
                                <td className="py-1 text-right text-muted">{t.referenceRange && `Range ${t.referenceRange}`}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <p className="text-[15px] text-muted">
                          {r.testResults?.length ? `${r.testResults.length} results, none marked outside range.` : clean(r.medicinesOrNotes)}
                        </p>
                      )}
                    </div>
                  )
                })}
              </section>
            )}

            <footer className="mt-8 pt-3 border-t border-line text-sm text-muted">
              Typed from the patient’s own papers with MedicoDocs. Please check against the originals before acting on it.
            </footer>
          </article>
        )}
      </main>
    </div>
  )
}
