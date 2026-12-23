export type DocumentType = 'visit' | 'prescription' | 'test_report'

export interface ITestResultItem {
  parameter: string
  value: string
  unit?: string
  referenceRange?: string
  flag?: 'NORMAL' | 'HIGH' | 'LOW' | 'ABNORMAL' | string
}

export interface IMedicineItem {
  name: string
  strength?: string
  frequency?: string
  duration?: string
  instructions?: string
}

export interface IMedicalRecord {
  _id: string
  userId: string
  patientName: string
  relationship: string
  documentType?: DocumentType
  doctorName?: string
  doctorSpecialty?: string
  clinicLocation?: string
  visitDate?: string
  prescriptionDate?: string
  effectiveDate?: string
  category?: string
  // Clinical diagnosis/notes/advice text only. Structured medicines live in `medicines` below.
  medicinesOrNotes?: string
  imageRef?: {
    url?: string
    thumbnail?: string
    fileId?: string
    dimensions?: { width?: number; height?: number }
  }
  medicines?: IMedicineItem[]

  // Extended Test Report fields (testsOrdered/followUpDate are legacy, pre-'visit'-retirement only)
  testName?: string
  labName?: string
  testsOrdered?: string
  followUpDate?: string
  testResults?: ITestResultItem[]

  createdAt: string
  updatedAt: string
}

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message)
  }
}

/** AI errors that the user can fix by adding their own key. */
export const NEEDS_OWN_KEY = ['SHARED_LIMIT', 'DAILY_ALLOWANCE', 'AI_NOT_CONFIGURED', 'OWN_KEY_REJECTED']

async function request(endpoint: string, token: string | null, options: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers as Record<string, string>),
      },
    })
  } catch (err: any) {
    if (err?.name === 'AbortError') throw err
    throw new ApiError('Could not reach MedicoDocs. Check your internet connection and try again.', 0)
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new ApiError(
      data?.error?.message || 'Something went wrong. Please try again.',
      response.status,
      data?.error?.code
    )
  }
  return response
}

export async function fetchWithAuth(endpoint: string, token: string | null, options: RequestInit = {}) {
  return (await request(endpoint, token, options)).json()
}

export interface AiSettings {
  canSaveKey: boolean
  ownKey: { last4: string; status: 'active' | 'rejected'; savedAt: string } | null
  usage: {
    shared: number
    sharedLimit: number
    own: number
    /** Google said this key has nothing left today. It never says how much is left before that. */
    sharedLimitHit: boolean
    ownLimitHit: boolean
    resetsAt: string
  }
}

export interface MedicineInfo {
  generic: string
  company: string
}

export interface ChatSource {
  ref: string
  recordId: string
  title: string
  patientName: string
  date: string | null
}

export interface ChatRequest {
  message: string
  history: { role: 'user' | 'assistant'; text: string }[]
  language: 'auto' | 'bn' | 'en'
  patientName?: string
  model?: string
}

/** What an answer took from the key that paid for it. */
export interface ChatCost {
  keySource: 'own' | 'shared'
  tokens: number
  model?: string
}

/** Streams an answer. `onText` receives the whole answer so far, with real names put back. */
export async function streamChat(
  token: string | null,
  body: ChatRequest,
  signal: AbortSignal,
  onText: (text: string, sources: ChatSource[]) => void
): Promise<ChatCost> {
  const response = await request('/assistant/stream', token, {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  })
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()

  let names = new Map<string, string>()
  let sources: ChatSource[] = []
  let text = ''
  let buffer = ''
  let cost: ChatCost | null = null

  const handle = (line: string) => {
    if (!line.trim()) return
    const event = JSON.parse(line)
    if (event.type === 'meta') {
      sources = event.sources
      names = new Map(event.people.map((p: { code: string; name: string }) => [p.code, p.name]))
    } else if (event.type === 'delta') {
      text += event.text
      onText(text.replace(/Person-\d+/g, (code) => names.get(code) ?? code), sources)
    } else if (event.type === 'restart') {
      text = ''
    } else if (event.type === 'done') {
      cost = { keySource: event.keySource, tokens: event.tokens ?? 0, model: event.model }
    } else if (event.type === 'error') {
      throw new ApiError(event.message, 502)
    }
  }

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    lines.forEach(handle)
  }
  handle(buffer)
  if (!cost) throw new ApiError('The answer was cut off. Please try again.', 502)
  if (!text) throw new ApiError('The assistant had no answer to that. Try asking in another way.', 502)
  return cost
}
