'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { toast } from 'react-hot-toast'
import { ArrowUp, Copy, History, Pencil, Plus, RotateCw, Square, Trash2, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { ChatRequest, ChatSource, IMedicalRecord, NEEDS_OWN_KEY, streamChat } from '@/lib/api'
import { ChatMessage, Conversation, loadChats, saveChats } from '@/lib/chatStore'
import { formatDate } from '@/lib/dates'
import { isTestReport, listPeople } from '@/lib/records'

const MAX_LENGTH = 2000

interface AssistantChatProps {
  userId: string
  records: IMedicalRecord[]
  onOpenRecord: (record: IMedicalRecord) => void
  onOpenSettings: () => void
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

export function AssistantChat({ userId, records, onOpenRecord, onOpenSettings }: AssistantChatProps) {
  const { getToken } = useAuth()
  const [chats, setChats] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [input, setInput] = useState('')
  const [person, setPerson] = useState('')
  const [language, setLanguage] = useState<ChatRequest['language']>('auto')
  const [streaming, setStreaming] = useState<ChatMessage | null>(null)

  const abortRef = useRef<AbortController | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const followRef = useRef(true)

  useEffect(() => {
    setChats(loadChats(userId))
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
    if (box && followRef.current) box.scrollTop = box.scrollHeight
  }, [messages.length, streaming, activeId])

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
      await streamChat(
        await getToken(),
        {
          message: question,
          history: before.filter((m) => m.text).map(({ role, text }) => ({ role, text })).slice(-8),
          language,
          patientName: person || undefined,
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

  const newChat = () => {
    abortRef.current?.abort()
    setActiveId(null)
    setShowHistory(false)
    inputRef.current?.focus()
  }

  const deleteChat = (id: string) => {
    const rest = chats.filter((c) => c.id !== id)
    setChats(rest)
    saveChats(userId, rest)
    if (id === activeId) setActiveId(null)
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

  const historyList = (
    <ul className="divide-y divide-line">
      {chats.map((c) => (
        <li key={c.id} className={`flex items-center ${c.id === activeId ? 'bg-leaf-wash' : ''}`}>
          <button
            onClick={() => { if (!streaming) { setActiveId(c.id); setShowHistory(false) } }}
            disabled={!!streaming}
            className="flex-1 min-w-0 px-4 py-3 text-left hover:bg-desk/60"
          >
            <span className="block text-[15px] font-semibold truncate">{c.messages[0]?.text}</span>
            <span className="block text-sm text-muted">{formatDate(new Date(c.updatedAt).toISOString())}</span>
          </button>
          <button onClick={() => deleteChat(c.id)} disabled={!!streaming} aria-label="Delete this chat" className="icon-btn mr-1">
            <Trash2 className="w-4 h-4" />
          </button>
        </li>
      ))}
      {chats.length === 0 && <li className="px-4 py-4 text-[15px] text-muted">Your past chats will show here.</li>}
    </ul>
  )

  return (
    <div className="sheet grid lg:grid-cols-[17rem_1fr] h-[calc(100dvh-10rem)] md:h-[calc(100dvh-7rem)] min-h-[26rem] overflow-hidden">
      <aside className="hidden lg:flex flex-col border-r border-line min-h-0">
        <div className="p-3 border-b border-line">
          <button onClick={newChat} className="btn-plain w-full"><Plus className="w-4 h-4" /> New chat</button>
        </div>
        <div className="flex-1 overflow-y-auto">{historyList}</div>
      </aside>

      <div className="flex flex-col min-h-0 min-w-0 relative">
        <div className="flex items-center gap-2 px-3 sm:px-5 py-2 border-b border-line">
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
          <div className="lg:hidden flex ml-auto">
            <button onClick={() => setShowHistory(true)} aria-label="Past chats" className="icon-btn"><History className="w-5 h-5" /></button>
            <button onClick={newChat} aria-label="New chat" className="icon-btn"><Plus className="w-5 h-5" /></button>
          </div>
        </div>

        {showHistory && (
          <div className="lg:hidden absolute inset-0 z-10 bg-white flex flex-col">
            <div className="flex items-center justify-between pl-4 pr-1 py-1.5 border-b border-line">
              <h2 className="font-bold text-lg">Past chats</h2>
              <button onClick={() => setShowHistory(false)} aria-label="Close" className="icon-btn"><X className="w-5 h-5" /></button>
            </div>
            <div className="overflow-y-auto">{historyList}</div>
          </div>
        )}

        <div
          ref={scrollRef}
          onScroll={(e) => {
            const box = e.currentTarget
            followRef.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60
          }}
          className="flex-1 overflow-y-auto px-4 sm:px-6 py-5"
        >
          {shown.length === 0 ? (
            <div className="max-w-2xl mx-auto sm:pt-8">
              <h1 className="text-2xl font-bold">Ask about your family’s records</h1>
              <p className="mt-2 text-muted">
                Answers come only from what you have saved here, in English or বাংলা. Each one links to the record it came
                from, so you can check it against the paper.
              </p>
              {starters.length > 0 ? (
                <ul className="mt-6 border-y border-line divide-y divide-line">
                  {starters.map((s) => (
                    <li key={s}>
                      <button onClick={() => ask(s, [])} className="w-full py-3 text-left text-[17px] text-leaf-dark hover:underline underline-offset-4">{s}</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6">Add a prescription or test report first, then come back to ask about it.</p>
              )}
              <p className="mt-6 text-[15px] text-muted">
                Your question and the matching records go to Google’s Gemini to be answered. Saved patient names are replaced
                with codes first. On a free key Google may keep and review what is sent, so leave out anything you would not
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
                      <p className="max-w-[85%] px-4 py-2.5 rounded-lg bg-desk text-[17px] whitespace-pre-line break-words">{m.text}</p>
                    </div>
                  )
                }
                return (
                  <div key={i} className="space-y-2">
                    {m.text && <Answer message={m} onOpen={openSource} />}
                    {streaming && isLast && !m.text && <p className="text-muted animate-pulse">Reading your records</p>}
                    {m.stopped && <p className="text-[15px] text-muted">You stopped this answer.</p>}
                    {m.error && (
                      <div role="alert" className="p-4 rounded-md bg-unsure-wash border border-unsure-line">
                        <p>{m.error.message}</p>
                        {m.error.code && NEEDS_OWN_KEY.includes(m.error.code) && (
                          <button onClick={onOpenSettings} className="btn-plain mt-3">Go to AI key settings</button>
                        )}
                      </div>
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
                )
              })}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); ask(input, messages) }}
          className="border-t border-line px-3 sm:px-6 pt-3 pb-2"
        >
          <div className="max-w-2xl mx-auto flex items-end gap-2">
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
              placeholder="Ask in English or বাংলা"
              className="field resize-none text-[17px] leading-snug"
            />
            {streaming ? (
              <button type="button" onClick={() => abortRef.current?.abort()} aria-label="Stop" className="btn-plain w-11 px-0 shrink-0">
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button type="submit" disabled={!input.trim()} aria-label="Send" className="btn-primary w-11 px-0 shrink-0">
                <ArrowUp className="w-5 h-5" />
              </button>
            )}
          </div>
          <p className="max-w-2xl mx-auto mt-1.5 text-sm text-muted">Can make mistakes. Ask your doctor before changing any medicine.</p>
        </form>
      </div>
    </div>
  )
}
