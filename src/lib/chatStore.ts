import { ChatCost, ChatSource } from './api'

/** Chats live only in this browser. They are removed on sign-out. */
export interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
  sources?: ChatSource[]
  error?: { code?: string; message: string }
  stopped?: boolean
  cost?: ChatCost
}

export interface Conversation {
  id: string
  messages: ChatMessage[]
  updatedAt: number
}

const PREFIX = 'medicodocs.chats.'
const MAX_CONVERSATIONS = 20

export function loadChats(userId: string): Conversation[] {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + userId) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export function saveChats(userId: string, chats: Conversation[]) {
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify(chats.slice(0, MAX_CONVERSATIONS)))
  } catch {
    // Storage full or blocked: the open chat still works, it just isn't kept.
  }
}

export function clearAllChats() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => localStorage.removeItem(key))
  } catch {
    // Storage blocked: nothing was saved either.
  }
}
