'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { FcGoogle } from 'react-icons/fc'
import { Brand } from '@/components/Brand'
import { Footer } from '@/components/layout/Footer'
import { useAuth } from '@/context/AuthContext'
import { prepareGoogleWindow } from '@/lib/firebase'

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password do not match. Check them and try again.',
  'auth/user-not-found': 'That email and password do not match. Check them and try again.',
  'auth/wrong-password': 'That email and password do not match. Check them and try again.',
  'auth/email-already-in-use': 'An account with this email already exists. Sign in instead.',
  'auth/invalid-email': 'That email address does not look right.',
  'auth/weak-password': 'Use a password of at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes, or reset your password.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/popup-blocked': 'The Google window did not open. Press the button once more. If it still does not open, allow pop-ups for this site.',
}

const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

export function AuthForm({ mode }: { mode: 'login' | 'register' | 'admin' }) {
  const isLogin = mode !== 'register'
  const isAdmin = mode === 'admin'
  const { user, authInitializing, loginWithEmail, loginWithGoogle, registerWithEmail, resetPassword } = useAuth()
  const router = useRouter()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [googleReady, setGoogleReady] = useState(false)

  useEffect(() => {
    // Wait for Google's files, but never keep the button locked for long.
    const ready = () => setGoogleReady(true)
    const timer = setTimeout(ready, 12000)
    prepareGoogleWindow().then(ready)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    // The admin page shows this form itself and swaps it out after sign-in.
    if (user && !authInitializing && !isAdmin) router.replace('/dashboard')
  }, [user, authInitializing, router, isAdmin])

  const run = async (action: () => Promise<void>) => {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await action()
    } catch (err: any) {
      if (!CANCELLED.includes(err?.code)) {
        setError(MESSAGES[err?.code] || 'That did not work. Please try again.')
      }
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    run(() =>
      isLogin
        ? loginWithEmail(email.trim(), password, remember)
        : registerWithEmail(name.trim(), email.trim(), password)
    )
  }

  const forgot = () => {
    if (!email.trim()) return setError('Type your email above first, then press "Forgot password?".')
    run(async () => {
      try {
        await resetPassword(email.trim())
      } catch (err: any) {
        // Don't reveal whether an account exists for this address.
        if (err?.code !== 'auth/user-not-found') throw err
      }
      setNotice(`If ${email.trim()} has an account, a reset link is on its way. Check the spam folder too.`)
    })
  }

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10">
        <Link href="/" className="mb-7">
          <Brand />
        </Link>

        <div className="sheet w-full max-w-md p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-2xl font-bold">{isAdmin ? 'Admin sign in' : isLogin ? 'Sign in' : 'Create your account'}</h1>
            <p className="mt-1 text-muted">
              {isAdmin ? 'Only for people who run MedicoDocs.' : isLogin ? 'Open your family’s medical records.' : 'Free to use. You only need an email.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => run(loginWithGoogle)}
            disabled={busy || !googleReady}
            className="btn-plain w-full"
          >
            {googleReady ? <FcGoogle className="w-5 h-5" /> : <Loader2 className="w-5 h-5 animate-spin" />}
            Continue with Google
          </button>

          <div className="flex items-center gap-3 text-sm text-muted">
            <span className="h-px flex-1 bg-line" />
            or with email
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={submit} className="space-y-4">
            {!isLogin && (
              <div>
                <label htmlFor="name" className="label">Your name</label>
                <input id="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="field" />
              </div>
            )}
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={isLogin ? undefined : 6}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="icon-btn absolute right-0.5 top-0.5"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {!isLogin && <p className="mt-1 text-sm text-muted">At least 6 characters.</p>}
            </div>

            {isLogin && (
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 min-h-9 text-sm cursor-pointer">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="w-4 h-4 accent-rx" />
                  Keep me signed in
                </label>
                <button type="button" onClick={forgot} disabled={busy} className="btn-text">Forgot password?</button>
              </div>
            )}

            {error && <p role="alert" className="p-3 rounded-md bg-rx-wash text-rx-dark text-sm">{error}</p>}
            {notice && <p role="status" className="p-3 rounded-md bg-leaf-wash text-leaf-dark text-sm">{notice}</p>}

            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {isLogin ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <p className="text-sm text-muted">
            {isAdmin ? 'Not an admin? ' : isLogin ? 'New here? ' : 'Already have an account? '}
            <Link href={isLogin && !isAdmin ? '/register' : '/login'} className="font-semibold text-leaf hover:underline underline-offset-4">
              {isLogin && !isAdmin ? 'Create an account' : 'Sign in'}
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  )
}
