'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { ImageOff, Loader2 } from 'lucide-react'
import { askFirst } from './ConfirmDialog'
import { useAuth } from '@/context/AuthContext'
import { fetchWithAuth, IMedicalRecord } from '@/lib/api'
import { formatBytes } from '@/lib/photo'
import { isPhotoOnly, recordDate } from '@/lib/records'

const AGES = [
  { months: 12, label: 'Older than 1 year' },
  { months: 6, label: 'Older than 6 months' },
  { months: 0, label: 'All typed records' },
]
const BATCH = 10

/** How much space photos take, and a way to delete old ones while keeping what was typed from them. */
export function PhotoSpace({ records, onChanged }: { records: IMedicalRecord[]; onChanged: () => Promise<void> }) {
  const { getToken } = useAuth()
  const [space, setSpace] = useState<{ count: number; bytes: number } | null>(null)
  const [error, setError] = useState('')
  const [months, setMonths] = useState(12)
  const [done, setDone] = useState<number | null>(null)

  const load = useCallback(async () => {
    setError('')
    try {
      setSpace((await fetchWithAuth('/account/storage', await getToken())).data)
    } catch (err: any) {
      setError(err.message)
    }
    // getToken is recreated on every auth render but always reads the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const withPhoto = records.filter((r) => r.imageRef?.url)
  const untyped = withPhoto.filter(isPhotoOnly).length
  const before = new Date()
  before.setMonth(before.getMonth() - months)
  const chosen = withPhoto.filter((r) => !isPhotoOnly(r) && (months === 0 || new Date(recordDate(r)) < before))

  const deletePhotos = async () => {
    const title = `Delete ${chosen.length === 1 ? '1 photo' : `${chosen.length} photos`} for good?`
    if (!(await askFirst({ title, text: 'The typed medicines, results and notes stay. Keep the paper if you may need it.', yes: 'Yes, delete' }))) return
    let deleted = 0
    let freed = 0
    setDone(0)
    try {
      for (let i = 0; i < chosen.length; i += BATCH) {
        const recordIds = chosen.slice(i, i + BATCH).map((r) => r._id)
        const { data } = await fetchWithAuth('/records/photos', await getToken(), { method: 'DELETE', body: JSON.stringify({ recordIds }) })
        deleted += data.deleted
        freed += data.freedBytes
        setDone(i + recordIds.length)
      }
      if (deleted < chosen.length) toast.error(`${chosen.length - deleted} could not be deleted. Please try again.`)
      else toast.success(`Deleted ${deleted === 1 ? '1 photo' : `${deleted} photos`}, ${formatBytes(freed)} freed.`)
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setDone(null)
      await Promise.all([onChanged(), load()])
    }
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p role="alert">{error} <button onClick={load} className="btn-text">Try again</button></p>
      ) : space ? (
        <p><span className="text-2xl font-bold">{formatBytes(space.bytes)}</span> <span className="text-muted">in {space.count === 1 ? '1 photo' : `${space.count} photos`}</span></p>
      ) : (
        <div className="h-8 w-40 rounded bg-desk animate-pulse" />
      )}
      <p className="max-w-prose">New photos are made small before they are saved. You can also delete old photos and keep everything typed from them.</p>
      {withPhoto.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Which photos to delete" value={months} onChange={(e) => setMonths(Number(e.target.value))} disabled={done !== null} className="field !w-auto">
            {AGES.map((a) => <option key={a.months} value={a.months}>{a.label}</option>)}
          </select>
          <button onClick={deletePhotos} disabled={chosen.length === 0 || done !== null} className="btn-plain">
            {done === null ? <ImageOff className="w-4 h-4" /> : <Loader2 className="w-4 h-4 animate-spin" />}
            {done !== null ? `Deleting, ${done} of ${chosen.length}` : chosen.length === 0 ? 'No photos to delete' : `Delete ${chosen.length === 1 ? '1 photo' : `${chosen.length} photos`}, keep the text`}
          </button>
        </div>
      )}
      {untyped > 0 && <p className="text-sm text-muted">{untyped === 1 ? '1 record is' : `${untyped} records are`} left out because nothing has been typed from the photo yet.</p>}
    </div>
  )
}
