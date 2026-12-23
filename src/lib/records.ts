import { IMedicalRecord, ITestResultItem } from './api'

export interface Person {
  key: string
  name: string
  relationship: string
  count: number
}

export const personKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

export const recordDate = (r: IMedicalRecord) => r.visitDate || r.prescriptionDate || r.createdAt

export const isTestReport = (r: IMedicalRecord) => r.documentType === 'test_report'

export function listPeople(records: IMedicalRecord[]): Person[] {
  const people = new Map<string, Person>()
  for (const r of records) {
    const key = personKey(r.patientName)
    const person = people.get(key)
    if (person) person.count++
    else people.set(key, { key, name: r.patientName, relationship: r.relationship, count: 1 })
  }
  return [...people.values()].sort((a, b) => b.count - a.count)
}

/** The scanner writes "[Unclear - verify manually]" for text it could not read. */
export const isUnclear = (value?: string) => !!value && value.trim().startsWith('[')

/** A photo with nothing typed from it. Search and the AI chat read text only, so they cannot see it. */
export const isPhotoOnly = (r: Pick<IMedicalRecord, 'imageRef' | 'medicines' | 'testResults'>) => !!r.imageRef?.url && !r.medicines?.length && !r.testResults?.length

export const isOutOfRange = (t: ITestResultItem) => !!t.flag && /^(high|low|abnormal)/i.test(t.flag.trim())

export function matchesSearch(record: IMedicalRecord, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const text = [
    record.patientName,
    record.relationship,
    record.doctorName,
    record.doctorSpecialty,
    record.clinicLocation,
    record.medicinesOrNotes,
    record.category,
    record.testName,
    record.labName,
    ...(record.medicines ?? []).map((m) => m.name),
    ...(record.testResults ?? []).map((t) => t.parameter),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return words.every((w) => text.includes(w))
}
