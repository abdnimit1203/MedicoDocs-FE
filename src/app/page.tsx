'use client'

import React, { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Footer } from '@/components/layout/Footer'
import { AskDemo } from '@/components/landing/AskDemo'
import { HeroSample } from '@/components/landing/HeroSample'
import { SmoothScroll } from '@/components/landing/SmoothScroll'
import { Navbar } from '@/components/Navbar'
import { useAuth } from '@/context/AuthContext'
import { AUTHOR, SITE_URL } from '@/lib/site'

// Tells search engines what this is and who made it.
const ABOUT = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'MedicoDocs',
  alternateName: 'MedicoDocs by AB',
  url: SITE_URL,
  description: 'Keeps a family’s prescriptions and lab reports typed out, searchable and ready for the next doctor.',
  applicationCategory: 'HealthApplication',
  operatingSystem: 'Any',
  inLanguage: 'en',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  author: {
    '@type': 'Person',
    name: AUTHOR.name,
    alternateName: AUTHOR.alternateName,
    url: AUTHOR.url,
    sameAs: Object.values(AUTHOR.profiles),
  },
}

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

export default function Home() {
  const { user, authInitializing } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (user && !authInitializing) router.replace('/dashboard')
  }, [user, authInitializing, router])

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT) }} />
      <SmoothScroll />
      <Navbar />

      <main className="flex-1">
        {/* The paper, and what it becomes */}
        <section data-pill-area className="max-w-6xl mx-auto px-4 pt-10 sm:pt-16 pb-16 sm:pb-24 grid lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-14 items-center">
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

          <HeroSample />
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
            <AskDemo />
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
