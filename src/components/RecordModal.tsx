'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'react-hot-toast'
import { AlertTriangle, ExternalLink, FileSearch, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { DateField } from './DateField'
import { DocumentScanner } from './DocumentScanner'
import { LightboxViewer } from './LightboxViewer'
import { useAuth } from '@/context/AuthContext'
import { DocumentType, fetchWithAuth, IMedicalRecord, IMedicineItem, ITestResultItem, NEEDS_OWN_KEY } from '@/lib/api'
import { formatDate, toDay } from '@/lib/dates'
import { isOutOfRange, isUnclear } from '@/lib/records'

const RELATIONSHIPS = ['Self', 'Father', 'Mother', 'Wife', 'Husband', 'Child', 'Sibling', 'Other']
const FLAGS = ['NORMAL', 'HIGH', 'LOW', 'ABNORMAL']
const SPECIALTIES = [
  'General Medicine', 'Cardiology', 'Dermatology', 'Dentistry', 'Pediatrics', 'Orthopedics', 'Neurology',
  'ENT / Otolaryngology', 'Ophthalmology', 'Gynecology & Obstetrics', 'Psychiatry', 'Endocrinology',
  'Gastroenterology', 'Urology', 'Pulmonology', 'Rheumatology', 'Nephrology',
]

/**
 * Opens a Google search limited to medex.com.bd. Plain outbound link only:
 * MedEx has no public API or stable search URL to link to directly.
 */
function medicineSearchUrl(m: IMedicineItem): string {
  const words = [m.name, m.strength].filter((w) => w?.trim() && !isUnclear(w)).join(' ')
  return `https://www.google.com/search?q=${encodeURIComponent(`site:medex.com.bd ${words}`)}`
}

interface RecordModalProps {
  isOpen: boolean
  initialDocumentType?: DocumentType
  record?: IMedicalRecord | null
  existingRecords?: IMedicalRecord[]
  onClose: () => void
  onSave: (recordData: Partial<IMedicalRecord>) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onOpenSettings: () => void
}

type Draft = Partial<IMedicalRecord> & { medicines: IMedicineItem[]; testResults: ITestResultItem[] }

function toDraft(record: IMedicalRecord | null | undefined, type: DocumentType): Draft {
  if (!record) {
    return { documentType: type, patientName: '', relationship: 'Self', visitDate: toDay(new Date()), medicines: [], testResults: [] }
  }
  // Records from before "visit" was retired are shown as whichever type their data looks like.
  const looksLikeReport = !!record.testResults?.length || !!record.testName || !!record.labName
  const day = (value?: string) => value?.substring(0, 10) ?? ''
  return {
    ...record,
    documentType: record.documentType === 'visit' ? (looksLikeReport ? 'test_report' : 'prescription') : record.documentType || 'prescription',
    visitDate: day(record.visitDate),
    prescriptionDate: day(record.prescriptionDate),
    followUpDate: day(record.followUpDate),
    medicines: record.medicines ?? [],
    testResults: record.testResults ?? [],
  }
}

/** Input that turns yellow when the scanner could not read the text. */
function CheckedInput({ value = '', label, className = '', ...props }: { value?: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      aria-label={label}
      placeholder={props.placeholder ?? label}
      value={value}
      className={`field ${isUnclear(value) ? '!bg-unsure-wash !border-unsure-line text-unsure' : ''} ${className}`}
    />
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  )
}

const Shown = ({ value }: { value?: string }) =>
  isUnclear(value) ? <span className="px-1 bg-unsure-wash text-unsure font-normal">could not read, check the paper</span> : <>{value}</>

export function RecordModal({
  isOpen, initialDocumentType = 'prescription', record, existingRecords = [], onClose, onSave, onDelete, onOpenSettings,
}: RecordModalProps) {
  const { getToken } = useAuth()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Draft>(() => toDraft(null, initialDocumentType))
  const [dirty, setDirty] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [scanNote, setScanNote] = useState<{ ok: boolean; text: string; code?: string } | null>(null)
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null)
  const [zoomed, setZoomed] = useState(false)

  const reset = useCallback(() => {
    setDraft(toDraft(record, initialDocumentType))
    setEditing(!record)
    setDirty(false)
    setScanNote(null)
    setZoomed(false)
  }, [record, initialDocumentType])

  useEffect(() => {
    if (isOpen) reset()
  }, [isOpen, reset])

  const suggestions = useMemo(() => {
    const unique = (pick: (r: IMedicalRecord) => string | undefined, extra: string[] = []) => [
      ...new Set([...existingRecords.map(pick).filter((v): v is string => !!v && !isUnclear(v)), ...extra]),
    ]
    return {
      patients: unique((r) => r.patientName),
      doctors: unique((r) => r.doctorName),
      places: unique((r) => r.clinicLocation),
      labs: unique((r) => r.labName),
      specialties: unique((r) => r.doctorSpecialty, SPECIALTIES),
    }
  }, [existingRecords])

  const close = useCallback(() => {
    if (dirty && !confirm('Close without saving your changes?')) return
    onClose()
  }, [dirty, onClose])

  useEffect(() => {
    if (!isOpen || zoomed) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen, zoomed, close])

  if (!isOpen) return null

  const isReport = draft.documentType === 'test_report'
  const kind = isReport ? 'test report' : 'prescription'
  const imageUrl = draft.imageRef?.url || draft.imageRef?.thumbnail || ''

  const change = (fields: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...fields }))
    setDirty(true)
  }
  const changeMedicine = (index: number, fields: Partial<IMedicineItem>) =>
    change({ medicines: draft.medicines.map((m, i) => (i === index ? { ...m, ...fields } : m)) })
  const changeResult = (index: number, fields: Partial<ITestResultItem>) =>
    change({ testResults: draft.testResults.map((t, i) => (i === index ? { ...t, ...fields } : t)) })

  const choosePatient = (patientName: string) => {
    const known = existingRecords.find((r) => r.patientName === patientName)
    change({ patientName, ...(known && { relationship: known.relationship }) })
  }

  const scan = async () => {
    const hasTyped = isReport ? draft.testResults.length > 0 : draft.medicines.length > 0
    if (hasTyped && !confirm(`Read the photo again? This replaces the ${isReport ? 'results' : 'medicines'} listed now.`)) return
    setScanning(true)
    setScanNote(null)
    try {
      const res = await fetchWithAuth(isReport ? '/records/analyze-test-report' : '/records/analyze-prescription', await getToken(), {
        method: 'POST',
        body: JSON.stringify({ imageUrl }),
      })
      const found = res.data
      const day = (value?: string) => (/^\d{4}-\d{2}-\d{2}/.test(value ?? '') ? value!.substring(0, 10) : undefined)
      setDraft((d) => {
        const patientName = d.patientName?.trim() || found.patientName || ''
        return isReport
          ? {
              ...d,
              patientName,
              testName: found.testName || d.testName,
              labName: found.labName || d.labName,
              visitDate: day(found.reportDate) || d.visitDate,
              medicinesOrNotes: found.summaryResult || d.medicinesOrNotes,
              testResults: found.testResults.length ? found.testResults : d.testResults,
            }
          : {
              ...d,
              patientName,
              doctorName: found.doctorName || d.doctorName,
              doctorSpecialty: found.doctorSpecialty || d.doctorSpecialty,
              clinicLocation: found.clinicLocation || d.clinicLocation,
              visitDate: day(found.visitDate) || day(found.prescriptionDate) || d.visitDate,
              prescriptionDate: day(found.prescriptionDate) || d.prescriptionDate,
              category: found.category || d.category,
              medicinesOrNotes: found.clinicalNotes || d.medicinesOrNotes,
              medicines: found.medicines.length ? found.medicines : d.medicines,
            }
      })
      setEditing(true)
      setDirty(true)
      const count = isReport ? found.testResults.length : found.medicines.length
      const noTiming = isReport ? 0 : found.medicines.filter((m: IMedicineItem) => !m.frequency?.trim() || isUnclear(m.frequency)).length
      const unsure = found.uncertainFields.length > 0 || noTiming > 0
      setScanNote({
        ok: count > 0 && !unsure,
        text:
          count === 0
            ? `No ${isReport ? 'results' : 'medicines'} could be read. Try a sharper photo in good light, or type them in.`
            : `${count} ${isReport ? 'result' : 'medicine'}${count > 1 ? 's' : ''} read. Compare every line with the photo before you save.${
                noTiming > 0
                  ? ` No timing was found for ${noTiming} of them.`
                  : unsure
                    ? ' Some of the writing was hard to read, so check doses and dates twice.'
                    : ''
              }`,
      })
    } catch (err: any) {
      setScanNote({ ok: false, text: err.message, code: err.code })
    } finally {
      setScanning(false)
    }
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.patientName?.trim()) return toast.error('Add the patient’s name first.')
    setBusy('save')
    try {
      const { createdAt, updatedAt, userId, effectiveDate, ...fields } = draft
      await onSave({
        ...fields,
        medicines: draft.medicines.filter((m) => m.name?.trim()),
        testResults: draft.testResults.filter((t) => t.parameter?.trim() && t.value?.trim()),
      })
      toast.success(record ? 'Changes saved' : 'Record saved')
      onClose()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (!record || !confirm(`Delete this ${kind}? This cannot be undone.`)) return
    setBusy('delete')
    try {
      await onDelete(record._id)
      toast.success('Record deleted')
      onClose()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setBusy(null)
    }
  }

  const goToSettings = () => {
    if (dirty && !confirm('Leave without saving this record?')) return
    onClose()
    onOpenSettings()
  }

  const datalist = (id: string, values: string[]) => (
    <datalist id={id}>{values.map((v) => <option key={v} value={v} />)}</datalist>
  )

  return (
    <>
      <div className="fixed inset-0 z-50 bg-ink/50 flex items-end sm:items-center justify-center sm:p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-title"
          className={`bg-white w-full ${imageUrl ? 'max-w-5xl' : 'max-w-2xl'} max-h-[96dvh] sm:max-h-[92dvh] rounded-t-lg sm:rounded-lg shadow-sheet flex flex-col overflow-hidden`}
        >
          <div className="flex items-center justify-between pl-5 pr-2 py-2 border-b border-line">
            <h2 id="record-title" className="text-lg font-bold first-letter:uppercase">
              {!record ? `New ${kind}` : editing ? `Edit ${kind}` : kind}
            </h2>
            <button onClick={close} aria-label="Close" className="icon-btn"><X className="w-5 h-5" /></button>
          </div>

          <form onSubmit={save} className="flex-1 min-h-0 flex flex-col">
            <div className={`flex-1 min-h-0 overflow-y-auto lg:overflow-hidden ${imageUrl ? 'lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : ''}`}>
              {/* The paper */}
              <div className={`p-5 space-y-3 lg:overflow-y-auto ${imageUrl ? 'lg:bg-desk/50 lg:border-r border-line' : 'pb-0'}`}>
                {editing ? (
                  <DocumentScanner image={draft.imageRef} onChange={(imageRef) => change({ imageRef })} onZoom={() => setZoomed(true)} />
                ) : imageUrl ? (
                  <button type="button" onClick={() => setZoomed(true)} aria-label="View the photo full size" className="block w-full rounded-md border border-line bg-white p-2 cursor-zoom-in">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imageUrl} alt="The saved document" className="mx-auto max-h-64 lg:max-h-[62vh] object-contain" />
                  </button>
                ) : null}

                {imageUrl && (
                  <>
                    <button type="button" onClick={scan} disabled={scanning} className={`${record && !editing ? 'btn-plain' : 'btn-primary'} w-full`}>
                      {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
                      {scanning ? 'Reading the photo' : record ? 'Read the photo again' : 'Read the photo and fill the form'}
                    </button>
                    <p className="text-sm text-muted">
                      Reading sends this photo to Google’s Gemini. On a free key, Google may keep and review it. You can type the details in yourself instead.
                    </p>
                  </>
                )}
                {scanNote && (
                  <div role="status" className={`p-3 rounded-md border flex gap-2 text-[15px] ${scanNote.ok ? 'bg-leaf-wash border-leaf/25' : 'bg-unsure-wash border-unsure-line'}`}>
                    {!scanNote.ok && <AlertTriangle aria-hidden className="w-5 h-5 shrink-0 text-unsure" />}
                    <div>
                      {scanNote.text}
                      {scanNote.code && NEEDS_OWN_KEY.includes(scanNote.code) && (
                        <button type="button" onClick={goToSettings} className="btn-text block">Go to AI key settings</button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* What it says */}
              {editing ? (
                <div className="p-5 space-y-5 lg:overflow-y-auto">
                  <div className="grid sm:grid-cols-[2fr_1fr] gap-3">
                    <div>
                      <label htmlFor="r-patient" className="label">Patient’s name</label>
                      <input id="r-patient" required list="l-patients" autoComplete="off" value={draft.patientName ?? ''} onChange={(e) => choosePatient(e.target.value)} className="field" />
                      {datalist('l-patients', suggestions.patients)}
                    </div>
                    <div>
                      <label htmlFor="r-rel" className="label">Relation to you</label>
                      <select id="r-rel" value={draft.relationship} onChange={(e) => change({ relationship: e.target.value })} className="field">
                        {RELATIONSHIPS.map((r) => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    {isReport ? (
                      <>
                        <div>
                          <label htmlFor="r-test" className="label">Test name</label>
                          <input id="r-test" required value={draft.testName ?? ''} onChange={(e) => change({ testName: e.target.value })} className="field" />
                        </div>
                        <div>
                          <label htmlFor="r-lab" className="label">Lab or hospital</label>
                          <input id="r-lab" list="l-labs" autoComplete="off" value={draft.labName ?? ''} onChange={(e) => change({ labName: e.target.value })} className="field" />
                          {datalist('l-labs', suggestions.labs)}
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <label htmlFor="r-doc" className="label">Doctor</label>
                          <input id="r-doc" list="l-doctors" autoComplete="off" value={draft.doctorName ?? ''} onChange={(e) => change({ doctorName: e.target.value })} className="field" />
                          {datalist('l-doctors', suggestions.doctors)}
                        </div>
                        <div>
                          <label htmlFor="r-spec" className="label">Specialty</label>
                          <input id="r-spec" list="l-spec" autoComplete="off" value={draft.doctorSpecialty ?? ''} onChange={(e) => change({ doctorSpecialty: e.target.value })} className="field" />
                          {datalist('l-spec', suggestions.specialties)}
                        </div>
                        <div>
                          <label htmlFor="r-place" className="label">Hospital or chamber</label>
                          <input id="r-place" list="l-places" autoComplete="off" value={draft.clinicLocation ?? ''} onChange={(e) => change({ clinicLocation: e.target.value })} className="field" />
                          {datalist('l-places', suggestions.places)}
                        </div>
                      </>
                    )}
                    <div>
                      <label htmlFor="r-date" className="label">{isReport ? 'Report date' : 'Date on prescription'}</label>
                      <DateField id="r-date" value={draft.visitDate ?? ''} onChange={(visitDate) => change({ visitDate })} />
                    </div>
                  </div>

                  {isReport ? (
                    <fieldset>
                      <legend className="label">Results</legend>
                      <div className="divide-y divide-line border-y border-line">
                        {draft.testResults.map((t, i) => (
                          <div key={i} className="py-3 grid grid-cols-[1fr_1fr_2.5rem] sm:grid-cols-[2fr_1fr_1fr_2.5rem] gap-2">
                            <CheckedInput label="Test" value={t.parameter} onChange={(e) => changeResult(i, { parameter: e.target.value })} className="font-semibold col-span-2 sm:col-span-1" />
                            <button type="button" onClick={() => change({ testResults: draft.testResults.filter((_, n) => n !== i) })} aria-label={`Remove ${t.parameter || 'this result'}`} className="icon-btn sm:order-last">
                              <X className="w-4 h-4" />
                            </button>
                            <CheckedInput label="Result" value={t.value} onChange={(e) => changeResult(i, { value: e.target.value })} />
                            <CheckedInput label="Unit" value={t.unit} onChange={(e) => changeResult(i, { unit: e.target.value })} />
                            <CheckedInput label="Normal range" value={t.referenceRange} onChange={(e) => changeResult(i, { referenceRange: e.target.value })} className="sm:col-start-1 col-start-1" />
                            <select aria-label="Marked as" value={(t.flag || 'NORMAL').toUpperCase()} onChange={(e) => changeResult(i, { flag: e.target.value })} className="field sm:col-span-2">
                              {[...new Set([...FLAGS, (t.flag || 'NORMAL').toUpperCase()])].map((f) => (
                                <option key={f} value={f}>{f[0] + f.slice(1).toLowerCase()}</option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                      <button type="button" onClick={() => change({ testResults: [...draft.testResults, { parameter: '', value: '', flag: 'NORMAL' }] })} className="btn-text mt-1">
                        <Plus className="w-4 h-4" /> Add a result
                      </button>
                    </fieldset>
                  ) : (
                    <fieldset>
                      <legend className="label">Medicines</legend>
                      <div className="divide-y divide-line border-y border-line">
                        {draft.medicines.map((m, i) => (
                          <div key={i} className="py-3 grid grid-cols-[1fr_1fr_2.5rem] gap-2">
                            <CheckedInput label="Medicine name" value={m.name} onChange={(e) => changeMedicine(i, { name: e.target.value })} className="font-semibold col-span-2" />
                            <button type="button" onClick={() => change({ medicines: draft.medicines.filter((_, n) => n !== i) })} aria-label={`Remove ${m.name || 'this medicine'}`} className="icon-btn">
                              <X className="w-4 h-4" />
                            </button>
                            <CheckedInput label="Strength" placeholder="Strength, 500 mg" value={m.strength} onChange={(e) => changeMedicine(i, { strength: e.target.value })} />
                            <CheckedInput label="How often" placeholder="How often, 1+0+1" value={m.frequency} onChange={(e) => changeMedicine(i, { frequency: e.target.value })} />
                            <CheckedInput label="For how long" placeholder="How long, 7 days" value={m.duration} onChange={(e) => changeMedicine(i, { duration: e.target.value })} className="col-start-1" />
                            <CheckedInput label="Instructions" placeholder="After food" value={m.instructions} onChange={(e) => changeMedicine(i, { instructions: e.target.value })} />
                          </div>
                        ))}
                      </div>
                      <button type="button" onClick={() => change({ medicines: [...draft.medicines, { name: '' }] })} className="btn-text mt-1">
                        <Plus className="w-4 h-4" /> Add a medicine
                      </button>
                    </fieldset>
                  )}

                  <div>
                    <label htmlFor="r-notes" className="label">{isReport ? 'Comments on the report' : 'Diagnosis, advice and notes'}</label>
                    <textarea id="r-notes" rows={4} value={draft.medicinesOrNotes ?? ''} onChange={(e) => change({ medicinesOrNotes: e.target.value })} className="field" />
                  </div>
                </div>
              ) : (
                <div className="p-5 space-y-6 lg:overflow-y-auto">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                    <Fact label="Patient">{draft.patientName} <span className="font-normal text-muted">({draft.relationship})</span></Fact>
                    {draft.visitDate && <Fact label="Date">{formatDate(draft.visitDate)}</Fact>}
                    {isReport && draft.testName && <Fact label="Test"><Shown value={draft.testName} /></Fact>}
                    {isReport && draft.labName && <Fact label="Lab"><Shown value={draft.labName} /></Fact>}
                    {draft.doctorName && (
                      <Fact label="Doctor">
                        <Shown value={draft.doctorName} />
                        {draft.doctorSpecialty && <span className="block font-normal text-muted"><Shown value={draft.doctorSpecialty} /></span>}
                      </Fact>
                    )}
                    {draft.clinicLocation && <Fact label="Hospital or chamber"><Shown value={draft.clinicLocation} /></Fact>}
                    {draft.followUpDate && <Fact label="Follow-up">{formatDate(draft.followUpDate)}</Fact>}
                  </dl>

                  {draft.medicines.length > 0 && (
                    <section>
                      <h3 className="font-bold text-[17px]">Medicines</h3>
                      <ul className="mt-1 divide-y divide-line border-y border-line">
                        {draft.medicines.map((m, i) => (
                          <li key={i} className="py-3 flex justify-between gap-3">
                            <div>
                              <p className="font-semibold text-[17px]"><Shown value={m.name} /> {m.strength && <span className="font-normal"><Shown value={m.strength} /></span>}</p>
                              <p className="text-muted">
                                {[m.frequency, m.instructions, m.duration].filter(Boolean).map((v, n) => (
                                  <React.Fragment key={n}>{n > 0 && ', '}<Shown value={v} /></React.Fragment>
                                ))}
                              </p>
                            </div>
                            {!isUnclear(m.name) && (
                              <a href={medicineSearchUrl(m)} target="_blank" rel="noopener noreferrer" className="btn-text shrink-0" aria-label={`Look up ${m.name} on MedEx`}>
                                Look up <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {draft.testResults.length > 0 && (
                    <section className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead className="text-sm text-muted">
                          <tr className="border-b border-line">
                            <th className="py-2 pr-3 font-semibold">Test</th>
                            <th className="py-2 pr-3 font-semibold">Result</th>
                            <th className="py-2 font-semibold">Normal range</th>
                          </tr>
                        </thead>
                        <tbody>
                          {draft.testResults.map((t, i) => (
                            <tr key={i} className="border-b border-line align-top">
                              <td className="py-2.5 pr-3">{t.parameter}</td>
                              <td className="py-2.5 pr-3 font-semibold">
                                <Shown value={t.value} /> <span className="font-normal">{t.unit}</span>
                                {isOutOfRange(t) && <span className="block text-sm text-rx first-letter:uppercase">{t.flag!.toLowerCase()}</span>}
                              </td>
                              <td className="py-2.5 text-muted">{t.referenceRange}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </section>
                  )}

                  {draft.medicinesOrNotes && (
                    <section>
                      <h3 className="font-bold text-[17px]">Notes</h3>
                      <p className="mt-1 whitespace-pre-line max-w-prose">{draft.medicinesOrNotes}</p>
                    </section>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-line">
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (!record) return close()
                      if (!dirty || confirm('Discard your changes?')) reset()
                    }}
                    className="btn-plain"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={busy !== null || scanning} className="btn-primary">
                    {busy === 'save' && <Loader2 className="w-4 h-4 animate-spin" />}
                    {record ? 'Save changes' : 'Save record'}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" onClick={remove} disabled={busy !== null} className="btn-plain text-rx">
                    <Trash2 className="w-4 h-4" /> Delete
                  </button>
                  {/* key: React would otherwise reuse this node as the submit button and save at once */}
                  <button key="edit" type="button" onClick={() => setEditing(true)} className="btn-primary">
                    <Pencil className="w-4 h-4" /> Edit
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      </div>

      <LightboxViewer
        isOpen={zoomed}
        imageUrl={imageUrl}
        title={draft.patientName || 'Document'}
        subtitle={draft.doctorName || draft.testName}
        onClose={() => setZoomed(false)}
      />
    </>
  )
}
