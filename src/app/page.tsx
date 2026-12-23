'use client'

import React, { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertTriangle } from 'lucide-react'
import { Footer } from '@/components/layout/Footer'
import { PaperPrescription } from '@/components/landing/PaperPrescription'
import { SmoothScroll } from '@/components/landing/SmoothScroll'
import { Navbar } from '@/components/Navbar'
import { useAuth } from '@/context/AuthContext'

const TYPED = [
  { name: 'Paracetamol', strength: '500 mg', how: '1+1+1, after food', long: '5 days' },
  { name: 'Omeprazole', strength: '20 mg', how: '1+0+1, before food', long: '14 days' },
  { name: 'Losartan', strength: '50 mg', how: '1+0+0', long: null },
]

const QUESTIONS = [
  {
    q: 'Is it really free?',
    a: 'Yes. Reading photos and answering questions uses Google’s Gemini through a key that everyone shares, so there is a daily limit for each person. If you reach it, you can add your own free Google key in Settings.',
  },
  {
    q: 'What is an API key, and do I need one?',
    a: 'It is a long password that lets MedicoDocs use Google’s AI on your behalf, with your own limit. You do not need one to start. If you add one, it is encrypted before it is stored and never shown again.',
  },
  {
    q: 'Can it read a doctor’s handwriting?',
    a: 'Often, but not always, and it can be wrong. Words it cannot read are marked, and nothing is saved until you have looked at it. Always compare medicines and doses with the paper.',
  },
  {
    q: 'Can I use it without the AI?',
    a: 'Yes. You can type records in yourself, keep the photo with them, and use search, trends and the printed summary. None of those send anything to Google’s AI.',
  },
]

