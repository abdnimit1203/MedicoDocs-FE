import { initializeApp, getApps, getApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'

// Firebase Web SDK Configuration from env
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

// Initialize Firebase Web App safely
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

/**
 * Loads Google's sign-in files before the button is pressed. On desktop, Firebase
 * only starts loading them after the click, and if that takes more than a few
 * seconds the browser blocks the window as an unasked-for pop-up. Phones already
 * load them early. There is no public call for this, so failing is harmless:
 * the button then works the way it did before.
 */
export async function prepareGoogleWindow(): Promise<void> {
  try {
    await auth.authStateReady()
    const inner = auth as unknown as { _popupRedirectResolver?: { _initialize(a: unknown): Promise<unknown> } }
    await inner._popupRedirectResolver?._initialize(auth)
  } catch (err) {
    console.warn('Google sign-in could not be prepared early:', err)
  }
}

export default app
