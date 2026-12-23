import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { fetchWithAuth, MedicineInfo } from './api'
import { isUnclear } from './records'

const known = new Map<string, MedicineInfo | null>()

/** Looks up what each brand contains. Extra help only, so a failed lookup shows nothing. */
export function useMedicineInfo(names: string[]) {
  const { getToken } = useAuth()
  const [, refresh] = useState(0)
  const wanted = JSON.stringify([...new Set(names.map((n) => n.trim()))].filter((n) => n && !isUnclear(n) && !known.has(n)).slice(0, 100))

  useEffect(() => {
    const missing: string[] = JSON.parse(wanted)
    if (missing.length === 0) return
    // Wait for a pause in typing.
    const timer = setTimeout(async () => {
      try {
        const res = await fetchWithAuth('/medicines/lookup', await getToken(), {
          method: 'POST',
          body: JSON.stringify({ names: missing }),
        })
        missing.forEach((name, i) => known.set(name, res.data[i]))
        refresh((n) => n + 1)
      } catch {
        // The record is still complete without it.
      }
    }, 400)
    return () => clearTimeout(timer)
    // getToken is recreated on every auth render but always reads the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted])

  return (name?: string) => known.get(name?.trim() ?? '') ?? null
}
