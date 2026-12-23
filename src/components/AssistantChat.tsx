'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { toast } from 'react-hot-toast'
import { ArrowUp, Copy, Mic, MicOff, PanelLeft, Pencil, RotateCw, Square, SquarePen } from 'lucide-react'
import { AiQuota } from './AiQuota'
import { Bot, BotMood } from './Bot'
import { askFirst } from './ConfirmDialog'
import { ChatHistory } from './ChatHistory'
import { ModelPicker } from './ModelPicker'
import { useAuth } from '@/context/AuthContext'
import { ChatRequest, ChatSource, IMedicalRecord, NEEDS_OWN_KEY, streamChat } from '@/lib/api'
import { ChatMessage, Conversation, loadChats, saveChats } from '@/lib/chatStore'
import { formatDate } from '@/lib/dates'
import { CHAT_MODELS, modelName, savedModel, saveModel } from '@/lib/chatModels'
import { isPhotoOnly, isTestReport, listPeople } from '@/lib/records'
import { useVoiceTyping, VoiceLanguage } from '@/lib/useVoiceTyping'

const MAX_LENGTH = 2000

interface AssistantChatProps {
  userId: string
  records: IMedicalRecord[]
  onOpenRecord: (record: IMedicalRecord) => void
  onOpenSettings: () => void
  /** The phone keyboard is up: keep only what is needed to type and read. */
  compact: boolean
}

const STATUS: Record<BotMood, string> = {
  hello: 'Ready for your question',
  thinking: 'Reading your records',
  talking: 'Answering',
  happy: 'Glad to help',
  sad: 'Something went wrong',
}

const citedRefs = (text: string) => new Set([...text.matchAll(/\[(R\d+)\]/g)].map((m) => m[1]))
const withoutRefs = (text: string) => text.replace(/\s?\[R\d+\]/g, '')

