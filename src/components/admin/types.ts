export interface AdminAccount {
  uid: string
  email: string
  name: string
  provider: string
  joinedAt: string
  lastActiveAt: string | null
  blocked: boolean
  blockReason: string
  warning: { message: string; sentAt: string; seenAt: string | null } | null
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
  history: { _id: string; admin: string; action: 'warn' | 'clear_warning' | 'block' | 'unblock'; note: string; createdAt: string }[]
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < 2) {
    value /= 1024
    unit++
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`
}

export const spaceOf = (a: AdminAccount) => a.recordBytes + a.photoBytes
