'use client'

import React from 'react'
import Link from 'next/link'
import { toast } from 'react-hot-toast'
import { Download, LogOut, ShieldCheck } from 'lucide-react'
import { ApiKeySettings } from './ApiKeySettings'
import { askFirst } from './ConfirmDialog'
import { PhotoSpace } from './PhotoSpace'
import { useAuth } from '@/context/AuthContext'
import { IMedicalRecord } from '@/lib/api'
import { clearAllChats } from '@/lib/chatStore'
import { toDay } from '@/lib/dates'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="sheet p-5 sm:p-7">
      <h2 className="text-xl font-bold mb-4">{title}</h2>
      {children}
    </section>
  )
}

export function SettingsView({ records, onRecordsChanged }: { records: IMedicalRecord[]; onRecordsChanged: () => Promise<void> }) {
  const { user, dbUser, logout, resetPassword } = useAuth()
  const usesPassword = user?.providerData.some((p) => p.providerId === 'password')

  const download = () => {
    const file = new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `medicodocs-${toDay(new Date())}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const sendReset = async () => {
    try {
      await resetPassword(user!.email!)
      toast.success(`Reset link sent to ${user!.email}`)
    } catch {
      toast.error('Could not send the reset link. Please try again.')
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold">Settings</h1>

      {dbUser?.isAdmin && dbUser.adminPath && (
        <Section title="Admin">
          <p className="mb-3">See who uses MedicoDocs, how much space they take, and message, limit or block people. Save its address as a bookmark: it cannot be guessed, so do not share it.</p>
          <Link href={`/${dbUser.adminPath}`} prefetch={false} className="btn-primary"><ShieldCheck className="w-4 h-4" /> Open the admin dashboard</Link>
        </Section>
      )}

      <Section title="AI key">
        <ApiKeySettings />
      </Section>

      <Section title="Photo space">
        <PhotoSpace records={records} onChanged={onRecordsChanged} />
      </Section>

      <Section title="Your data">
        <div className="space-y-4">
          <p className="max-w-prose">
            Records are saved to your account. Chats are kept only in this browser and are cleared when you sign out.
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={download} disabled={records.length === 0} className="btn-plain">
              <Download className="w-4 h-4" />
              Download all {records.length} records
            </button>
            <button
              onClick={async () => {
                if (!(await askFirst({ title: 'Delete all chats?', text: 'Every chat saved in this browser will be gone.', yes: 'Yes, delete all' }))) return
                clearAllChats()
                toast.success('Chats deleted.')
              }}
              className="btn-plain"
            >
              Delete chats
            </button>
          </div>
        </div>
      </Section>

      <Section title="Account">
        <p className="font-semibold">{user?.displayName}</p>
        <p className="text-muted break-all">{user?.email}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {usesPassword && <button onClick={sendReset} className="btn-plain">Change password</button>}
          <button onClick={logout} className="btn-plain">
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </Section>
    </div>
  )
}
