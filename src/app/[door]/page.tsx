import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AdminHome } from '@/components/admin/AdminHome'
import { API_BASE_URL } from '@/lib/api'

export const metadata: Metadata = { title: { absolute: 'MedicoDocs' }, alternates: { canonical: null }, robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

/** Only the server knows the admin address. Every other unknown address is an ordinary "not found". */
async function isAdminDoor(door: string): Promise<boolean> {
  if (!/^[0-9a-f]{24}$/.test(door)) return false
  try {
    return (await fetch(`${API_BASE_URL}/admin/door/${door}`, { cache: 'no-store' })).status === 204
  } catch {
    return false
  }
}

export default async function DoorPage({ params }: { params: Promise<{ door: string }> }) {
  if (!(await isAdminDoor((await params).door))) notFound()
  return <AdminHome />
}
