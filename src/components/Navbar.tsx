'use client'

import React from 'react'
import Link from 'next/link'
import { BotMessageSquare, FileText, LineChart, Plus, Settings } from 'lucide-react'
import { Brand } from './Brand'
import { useAuth } from '@/context/AuthContext'

export type NavTab = 'records' | 'trends' | 'ask' | 'settings'

const TABS: { id: NavTab; label: string; Icon: typeof FileText }[] = [
  { id: 'records', label: 'Records', Icon: FileText },
  { id: 'trends', label: 'Trends', Icon: LineChart },
  { id: 'ask', label: 'AI chat', Icon: BotMessageSquare },
  { id: 'settings', label: 'Settings', Icon: Settings },
]

interface NavbarProps {
  activeTab?: NavTab
  onTabChange?: (tab: NavTab) => void
  onAdd?: () => void
}

export function Navbar({ activeTab, onTabChange, onAdd }: NavbarProps) {
  const { user, loading } = useAuth()

  return (
    <>
      <header className="no-print sticky top-0 z-40 bg-white border-b border-line">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link href={user ? '/dashboard' : '/'} aria-label="MedicoDocs home">
            <Brand />
          </Link>

          {user && onTabChange && (
            <nav aria-label="Main" className="hidden md:flex self-stretch gap-1">
              {TABS.map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => onTabChange(id)}
                  aria-current={activeTab === id ? 'page' : undefined}
                  className={`px-4 font-semibold border-b-[3px] pt-[3px] transition-colors ${
                    activeTab === id ? 'border-rx text-ink' : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          )}

          {user
            ? onAdd && (
                <button onClick={onAdd} aria-label="Add record" className="btn-primary px-3 sm:px-4">
                  <Plus className="w-5 h-5" />
                  Add<span className="hidden sm:inline -ml-1">record</span>
                </button>
              )
            : !loading && (
                <div className="flex items-center gap-2">
                  <Link href="/login" className="btn px-3 text-ink hover:text-rx">Sign in</Link>
                  <Link href="/register" className="btn-primary hidden xs:inline-flex">Create account</Link>
                </div>
              )}
        </div>
      </header>

      {user && onTabChange && (
        <nav
          aria-label="Main"
          className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 gap-1 px-2 pt-1.5 bg-white border-t border-line pb-[calc(0.375rem+env(safe-area-inset-bottom))]"
        >
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              aria-current={activeTab === id ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[13px] font-semibold transition-colors ${
                activeTab === id ? 'bg-rx text-white' : 'text-muted active:bg-rx-wash active:text-rx'
              }`}
            >
              <Icon className="w-5 h-5" />
              {label}
            </button>
          ))}
        </nav>
      )}
    </>
  )
}
