import { Notice } from '@/components/NoticeCard'

export interface AdminAccount {
  uid: string
  email: string
  name: string
  provider: string
  joinedAt: string
  lastActiveAt: string | null
  blocked: boolean
  blockReason: string
  notice: (Notice & { answer?: 'yes' | 'no' | null; reply?: string; answeredAt?: string }) | null
  /** Shared AI requests a day, when an admin set one. */
  aiLimit: number | null
  records: number
  recordBytes: number
  photos: number
  photoBytes: number
  photosCountedAt: string | null
  uploadsToday: number
  sharedToday: number
  ownToday: number
  aiToday: number
  aiWeek: number
  signs: string[]
}

export interface AiDay {
  day: string
  shared: number
  own: number
}

export interface AdminOverview {
  accounts: AdminAccount[]
  days: AiDay[]
  limits: { sharedAi: number; uploads: number }
}

export interface AccountDetail {
  account: AdminAccount
  days: AiDay[]
  history: {
    _id: string
    admin: string
    action: 'message' | 'warning' | 'take_back' | 'answer' | 'block' | 'unblock' | 'ai_limit'
    note: string
    createdAt: string
  }[]
}

export type AdminTool = 'message' | 'ai' | 'block'

export const spaceOf = (a: AdminAccount) => a.recordBytes + a.photoBytes
export const nameOf = (a: AdminAccount) => a.name || a.email
