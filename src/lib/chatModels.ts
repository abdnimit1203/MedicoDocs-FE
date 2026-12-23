/** The models a person can pick in the chat. The server tries the others when the picked one is busy. */
export const CHAT_MODELS = [
  { id: 'gemini-3.5-flash-lite', name: 'Quick', about: 'Answers in a few seconds' },
  { id: 'gemini-3.5-flash', name: 'Balanced', about: 'A little slower' },
  { id: 'gemini-3.6-flash', name: 'Careful', about: 'Best for long questions, often busy' },
]

export const modelName = (id?: string) => CHAT_MODELS.find((m) => m.id === id)?.name

const KEY = 'medicodocs.model'

export function savedModel(): string {
  try {
    const id = localStorage.getItem(KEY)
    if (modelName(id ?? '')) return id!
  } catch {
    // Storage blocked: use the default.
  }
  return CHAT_MODELS[0].id
}

export function saveModel(id: string) {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // The choice still holds until the page is closed.
  }
}
