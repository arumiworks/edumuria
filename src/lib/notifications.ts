import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging'
import type { UserProfile } from '../types/muria'
import { app, auth, db } from './firebase'

const VAPID_KEY = String(import.meta.env.VITE_FIREBASE_VAPID_KEY || '').trim()

export function isInstalledMobileApp(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean(nav.standalone)
  )
}

export function isIosSafariWithoutInstall(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const isIos = /iPad|iPhone|iPod/.test(ua)
  return isIos && !isInstalledMobileApp()
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

async function hashTokenId(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export async function enableDevicePushNotifications(profile: UserProfile): Promise<{
  ok: boolean
  message: string
}> {
  if (isIosSafariWithoutInstall()) {
    return {
      ok: false,
      message:
        'Di iPhone/iPad, ketuk tombol Bagikan lalu pilih "Tambahkan ke Layar Utama" terlebih dahulu, kemudian buka aplikasi EduMuria dari Layar Utama untuk mengaktifkan notifikasi.',
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return { ok: false, message: 'Perangkat/browser ini belum mendukung notifikasi push.' }
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return {
      ok: false,
      message: 'Izin notifikasi belum diberikan. Aktifkan izin notifikasi di pengaturan browser/HP.',
    }
  }

  if (!app || !db) {
    return { ok: false, message: 'Layanan aplikasi belum siap.' }
  }

  const messagingSupported = await isSupported().catch(() => false)
  if (!messagingSupported) {
    return {
      ok: true,
      message: 'Izin notifikasi perangkat aktif (mode notifikasi lokal browser).',
    }
  }

  if (!VAPID_KEY) {
    return {
      ok: true,
      message:
        'Izin notifikasi browser aktif. Untuk push jarak jauh saat aplikasi tertutup, Super Admin perlu mengisi kunci Web Push (VAPID) di pengaturan deployment.',
    }
  }

  const registration = await navigator.serviceWorker.ready
  const messaging = getMessaging(app)
  const token = await getToken(messaging, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration,
  })

  if (!token) {
    return { ok: false, message: 'Token perangkat tidak diperoleh. Coba muat ulang halaman.' }
  }

  const tokenId = await hashTokenId(token)
  await setDoc(doc(db, 'fcm_tokens', tokenId), {
    token,
    uid: profile.uid,
    email: profile.email,
    nama: profile.nama,
    role: profile.role,
    npsn: profile.npsn,
    kecamatan: profile.kecamatan,
    dailyReminderEnabled: Boolean(profile.dailyReminderEnabled),
    deviceLabel: navigator.userAgent.slice(0, 120),
    updatedAt: serverTimestamp(),
  })

  return {
    ok: true,
    message: 'Notifikasi HP berhasil diaktifkan untuk perangkat ini.',
  }
}

export function subscribeForegroundPush(
  onReceive: (payload: { title: string; body: string }) => void,
): () => void {
  if (!app || typeof window === 'undefined') return () => {}
  let unsub: (() => void) | null = null
  isSupported()
    .then((ok) => {
      if (!ok || !app) return
      const messaging = getMessaging(app)
      unsub = onMessage(messaging, (msg) => {
        const title = msg.notification?.title || 'EduMuria'
        const body = msg.notification?.body || ''
        onReceive({ title, body })
      })
    })
    .catch(() => {})
  return () => {
    if (unsub) unsub()
  }
}

async function callPushEndpoint(body: Record<string, unknown>): Promise<{
  ok: boolean
  sentCount: number
  failedCount: number
  message?: string
}> {
  const user = auth?.currentUser
  if (!user) {
    return { ok: false, sentCount: 0, failedCount: 0, message: 'Pengguna belum masuk.' }
  }
  try {
    const idToken = await user.getIdToken()
    const res = await fetch('/api/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) {
      return {
        ok: false,
        sentCount: 0,
        failedCount: 0,
        message: String(data.error || `Gagal mengirim notifikasi (${res.status}).`),
      }
    }
    return {
      ok: true,
      sentCount: Number(data.sentCount ?? 0),
      failedCount: Number(data.failedCount ?? 0),
      message: typeof data.message === 'string' ? data.message : undefined,
    }
  } catch {
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      message: 'Layanan kirim notifikasi jarak jauh belum aktif di lingkungan ini.',
    }
  }
}

export async function sendAdminPushNotification(params: {
  title: string
  body: string
  targetScope: 'all' | 'role' | 'school'
  targetValue: string
  link?: string
}) {
  return callPushEndpoint({
    mode: 'broadcast',
    ...params,
  })
}

export async function notifyNewRegistration(params: {
  applicantName: string
  schoolName: string
  requestedRole: string
}) {
  return callPushEndpoint({
    mode: 'new_registration',
    title: 'Pendaftar Baru Menunggu Persetujuan',
    body: `${params.applicantName} (${params.requestedRole}) dari ${params.schoolName} mengajukan akun EduMuria.`,
    link: '/?modul=superadmin',
  })
}

export async function notifyApprovalDecision(params: {
  targetUid: string
  approved: boolean
  role: string
  note?: string
}) {
  return callPushEndpoint({
    mode: 'approval_decision',
    targetUid: params.targetUid,
    title: params.approved ? 'Akun EduMuria Anda Disetujui!' : 'Pembaruan Pengajuan Akun EduMuria',
    body: params.approved
      ? `Selamat, akun Anda aktif sebagai ${params.role}. Ketuk untuk membuka ruang kerja.`
      : params.note || 'Pengajuan akun belum disetujui. Silakan periksa data sekolah Anda.',
    link: '/',
  })
}
