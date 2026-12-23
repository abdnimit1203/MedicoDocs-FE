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
  /** A message from the admin that has not been read yet. */
  warning: { message: string; sentAt: string } | null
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
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
