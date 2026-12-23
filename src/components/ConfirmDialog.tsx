'use client'

import React, { useEffect, useRef, useState } from 'react'

interface Question {
  title: string
  text?: string
  /** What the yes button says, for example "Yes, delete". */
  yes: string
  no?: string
}

let show: ((question: Question, answer: (yes: boolean) => void) => void) | null = null

/** Asks a yes or no question in a small window. Resolves to true only when the person says yes. */
export const askFirst = (question: Question) =>
  new Promise<boolean>((resolve) => (show ? show(question, resolve) : resolve(false)))

/** Draws the questions asked with `askFirst`. Placed once, in the root layout. */
export function ConfirmDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const answerRef = useRef<((yes: boolean) => void) | null>(null)
  const [question, setQuestion] = useState<Question | null>(null)

  const finish = (yes: boolean) => {
    answerRef.current?.(yes)
    answerRef.current = null
    setQuestion(null)
  }

  useEffect(() => {
    show = (next, answer) => {
      answerRef.current?.(false)
      answerRef.current = answer
      setQuestion(next)
    }
    return () => {
      show = null
    }
  }, [])

  // The browser's own modal: it sits above every other window and keeps the keyboard inside.
  useEffect(() => {
    if (question && !dialogRef.current?.open) dialogRef.current?.showModal()
  }, [question])

  if (!question) return null

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="confirm-title"
      onCancel={(e) => { e.preventDefault(); finish(false) }}
      // Escape must close only this, not the window behind it.
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && finish(false)}
      className="confirm m-auto w-[calc(100%-2rem)] max-w-sm p-0 rounded-xl bg-white text-ink border border-line shadow-sheet backdrop:bg-ink/50"
    >
      <div className="p-5">
        <h2 id="confirm-title" className="text-lg font-bold leading-snug break-words">{question.title}</h2>
        {question.text && <p className="mt-1 text-muted break-words">{question.text}</p>}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" autoFocus onClick={() => finish(false)} className="btn-plain">{question.no ?? 'No'}</button>
          <button type="button" onClick={() => finish(true)} className="btn-primary">{question.yes}</button>
        </div>
      </div>
    </dialog>
  )
}
