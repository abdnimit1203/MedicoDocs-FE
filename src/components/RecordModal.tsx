'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'react-hot-toast'
import { AlertTriangle, FileSearch, ImageOff, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { AiQuota } from './AiQuota'
import { DateField } from './DateField'
import { DocumentScanner } from './DocumentScanner'
import { askFirst } from './ConfirmDialog'
import { LightboxViewer } from './LightboxViewer'
import { MedicineReference, Notes, Paper, PrescriptionPaper, RxMark, Shown } from './PrescriptionPaper'
import { useAuth } from '@/context/AuthContext'
import { DocumentType, fetchWithAuth, IMedicalRecord, IMedicineItem, ITestResultItem, NEEDS_OWN_KEY } from '@/lib/api'
import { formatDate, toDay } from '@/lib/dates'
import { isOutOfRange, isPhotoOnly, isUnclear } from '@/lib/records'
import { useMedicineInfo } from '@/lib/useMedicineInfo'

const RELATIONSHIPS = ['Self', 'Father', 'Mother', 'Wife', 'Husband', 'Child', 'Sibling', 'Other']
const FLAGS = ['NORMAL', 'HIGH', 'LOW', 'ABNORMAL']
const SPECIALTIES = [
  'General Medicine', 'Cardiology', 'Dermatology', 'Dentistry', 'Pediatrics', 'Orthopedics', 'Neurology',
  'ENT / Otolaryngology', 'Ophthalmology', 'Gynecology & Obstetrics', 'Psychiatry', 'Endocrinology',
  'Gastroenterology', 'Urology', 'Pulmonology', 'Rheumatology', 'Nephrology',
]

interface RecordModalProps {
  isOpen: boolean
  initialDocumentType?: DocumentType
  record?: IMedicalRecord | null
  existingRecords?: IMedicalRecord[]
  onClose: () => void
  onSave: (recordData: Partial<IMedicalRecord>) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onDeletePhoto: (id: string) => Promise<void>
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

const UNSAVED = { title: 'Leave without saving?', text: 'Your changes will be lost.', yes: 'Yes, leave', no: 'Keep editing' }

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

/** A field inside a medicine, with its name always in view. */
function MedicineField({ label, className = '', ...props }: { label: string } & React.ComponentProps<typeof CheckedInput>) {
  return (
    <label className={`block ${className}`}>
      <span className="block mb-1 text-sm text-muted">{label}</span>
      <CheckedInput label={label} {...props} />
    </label>
  )
}

export function RecordModal({
  isOpen, initialDocumentType = 'prescription', record, existingRecords = [], onClose, onSave, onDelete, onDeletePhoto, onOpenSettings,
}: RecordModalProps) {
  const { getToken } = useAuth()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Draft>(() => toDraft(null, initialDocumentType))
  const [dirty, setDirty] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [scanNote, setScanNote] = useState<{ ok: boolean; text: string; code?: string } | null>(null)
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null)
  const [zoomed, setZoomed] = useState(false)

  const infoFor = useMedicineInfo(isOpen ? draft.medicines.map((m) => m.name ?? '') : [])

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

  // A photo is uploaded as soon as it is chosen. One that never gets saved is deleted again.
  const savedUrl = record?.imageRef?.url
  const dropUnsaved = useCallback(async (image: Draft['imageRef']) => {
    if (!image?.url || image.url === savedUrl) return
    try {
      await fetchWithAuth('/records/photos/unsaved', await getToken(), { method: 'DELETE', body: JSON.stringify(image) })
    } catch {
      // It only takes a little space; not worth bothering the person.
    }
    // getToken is recreated on every auth render but always reads the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedUrl])

  const close = useCallback(async () => {
    if (dirty && !(await askFirst(UNSAVED))) return
    if (dirty) dropUnsaved(draft.imageRef)
    onClose()
  }, [dirty, onClose, dropUnsaved, draft.imageRef])

  useEffect(() => {
    if (!isOpen || zoomed) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault() // or the same key press would also close the question that `close` may ask
      close()
    }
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
    const text = `This replaces the ${isReport ? 'results' : 'medicines'} listed now.`
    if (hasTyped && !(await askFirst({ title: 'Read the photo again?', text, yes: 'Yes, read it' }))) return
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
    if (!record || !(await askFirst({ title: `Delete this ${kind}?`, text: 'Its photo is deleted too. This cannot be undone.', yes: 'Yes, delete' }))) return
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

  const removePhoto = async () => {
    const text = isPhotoOnly(draft) ? 'Nothing has been typed from it yet, so you would lose what it says.' : 'The typed text stays.'
    if (!record || !(await askFirst({ title: 'Delete this photo for good?', text, yes: 'Yes, delete' }))) return
    setBusy('delete')
    try {
      await onDeletePhoto(record._id)
      toast.success('Photo deleted. The text is still here.')
      onClose()
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setBusy(null)
    }
  }

  const goToSettings = async () => {
    if (dirty && !(await askFirst(UNSAVED))) return
    if (dirty) dropUnsaved(draft.imageRef)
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
              <div className={`p-5 space-y-3 lg:overflow-y-auto ${imageUrl ? 'lg:bg-desk/50 lg:border-r border-line' : editing ? 'pb-0' : 'hidden'}`}>
                {editing ? (
                  <DocumentScanner image={draft.imageRef} onChange={(imageRef) => { dropUnsaved(draft.imageRef); change({ imageRef }) }} onZoom={() => setZoomed(true)} />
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
                    <AiQuota refreshKey={scanning} onOpenSettings={goToSettings} />
                    <p className="text-sm text-muted">
                      Reading sends this photo to Google’s Gemini. On a free key, Google may keep and review it. You can type the details in yourself instead.
                    </p>
                  </>
                )}
                {record && !editing && !dirty && record.imageRef?.url && (
                  <button type="button" onClick={removePhoto} disabled={!!busy || scanning} className="btn-text"><ImageOff className="w-4 h-4" /> Delete the photo, keep the text</button>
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
                    <Paper className="p-4 sm:p-5 border-t-2 border-leaf">
                      <fieldset>
                        <legend className="sr-only">Medicines</legend>
                        <div className="flex items-end justify-between">
                          <RxMark />
                          <span aria-hidden className="font-bold text-leaf-dark">Medicines</span>
                        </div>
                        <ol>
                          {draft.medicines.map((m, i) => (
                            <li key={i} className="py-4 border-b border-dashed border-leaf/40">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-leaf-dark text-lg tabular-nums">{i + 1}.</span>
                                <button type="button" onClick={() => change({ medicines: draft.medicines.filter((_, n) => n !== i) })} aria-label={`Remove ${m.name || 'this medicine'}`} className="icon-btn -mr-2">
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                                <MedicineField label="Medicine name" placeholder="Tab. Napa" value={m.name} onChange={(e) => changeMedicine(i, { name: e.target.value })} className="col-span-2 sm:col-span-4 [&_input]:font-semibold [&_input]:text-[17px]" />
                                <MedicineField label="Strength" placeholder="500 mg" value={m.strength} onChange={(e) => changeMedicine(i, { strength: e.target.value })} className="sm:col-span-2" />
                                <MedicineField label="How often" placeholder="1+0+1" value={m.frequency} onChange={(e) => changeMedicine(i, { frequency: e.target.value })} className="sm:col-span-2" />
                                <MedicineField label="For how long" placeholder="7 days" value={m.duration} onChange={(e) => changeMedicine(i, { duration: e.target.value })} className="sm:col-span-2" />
                                <MedicineField label="Instructions" placeholder="After food" value={m.instructions} onChange={(e) => changeMedicine(i, { instructions: e.target.value })} className="sm:col-span-2" />
                              </div>
                              <div className="mt-2"><MedicineReference medicine={m} info={infoFor(m.name)} /></div>
                            </li>
                          ))}
                        </ol>
                        <button type="button" onClick={() => change({ medicines: [...draft.medicines, { name: '' }] })} className="btn-plain w-full mt-4">
                          <Plus className="w-4 h-4" /> Add a medicine
                        </button>
                      </fieldset>
                    </Paper>
                  )}

                  <div>
                    <label htmlFor="r-notes" className="label">{isReport ? 'Comments on the report' : 'Diagnosis, advice and notes'}</label>
                    <textarea id="r-notes" rows={Math.min(14, Math.max(5, (draft.medicinesOrNotes ?? '').split('\n').length + 2))} aria-describedby="r-notes-help" placeholder={isReport ? '' : 'Diagnosis: Viral fever\nAdvice: Drink plenty of water\nTests: CBC'} value={draft.medicinesOrNotes ?? ''} onChange={(e) => change({ medicinesOrNotes: e.target.value })} className="field !text-[17px] leading-relaxed" />
                    <p id="r-notes-help" className="mt-1 text-sm text-muted">Put each point on its own line. Start it with a word like “Diagnosis:” or “Advice:” to give it a heading.</p>
                  </div>
                </div>
              ) : (
                <div className="p-3 sm:p-5 space-y-4 bg-desk/60 lg:overflow-y-auto">
                  {isReport ? (
                    <dl className="sheet p-4 sm:p-5 grid grid-cols-2 gap-x-4 gap-y-3">
                      <Fact label="Patient">{draft.patientName} <span className="font-normal text-muted">({draft.relationship})</span></Fact>
                      {draft.visitDate && <Fact label="Date">{formatDate(draft.visitDate)}</Fact>}
                      {draft.testName && <Fact label="Test"><Shown value={draft.testName} /></Fact>}
                      {draft.labName && <Fact label="Lab"><Shown value={draft.labName} /></Fact>}
                      {draft.doctorName && <Fact label="Doctor"><Shown value={draft.doctorName} /></Fact>}
                    </dl>
                  ) : (
                    <PrescriptionPaper record={draft} />
                  )}

                  {draft.testResults.length > 0 && (
                    <section className="sheet px-4 sm:px-5 py-2 overflow-x-auto">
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
                    <section className="sheet p-4 sm:p-5">
                      <h3 className="font-bold text-lg mb-3">{isReport ? 'Comments on the report' : 'Diagnosis, advice and notes'}</h3>
                      <Notes text={draft.medicinesOrNotes} />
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
                    onClick={async () => {
                      if (!record) return close()
                      if (dirty && !(await askFirst(UNSAVED))) return
                      if (dirty) dropUnsaved(draft.imageRef)
                      reset()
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
