'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  User,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  sendPasswordResetEmail,
} from 'firebase/auth'
import { auth, googleProvider } from '@/lib/firebase'
import type { Notice } from '@/components/NoticeCard'
import { fetchWithAuth } from '@/lib/api'
import { clearAllChats } from '@/lib/chatStore'
import { toast } from 'react-hot-toast'

export interface IDbUser {
  _id: string
  firebaseUid: string
  email: string
  displayName: string
  photoURL: string
  provider: string
  createdAt?: string
  updatedAt?: string
  isAdmin: boolean
  blocked: boolean
  blockReason: string
  /** Where the admin page is. Only admins are told. */
  adminPath: string | null
  photoBytes: number
  /** A message from the admin that has not been answered yet. */
  notice: Notice | null
}

interface AuthContextType {
  user: User | null
  dbUser: IDbUser | null
  authInitializing: boolean
  loading: boolean
  loginWithGoogle: () => Promise<void>
  loginWithEmail: (email: string, pass: string, remember: boolean) => Promise<void>
  resetPassword: (email: string) => Promise<void>
  registerWithEmail: (name: string, email: string, pass: string) => Promise<void>
  logout: () => Promise<void>
  getToken: () => Promise<string | null>
  /** Reads the account again, for a new message or block. */
  refreshAccount: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  dbUser: null,
  authInitializing: true,
  loading: true,
  loginWithGoogle: async () => {},
  loginWithEmail: async () => {},
  resetPassword: async () => {},
  registerWithEmail: async () => {},
  logout: async () => {},
  getToken: async () => null,
  refreshAccount: async () => {},
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [dbUser, setDbUser] = useState<IDbUser | null>(null)
  const [authInitializing, setAuthInitializing] = useState(true)

  const syncUserWithBackend = async (currentUser: User, extraInfo?: { displayName?: string; provider?: string }) => {
    try {
      const token = await currentUser.getIdToken()
      const syncRes = await fetchWithAuth('/auth/sync', token, {
        method: 'POST',
        body: JSON.stringify({
          displayName: extraInfo?.displayName || currentUser.displayName || '',
          photoURL: currentUser.photoURL || '',
          provider: extraInfo?.provider || currentUser.providerData[0]?.providerId || 'password',
        }),
      })

      if (syncRes.success && syncRes.data) {
        setDbUser(syncRes.data)
      }
    } catch (err) {
      console.warn('Backend user sync non-blocking warning:', err)
    }
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser)
      setAuthInitializing(false)

      if (currentUser) {
        syncUserWithBackend(currentUser)
      } else {
        setDbUser(null)
      }
    })
    return () => unsubscribe()
  }, [])

  const loginWithGoogle = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider)
      if (cred.user) {
        await syncUserWithBackend(cred.user, { provider: 'google.com' })
      }
    } catch (err) {
      console.error('Google Sign-In Error:', err)
      throw err
    }
  }

  const resetPassword = (email: string) => sendPasswordResetEmail(auth, email)

  const loginWithEmail = async (email: string, pass: string, remember: boolean) => {
    try {
      // "Keep me signed in" off = the session ends when the browser closes.
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence)
      const cred = await signInWithEmailAndPassword(auth, email, pass)
      if (cred.user) {
        await syncUserWithBackend(cred.user, { provider: 'password' })
      }
    } catch (err) {
      console.error('Email Login Error:', err)
      throw err
    }
  }

  const registerWithEmail = async (name: string, email: string, pass: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, pass)
      if (cred.user) {
        await updateProfile(cred.user, { displayName: name })
        await syncUserWithBackend(cred.user, { displayName: name, provider: 'password' })
      }
    } catch (err) {
      console.error('Email Register Error:', err)
      throw err
    }
  }

  const logout = async () => {
    try {
      clearAllChats()
      // Signed-in pages send the visitor to the sign-in page once this completes.
      await firebaseSignOut(auth)
      toast.success('Signed out')
    } catch (err) {
      console.error('Logout Error:', err)
      toast.error('Could not sign out. Please try again.')
    }
  }

  const getToken = async (): Promise<string | null> => {
    if (!auth.currentUser) return null
    try {
      return await auth.currentUser.getIdToken()
    } catch (err) {
      console.error('Error getting ID token:', err)
      return null
    }
  }

  const refreshAccount = async () => {
    const token = await getToken()
    if (token) setDbUser((await fetchWithAuth('/auth/me', token)).data)
  }

  // An app left open would miss a new message, so look again when the person comes back to it.
  useEffect(() => {
    let checkedAt = Date.now()
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || Date.now() - checkedAt < 60_000) return
      checkedAt = Date.now()
      refreshAccount().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
    // refreshAccount always acts on the current user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        dbUser,
        authInitializing,
        loading: authInitializing,
        loginWithGoogle,
        loginWithEmail,
        resetPassword,
        registerWithEmail,
        logout,
        getToken,
        refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
