'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { ExternalLink, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react'
import { askFirst } from './ConfirmDialog'
import { useAuth } from '@/context/AuthContext'
import { AiSettings, fetchWithAuth } from '@/lib/api'
import { formatDate, formatTime, toDay } from '@/lib/dates'

export function ApiKeySettings() {
  const { getToken } = useAuth()
  const [settings, setSettings] = useState<AiSettings | null>(null)
  const [loadError, setLoadError] = useState('')
  const [draft, setDraft] = useState('')
  const [showDraft, setShowDraft] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoadError('')
    try {
      const res = await fetchWithAuth('/settings/ai', await getToken())
      setSettings(res.data)
    } catch (err: any) {
      setLoadError(err.message)
    }
    // getToken is recreated on every auth render but always reads the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetchWithAuth('/settings/ai-key', await getToken(), {
        method: 'PUT',
        body: JSON.stringify({ apiKey: draft }),
      })
      setSettings(res.data)
      setDraft('')
      setShowDraft(false)
      setReplacing(false)
      toast.success('Your key works and is saved.')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!(await askFirst({ title: 'Remove your key?', text: 'MedicoDocs will go back to the shared key.', yes: 'Yes, remove' }))) return
    setBusy(true)
    try {
      const res = await fetchWithAuth('/settings/ai-key', await getToken(), { method: 'DELETE' })
      setSettings(res.data)
      toast.success('Your key was removed.')
    } catch (err: any) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (loadError) {
    return (
      <p className="text-muted">
        {loadError} <button onClick={load} className="btn-text">Try again</button>
      </p>
    )
  }
  if (!settings) return <div className="h-40 rounded-md bg-desk animate-pulse" />

  const { ownKey, usage, canSaveKey } = settings
  const showForm = canSaveKey && (!ownKey || replacing || ownKey.status === 'rejected')
  const sharedShare = Math.min(100, (usage.shared / usage.sharedLimit) * 100)

  return (
    <div className="space-y-5">
      <p className="max-w-prose">
        Reading documents and answering questions uses Google’s Gemini. Everyone shares one key by default, so it can run
        out on busy days. With your own free Google key, you get your own limit.
      </p>

      {ownKey ? (
        <div className={`flex flex-wrap items-center gap-3 p-4 rounded-md border ${ownKey.status === 'rejected' ? 'bg-rx-wash border-rx/30' : 'bg-leaf-wash border-leaf/25'}`}>
          <KeyRound aria-hidden className={`w-5 h-5 ${ownKey.status === 'rejected' ? 'text-rx' : 'text-leaf'}`} />
          <div className="flex-1 min-w-48">
            <p className="font-semibold">
              {ownKey.status === 'rejected' ? 'Google stopped accepting your key' : 'Using your own key'}
            </p>
            <p className="text-[15px] text-muted">
              Ends in <span className="font-mono text-ink">{ownKey.last4}</span>, saved {formatDate(toDay(new Date(ownKey.savedAt)))}.
              {ownKey.status === 'active' && ` ${usage.own} requests today.`}
            </p>
            {ownKey.status === 'active' && (
              <p className="text-[15px]">
                {usage.ownLimitHit && <span className="font-semibold text-unsure">Today’s limit is used up. It resets at {formatTime(usage.resetsAt)}. </span>}
                <a href="https://aistudio.google.com/rate-limit" target="_blank" rel="noopener noreferrer" className="btn-text min-h-0">
                  See your limit at Google <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </p>
            )}
          </div>
          {canSaveKey && !showForm && <button onClick={() => setReplacing(true)} className="btn-plain">Replace</button>}
          <button onClick={remove} disabled={busy} className="btn-plain">Remove</button>
        </div>
      ) : (
        <div>
          <div className="flex justify-between text-[15px]">
            <span className="font-semibold">Shared key, used today</span>
            <span className="tabular-nums text-muted">{Math.min(usage.shared, usage.sharedLimit)} of {usage.sharedLimit}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-leaf-wash overflow-hidden">
            <div className="h-full bg-leaf rounded-full" style={{ width: `${sharedShare}%` }} />
          </div>
          <p className={`mt-1.5 text-[15px] ${usage.sharedLimitHit ? 'font-semibold text-unsure' : 'text-muted'}`}>
            {usage.sharedLimitHit ? 'Google says the shared key is used up for today. It resets' : 'Resets'} at {formatTime(usage.resetsAt)}. The shared key can run out sooner when many people use it.
          </p>
        </div>
      )}

      {!canSaveKey && (
        <p className="p-3 rounded-md bg-unsure-wash border border-unsure-line text-unsure text-[15px]">
          Saving personal keys is not switched on for this server yet.
        </p>
      )}

      {showForm && (
        <form onSubmit={save} className="space-y-4 border-t border-line pt-5" autoComplete="off">
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="btn-text min-h-0">
                Open Google AI Studio <ExternalLink className="w-3.5 h-3.5" />
              </a>{' '}
              and sign in with your Google account.
            </li>
            <li>Press “Create API key”, then copy the key. No card is needed.</li>
            <li>Paste it here.</li>
          </ol>
          <div>
            <label htmlFor="gemini-key" className="label">Your Gemini API key</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  id="gemini-key"
                  name="gemini-key"
                  type={showDraft ? 'text' : 'password'}
                  autoComplete="new-password"
                  spellCheck={false}
                  autoCapitalize="off"
                  data-1p-ignore
                  data-lpignore="true"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="field pr-12 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowDraft(!showDraft)}
                  aria-label={showDraft ? 'Hide key' : 'Show key'}
                  className="icon-btn absolute right-0.5 top-0.5"
                >
                  {showDraft ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              <button type="submit" disabled={busy || !draft.trim()} className="btn-primary">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                {busy ? 'Checking with Google' : 'Check and save'}
              </button>
              {replacing && (
                <button type="button" onClick={() => { setReplacing(false); setDraft(''); setError('') }} className="btn-plain">Cancel</button>
              )}
            </div>
            {error && <p role="alert" className="mt-2 text-rx text-[15px]">{error}</p>}
          </div>
        </form>
      )}

      <div className="text-[15px] text-muted max-w-prose space-y-2">
        <p>
          Google does not tell apps how much of a free limit is left. When a key runs out, MedicoDocs says so here and shows when
          it resets.
        </p>
        <p>
          Your key is encrypted before it is stored and is never sent back to any browser, including yours. You can remove
          it at any time, here or in Google AI Studio.
        </p>
        <p>
          Google’s rules: keys are for people aged 18 or over. On free keys, Google may use what is sent to improve its
          products and staff may read it. Google says this does not apply to keys with billing switched on.
        </p>
      </div>
    </div>
  )
}