function TypedRecord() {
  return (
    <div className="bg-white rounded-lg border border-line shadow-sheet p-4 sm:p-5">
      <p className="font-bold text-[17px]">Dr. Farhana Islam</p>
      <p className="text-[15px] text-muted">Rahima Khatun, 14/11/2026</p>
      <ul className="mt-2 divide-y divide-line border-t border-line text-[15px]">
        {TYPED.map((m) => (
          <li key={m.name} className="py-2">
            <div className="flex justify-between gap-3">
              <span><span className="font-semibold">{m.name}</span> {m.strength}</span>
              {m.long && <span className="text-muted whitespace-nowrap">{m.long}</span>}
            </div>
            <span className="text-muted">{m.how}</span>
            {!m.long && (
              <span className="mt-1 flex items-center gap-1.5 px-2 py-1 rounded bg-unsure-wash text-unsure text-sm">
                <AlertTriangle aria-hidden className="w-4 h-4 shrink-0" /> How long? Check the paper
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Home() {
  const { user, authInitializing } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (user && !authInitializing) router.replace('/dashboard')
  }, [user, authInitializing, router])

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <SmoothScroll />
      <Navbar />

      <main className="flex-1">
        {/* The paper, and what it becomes */}
        <section className="max-w-6xl mx-auto px-4 pt-10 sm:pt-16 pb-16 sm:pb-24 grid lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-14 items-center">
          <div>
            <h1 className="text-[2.6rem] sm:text-6xl font-bold leading-[1.04] tracking-tight">
              Get your family’s prescriptions out of the plastic file.
            </h1>
            <p className="mt-5 text-lg sm:text-xl text-muted max-w-[34rem]">
              Photograph a prescription or lab report. MedicoDocs types out the medicines, doses and results, so you can
              check them, find them again and show them to the next doctor.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="btn-primary px-6 min-h-12 text-[17px]">Create a free account</Link>
              <Link href="/login" className="btn-plain px-6 min-h-12 text-[17px]">Sign in</Link>
            </div>
          </div>

          <div className="relative max-w-xl mx-auto w-full sm:pb-52 sm:pr-10">
            <div className="-rotate-[1.4deg]"><PaperPrescription /></div>
            <div className="relative -mt-6 ml-auto w-[88%] sm:absolute sm:mt-0 sm:bottom-0 sm:-right-2 sm:w-[18rem]"><TypedRecord /></div>
          </div>
        </section>

        {/* Asking */}
        <section className="bg-white border-y border-line">
          <div className="max-w-6xl mx-auto px-4 py-16 sm:py-24 grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold leading-tight">“What was that tablet she took last winter?”</h2>
              <p className="mt-4 text-lg text-muted max-w-prose">
                Ask in English, বাংলা or both. Answers come only from the records you saved, and each one links back to
                the prescription or report it came from. If it is not in your records, it says so.
              </p>
            </div>
            <div className="border border-line rounded-lg p-5 sm:p-6 text-[17px] leading-relaxed">
              <p className="ml-auto w-fit max-w-[88%] px-4 py-2.5 rounded-lg bg-desk">আম্মুর গ্যাসের ওষুধটা কখন খেতে বলেছিল?</p>
              <p className="mt-5">
                ১৪/১১/২০২৬ তারিখের প্রেসক্রিপশনে <strong>Omeprazole 20 mg</strong> সকালে ১টা আর রাতে ১টা, খাবারের আগে,
                ১৪ দিন খেতে লেখা আছে।{' '}
                <span className="px-1.5 rounded bg-leaf-wash text-leaf-dark text-[13px] font-semibold">1</span>
              </p>
              <p className="mt-3 text-[15px] text-muted">
                <span className="font-semibold text-leaf-dark">1</span> Dr. Farhana Islam, 14/11/2026
              </p>
              <p className="mt-5 pt-3 border-t border-line text-sm text-muted">Example conversation</p>
            </div>
          </div>
        </section>

        {/* At the doctor's */}
        <section className="max-w-6xl mx-auto px-4 py-16 sm:py-24">
          <h2 className="text-3xl sm:text-4xl font-bold leading-tight max-w-2xl">For the ten minutes you get with a new doctor</h2>
          <div className="mt-10 grid md:grid-cols-3 gap-x-10 gap-y-8 text-lg">
            <div className="border-t-2 border-ink pt-4">
              <h3 className="font-bold">One page to hand over</h3>
              <p className="mt-1.5 text-muted">Past prescriptions and out-of-range results for one person, ready to print or save as a PDF.</p>
            </div>
            <div className="border-t-2 border-ink pt-4">
              <h3 className="font-bold">The same test over time</h3>
              <p className="mt-1.5 text-muted">Haemoglobin, creatinine, blood sugar. See each result as a line, next to the range printed on the report.</p>
            </div>
            <div className="border-t-2 border-ink pt-4">
              <h3 className="font-bold">Everyone in one account</h3>
              <p className="mt-1.5 text-muted">Parents, children, yourself. Pick a person to see only their records.</p>
            </div>
          </div>
        </section>

        {/* Privacy, plainly */}
        <section className="bg-leaf-dark text-white">
          <div className="max-w-6xl mx-auto px-4 py-16 sm:py-24 grid lg:grid-cols-[1fr_1.6fr] gap-10">
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight">Where your records go</h2>
            <dl className="divide-y divide-white/25 text-lg">
              <div className="pb-5">
                <dt className="font-bold">Your account</dt>
                <dd className="mt-1 text-white/85">Records are tied to your sign-in, and other users cannot open them. You can download or delete them whenever you like.</dd>
              </div>
              <div className="py-5">
                <dt className="font-bold">Google’s AI, only when you ask</dt>
                <dd className="mt-1 text-white/85">A photo is sent when you press “Read the photo”, and matching records when you ask a question. On free keys, Google may keep and review what it receives.</dd>
              </div>
              <div className="pt-5">
                <dt className="font-bold">Not a doctor</dt>
                <dd className="mt-1 text-white/85">MedicoDocs keeps and finds what your doctors wrote. It does not diagnose or change a dose.</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="max-w-3xl mx-auto px-4 py-16 sm:py-24">
          <h2 className="text-3xl sm:text-4xl font-bold">Questions</h2>
          <div className="mt-6 border-y border-line divide-y divide-line">
            {QUESTIONS.map(({ q, a }) => (
              <details key={q} className="group py-4">
                <summary className="cursor-pointer list-none flex justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden className="text-2xl leading-none text-rx group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2 pr-8 text-lg text-muted">{a}</p>
              </details>
            ))}
          </div>
          <Link href="/register" className="btn-primary mt-10 px-6 min-h-12 text-[17px]">Create a free account</Link>
        </section>
      </main>

      <Footer />
    </div>
  )
}
