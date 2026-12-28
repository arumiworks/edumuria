import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'
import { getStorage, type FirebaseStorage } from 'firebase/storage'

const REQUIRED_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const

function trimEnv(value: unknown): string {
  return String(value ?? '').trim()
}

const firebaseEnv = {
  apiKey: trimEnv(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: trimEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: trimEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: trimEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: trimEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: trimEnv(import.meta.env.VITE_FIREBASE_APP_ID),
  measurementId: trimEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID),
}

export const missingFirebaseEnvKeys = REQUIRED_ENV_KEYS.filter((key) => {
  const values = {
    VITE_FIREBASE_API_KEY: firebaseEnv.apiKey,
    VITE_FIREBASE_AUTH_DOMAIN: firebaseEnv.authDomain,
    VITE_FIREBASE_PROJECT_ID: firebaseEnv.projectId,
    VITE_FIREBASE_STORAGE_BUCKET: firebaseEnv.storageBucket,
    VITE_FIREBASE_MESSAGING_SENDER_ID: firebaseEnv.messagingSenderId,
    VITE_FIREBASE_APP_ID: firebaseEnv.appId,
  }
  return values[key].length === 0
})

export const isFirebaseConfigured = missingFirebaseEnvKeys.length === 0

export const FIRESTORE_DATABASE_ID =
  trimEnv(import.meta.env.VITE_FIREBASE_DATABASE_ID) || 'default' // pragma: allowlist secret

const firebaseConfig = {
  apiKey: firebaseEnv.apiKey,
  authDomain: firebaseEnv.authDomain,
  projectId: firebaseEnv.projectId,
  storageBucket: firebaseEnv.storageBucket,
  messagingSenderId: firebaseEnv.messagingSenderId,
  appId: firebaseEnv.appId,
  measurementId: firebaseEnv.measurementId || undefined,
}

let app: FirebaseApp | null = null
let auth: Auth | null = null
let db: Firestore | null = null
let storage: FirebaseStorage | null = null
let googleProvider: GoogleAuthProvider | null = null

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
  auth = getAuth(app)
  db =
    FIRESTORE_DATABASE_ID && FIRESTORE_DATABASE_ID !== '(default)'
      ? getFirestore(app, FIRESTORE_DATABASE_ID)
      : getFirestore(app)
  storage = getStorage(app)
  googleProvider = new GoogleAuthProvider()
  googleProvider.setCustomParameters({ prompt: 'select_account' })
}

export { app, auth, db, storage, googleProvider }
