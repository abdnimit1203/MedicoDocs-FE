import { useEffect, useRef, useState } from 'react'

export type VoiceLanguage = 'bn-BD' | 'en-US'

interface Recognizer {
  lang: string
  interimResults: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

const PROBLEMS: Record<string, string> = {
  'not-allowed': 'Allow the microphone for this site in your browser, then try again.',
  'service-not-allowed': 'Voice typing is switched off in this browser.',
  'audio-capture': 'No microphone was found.',
  network: 'Voice typing needs an internet connection.',
  'language-not-supported': 'This browser cannot type that language by voice.',
}

/** The browser's own speech-to-text: free, no AI requests used. `supported` is false where a browser has none. */
export function useVoiceTyping(onText: (text: string) => void, onProblem: (message: string) => void) {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const current = useRef<Recognizer | null>(null)

  useEffect(() => {
    setSupported('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)
    return () => current.current?.abort()
  }, [])

  const stop = () => current.current?.stop()

  /** Drops what is being heard, so late words can't land in the next question. */
  const cancel = () => {
    if (!current.current) return
    current.current.onresult = null
    current.current.abort()
  }

  const start = (language: VoiceLanguage) => {
    cancel()
    const Recognition = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
    const recognizer: Recognizer = new Recognition()
    recognizer.lang = language
    recognizer.interimResults = true
    recognizer.onresult = (e) => onText(Array.from(e.results, (r) => r[0].transcript).join(' ').trim())
    recognizer.onerror = (e) => PROBLEMS[e.error] && onProblem(PROBLEMS[e.error])
    recognizer.onend = () => {
      if (current.current !== recognizer) return
      current.current = null
      setListening(false)
    }
    current.current = recognizer
    try {
      recognizer.start()
      setListening(true)
    } catch {
      current.current = null
      setListening(false)
      onProblem('Voice typing could not start. Please try again.')
    }
  }

  return { supported, listening, start, stop, cancel }
}