function Answer({ message, onOpen }: { message: ChatMessage; onOpen: (source: ChatSource) => void }) {
  const sources = message.sources ?? []
  const cited = citedRefs(message.text)
  const used = sources.filter((s) => cited.has(s.ref))
  // Turn [R1] into a link the renderer below draws as a small numbered button.
  const markdown = message.text.replace(/\[(R\d+)\](?!\()/g, (whole, ref) =>
    sources.some((s) => s.ref === ref) ? `[${ref}](#${ref})` : ''
  )

  return (
    <div className="space-y-3">
      <div className="answer text-[17px] leading-relaxed">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          // Never load images or follow links the model writes: a scanned page could plant them.
          disallowedElements={['img']}
          components={{
            a: ({ href, children }) => {
              const source = sources.find((s) => `#${s.ref}` === href)
              if (!source) return <>{children}</>
              return (
                <button
                  type="button"
                  onClick={() => onOpen(source)}
                  title={`${source.title}, ${formatDate(source.date)}`}
                  aria-label={`Open source: ${source.title}, ${formatDate(source.date)}`}
                  className="mx-0.5 px-1.5 rounded bg-leaf-wash text-leaf-dark text-[13px] font-semibold align-[0.1em] hover:bg-leaf hover:text-white"
                >
                  {source.ref.slice(1)}
                </button>
              )
            },
            table: ({ children }) => (
              <div className="table-scroll">
                <table>{children}</table>
              </div>
            ),
          }}
        >
          {markdown}
        </ReactMarkdown>
      </div>

      {used.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
          {used.map((s) => (
            <li key={s.ref}>
              <button type="button" onClick={() => onOpen(s)} className="text-left text-muted hover:text-leaf-dark hover:underline underline-offset-4">
                <span className="font-semibold text-leaf-dark">{s.ref.slice(1)}</span> {s.title}, {formatDate(s.date)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function AssistantChat({ userId, records, onOpenRecord, onOpenSettings, compact }: AssistantChatProps) {
  const { getToken } = useAuth()
  const [chats, setChats] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [input, setInput] = useState('')
  const [person, setPerson] = useState('')
  const [language, setLanguage] = useState<ChatRequest['language']>('auto')
  const [streaming, setStreaming] = useState<ChatMessage | null>(null)
  const [model, setModel] = useState(CHAT_MODELS[0].id)
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguage>('bn-BD')
  const typedRef = useRef('')
  const voice = useVoiceTyping(
    (heard) => setInput(`${typedRef.current} ${heard}`.trim().slice(0, MAX_LENGTH)),
    (problem) => toast.error(problem)
  )

  const abortRef = useRef<AbortController | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const followRef = useRef(true)

  useEffect(() => {
    setChats(loadChats(userId))
    setModel(savedModel())
    return () => abortRef.current?.abort()
  }, [userId])

  const messages = chats.find((c) => c.id === activeId)?.messages ?? []
  const people = useMemo(() => listPeople(records), [records])

  const starters = useMemo(() => {
    const list: string[] = []
    const prescription = records.find((r) => !isTestReport(r) && r.medicines?.length)
    const report = records.find(isTestReport)
    if (prescription) {
      list.push(`What is each medicine on ${prescription.patientName}'s last prescription for?`)
      list.push(`${prescription.patientName} শেষ প্রেসক্রিপশনে কোন ওষুধ কখন খেতে বলেছে?`)
    }
    if (report) list.push(`Which results were outside the range in ${report.patientName}'s ${report.testName || 'last test report'}?`)
    if (records.length > 1) list.push('Summarise the medical history for a new doctor')
    return list
  }, [records])

  // Follow the answer as it grows, unless the reader has scrolled up.
  useEffect(() => {
    const box = scrollRef.current
    if (box && followRef.current && (messages.length > 0 || streaming)) box.scrollTop = box.scrollHeight
  }, [messages.length, streaming, activeId, compact])

  useEffect(() => {
    if (!showHistory) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setShowHistory(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showHistory])

  useEffect(() => {
    const box = inputRef.current
    if (!box) return
    box.style.height = 'auto'
    box.style.height = `${Math.min(box.scrollHeight, 180)}px`
  }, [input])

  const store = (id: string, next: ChatMessage[]) =>
    setChats((prev) => {
      const updated = [{ id, messages: next, updatedAt: Date.now() }, ...prev.filter((c) => c.id !== id)]
      saveChats(userId, updated)
      return updated
    })

  /** Asks `text`, with `before` as the conversation so far. */
  const ask = async (text: string, before: ChatMessage[]) => {
    const question = text.trim()
    if (!question || streaming) return
    voice.cancel()
    const id = activeId ?? crypto.randomUUID()
    const asked: ChatMessage[] = [...before, { role: 'user', text: question }]
    setActiveId(id)
    setInput('')
    followRef.current = true
    store(id, asked)

    const abort = new AbortController()
    abortRef.current = abort
    const answer: ChatMessage = { role: 'assistant', text: '' }
    setStreaming({ ...answer })

    try {
      answer.cost = await streamChat(
        await getToken(),
        {
          message: question,
          history: before.filter((m) => m.text).map(({ role, text }) => ({ role, text })).slice(-8),
          language,
          patientName: person || undefined,
          model,
        },
        abort.signal,
        (soFar, sources) => {
          answer.text = soFar
          answer.sources = sources
          setStreaming({ ...answer })
        }
      )
    } catch (err: any) {
      if (abort.signal.aborted) answer.stopped = true
      else answer.error = { code: err.code, message: err.message || 'Something went wrong. Please try again.' }
    }
    store(id, [...asked, answer])
    setStreaming(null)
    abortRef.current = null
  }

  const listen = (lang: VoiceLanguage) => {
    typedRef.current = input
    setVoiceLanguage(lang)
    voice.start(lang)
  }

  const photoOnly = records.filter(isPhotoOnly)

  const newChat = () => {
    abortRef.current?.abort()
    setActiveId(null)
    setShowHistory(false)
    inputRef.current?.focus()
  }

  const deleteChat = async (id: string) => {
    const title = chats.find((c) => c.id === id)?.messages[0]?.text.slice(0, 80)
    if (!(await askFirst({ title: 'Delete this chat?', text: title, yes: 'Yes, delete' }))) return
    const rest = chats.filter((c) => c.id !== id)
    setChats(rest)
    saveChats(userId, rest)
    if (id === activeId) setActiveId(null)
  }

  const deleteAll = async () => {
    if (!(await askFirst({ title: 'Delete all chats?', text: 'Every chat saved in this browser will be gone.', yes: 'Yes, delete all' }))) return
    setChats([])
    saveChats(userId, [])
    setActiveId(null)
    setShowHistory(false)
  }

  const openSource = (source: ChatSource) => {
    const record = records.find((r) => r._id === source.recordId)
    if (record) onOpenRecord(record)
    else toast.error('That record has been deleted.')
  }

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(withoutRefs(text))
      toast.success('Copied')
    } catch {
      toast.error('Your browser did not allow copying.')
    }
  }

  const lastQuestion = messages.map((m) => m.role).lastIndexOf('user')
  const beforeLast = messages.slice(0, Math.max(lastQuestion, 0))
  const shown = streaming ? [...messages, streaming] : messages
  const last = shown[shown.length - 1]
  const moodOf = (m?: ChatMessage): BotMood => {
    if (!m || m.role === 'user') return 'hello'
    if (m === streaming) return m.text ? 'talking' : 'thinking'
    if (m.error) return 'sad'
    return m.stopped ? 'hello' : 'happy'
  }
  const mood = moodOf(last)

  const history = {
    chats,
    activeId,
    busy: !!streaming,
    onNew: newChat,
    onOpen: (id: string) => { setActiveId(id); setShowHistory(false); followRef.current = true },
    onDelete: deleteChat,
    onDeleteAll: deleteAll,
  }

  return (
    <div className="flex-1 min-h-0 grid grid-rows-[minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)] overflow-hidden bg-white md:border md:border-line md:rounded-lg">
      <aside className="hidden lg:block border-r border-line min-h-0"><ChatHistory {...history} /></aside>

      <div className="flex flex-col min-h-0 min-w-0 relative">
        <div className={`flex items-center gap-2 sm:gap-3 px-2 sm:px-5 border-b border-line ${compact ? 'py-1' : 'py-2 sm:py-2.5'}`}>
          <button onClick={() => setShowHistory(true)} aria-label="Past chats" title="Past chats" className="icon-btn lg:hidden"><PanelLeft className="w-6 h-6" /></button>
          <Bot mood={mood} className={compact ? 'w-8 h-9' : 'w-10 h-11 sm:w-12 sm:h-[3.3rem]'} />
          <div className="min-w-0 flex-1">
            <h1 className="font-bold text-lg leading-tight">Medico Bot</h1>
            <p className="text-[15px] leading-snug" aria-live="polite">{voice.listening ? 'Listening' : STATUS[mood]}</p>
          </div>
          <div className="hidden sm:block max-w-64 text-right">
            <AiQuota refreshKey={streaming === null} onOpenSettings={onOpenSettings} className="!text-right" />
          </div>
          <button onClick={newChat} aria-label="New chat" title="New chat" className="icon-btn lg:hidden"><SquarePen className="w-5 h-5" /></button>
        </div>
        <div className={`${compact ? 'hidden' : 'flex'} items-center gap-2 px-3 sm:px-5 py-2 border-b border-line`}>
          <label className="flex items-center gap-2 min-w-0 text-[15px]">
            <span className="text-muted hidden sm:inline">About</span>
            <select aria-label="Whose records to use" value={person} onChange={(e) => setPerson(e.target.value)} className="field min-w-0 truncate">
              <option value="">Everyone</option>
              {people.map((p) => <option key={p.key} value={p.name}>{p.name}</option>)}
            </select>
          </label>
          <select aria-label="Answer language" value={language} onChange={(e) => setLanguage(e.target.value as ChatRequest['language'])} className="field w-auto">
            <option value="auto">Same language</option>
            <option value="bn">বাংলা</option>
            <option value="en">English</option>
          </select>
        </div>

        {showHistory && (
          <div className="lg:hidden fixed inset-0 z-50 bg-ink/50" onClick={() => setShowHistory(false)}>
            <div role="dialog" aria-modal="true" aria-label="Past chats" onClick={(e) => e.stopPropagation()} className="drawer h-full w-[85%] max-w-sm bg-white pb-[env(safe-area-inset-bottom)]">
              <ChatHistory {...history} onClose={() => setShowHistory(false)} />
            </div>
          </div>
        )}

        <div
          ref={scrollRef}
          onScroll={(e) => {
            const box = e.currentTarget
            followRef.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60
          }}
          className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain break-words px-3 sm:px-6 py-5 chat-paper"
        >
          {shown.length === 0 ? (
            <div className="max-w-2xl mx-auto sm:pt-6">
              <div className="flex items-end gap-3">
                <Bot mood="hello" className="w-24 h-[6.6rem] sm:w-32 sm:h-[8.8rem]" />
                <div className="mb-6 p-4 rounded-2xl rounded-bl-sm bg-white border border-leaf/20 shadow-sm">
                  <h2 className="text-xl sm:text-2xl font-bold leading-tight">Hello! I’m Medico Bot.</h2>
                  <p className="mt-1">What would you like to know about your saved records?</p>
                </div>
              </div>
              <p className="mt-4 text-muted">
                Ask about any medicine, dose or test you have saved, in English or বাংলা. Each answer links to the record it
                came from, so you can check it against the paper.
              </p>
              {photoOnly.length > 0 && (
                <div className="mt-4 p-4 rounded-2xl bg-unsure-wash border border-unsure-line">
                  <p>
                    <span className="font-semibold">I can’t see {photoOnly.length === 1 ? 'one of your records' : `${photoOnly.length} of your records`} fully.</span>{' '}
                    I read typed text, and {photoOnly.length === 1 ? 'it has' : 'they have'} only a photo. Open {photoOnly.length === 1 ? 'it' : 'one'} and press “Read the photo again”.
                  </p>
                  <button type="button" onClick={() => onOpenRecord(photoOnly[0])} className="btn-plain mt-3">Open {photoOnly.length === 1 ? 'it' : 'the first one'}</button>
                </div>
              )}
              {starters.length > 0 ? (
                <ul className="mt-6 grid sm:grid-cols-2 gap-2">
                  {starters.map((s) => (
                    <li key={s}>
                      <button onClick={() => ask(s, [])} className="w-full h-full px-4 py-3 rounded-2xl bg-white border border-leaf/25 text-left leading-snug hover:border-leaf hover:bg-leaf-wash transition-colors">{s}</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6">Add a prescription or test report first, then come back to ask about it.</p>
              )}
              <p className="mt-6 text-[15px] text-muted">
                Your question and the matching records go to Google’s Gemini to be answered. Saved patient names are replaced
                with codes first. Voice typing is done by your browser, which may send the sound to its maker. On a free key Google may keep and review what is sent, so leave out anything you would not
                want read.
              </p>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto space-y-6" aria-live="polite" aria-busy={!!streaming}>
              {shown.map((m, i) => {
                const isLast = i === shown.length - 1
                if (m.role === 'user') {
                  return (
                    <div key={i} className="flex justify-end items-start gap-1">
                      {i === lastQuestion && !streaming && (
                        <button
                          onClick={() => {
                            setInput(m.text)
                            store(activeId!, beforeLast)
                            inputRef.current?.focus()
                          }}
                          aria-label="Edit this question"
                          className="icon-btn"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      <p className="max-w-[85%] px-4 py-2.5 rounded-2xl rounded-br-sm bg-leaf-dark text-white text-[17px] whitespace-pre-line break-words">{m.text}</p>
                    </div>
                  )
                }
                return (
                  <div key={i} className="sm:flex gap-3">
                    <Bot headOnly mood={moodOf(m)} className="w-12 h-9" />
                    <div className="min-w-0 flex-1 space-y-2 mt-1.5 sm:mt-0 p-4 rounded-2xl rounded-tl-sm bg-white border border-leaf/20 shadow-sm">
                    {m.text && <Answer message={m} onOpen={openSource} />}
                    {streaming && isLast && !m.text && (
                      <p className="flex items-center gap-2 text-muted">
                        <span aria-hidden className="flex gap-1">
                          {[0, 150, 300].map((ms) => <span key={ms} className="w-2 h-2 rounded-full bg-leaf animate-bounce" style={{ animationDelay: `${ms}ms` }} />)}
                        </span>
                        Reading your records
                      </p>
                    )}
                    {m.stopped && <p className="text-[15px] text-muted">You stopped this answer.</p>}
                    {m.error && (
                      <div role="alert">
                        <p className="font-semibold">Sorry, I couldn’t answer that.</p>
                        <p className="text-unsure">{m.error.message}</p>
                        {m.error.code && NEEDS_OWN_KEY.includes(m.error.code) && (
                          <button onClick={onOpenSettings} className="btn-plain mt-3">Go to AI key settings</button>
                        )}
                      </div>
                    )}
                    {m.cost && (
                      <p className="text-sm text-muted">
                        Took 1 request{m.cost.tokens > 0 && ` and ${m.cost.tokens.toLocaleString('en-US')} tokens`} from {m.cost.keySource === 'own' ? 'your own key' : 'the shared key'}
                        {modelName(m.cost.model) && ` (${modelName(m.cost.model)})`}
                      </p>
                    )}
                    {!(streaming && isLast) && (
                      <div className="flex gap-4">
                        {m.text && (
                          <button onClick={() => copy(m.text)} className="btn-text"><Copy className="w-4 h-4" /> Copy</button>
                        )}
                        {isLast && lastQuestion >= 0 && (
                          <button onClick={() => ask(messages[lastQuestion].text, beforeLast)} className="btn-text">
                            <RotateCw className="w-4 h-4" /> Ask again
                          </button>
                        )}
                      </div>
                    )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); ask(input, messages) }}
          className="border-t border-line px-3 sm:px-6 pt-2 sm:pt-3 pb-2 bg-white"
        >
          <AiQuota refreshKey={streaming === null} onOpenSettings={onOpenSettings} className={compact ? '!hidden' : 'sm:!hidden mb-1.5'} />
          {voice.listening && (
            <p className="max-w-2xl mx-auto mb-1.5 flex items-center gap-3 text-[15px]" role="status">
              <span className="flex items-center gap-2 font-semibold text-rx">
                <span aria-hidden className="w-2.5 h-2.5 rounded-full bg-rx animate-pulse" />
                Speak in {voiceLanguage === 'bn-BD' ? 'বাংলা' : 'English'}
              </span>
              <button type="button" onClick={() => listen(voiceLanguage === 'bn-BD' ? 'en-US' : 'bn-BD')} className="btn-text">
                Change to {voiceLanguage === 'bn-BD' ? 'English' : 'বাংলা'}
              </button>
            </p>
          )}
          <div className="max-w-2xl mx-auto flex items-end gap-1.5 p-1.5 rounded-[1.8rem] border border-line bg-white focus-within:border-leaf focus-within:ring-2 focus-within:ring-leaf/20">
            <ModelPicker value={model} onChange={(id) => { setModel(id); saveModel(id) }} />
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={MAX_LENGTH}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  ask(input, messages)
                }
              }}
              aria-label="Your question"
              placeholder="Ask Medico Bot"
              className="flex-1 min-w-0 px-1 py-2.5 bg-transparent resize-none text-[17px] leading-snug placeholder:text-muted focus:outline-none"
            />
            {voice.supported && !streaming && (
              <button
                type="button"
                onClick={() => (voice.listening ? voice.stop() : listen(language === 'en' ? 'en-US' : voiceLanguage))}
                aria-label={voice.listening ? 'Stop listening' : 'Speak your question'}
                title={voice.listening ? 'Stop listening' : 'Speak your question'}
                className={`w-11 h-11 shrink-0 inline-flex items-center justify-center rounded-full transition-colors ${voice.listening ? 'bg-rx-wash text-rx' : 'text-muted hover:bg-desk hover:text-ink'}`}
              >
                {voice.listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            )}
            {streaming ? (
              <button type="button" onClick={() => abortRef.current?.abort()} aria-label="Stop" className="btn-plain w-11 px-0 shrink-0 !rounded-full">
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button type="submit" disabled={!input.trim()} aria-label="Send" className="btn-primary w-11 px-0 shrink-0 !rounded-full">
                <ArrowUp className="w-5 h-5" />
              </button>
            )}
          </div>
          <p className={`max-w-2xl mx-auto mt-1.5 text-sm text-muted ${compact ? 'hidden' : ''}`}>Can make mistakes. Ask your doctor before changing any medicine.</p>
        </form>
      </div>
    </div>
  )
}
