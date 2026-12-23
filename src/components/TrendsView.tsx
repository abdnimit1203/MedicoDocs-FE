'use client'

import React, { useMemo, useState } from 'react'
import { IMedicalRecord } from '@/lib/api'
import { formatDate } from '@/lib/dates'
import { isOutOfRange, isTestReport, listPeople, personKey, recordDate } from '@/lib/records'

const LINE = '#008A7C'
const FLAGGED = '#B8283D'

interface Reading {
  value: number
  date: string
  range: string
  flagged: boolean
  record: IMedicalRecord
}

interface Series {
  key: string
  name: string
  unit: string
  readings: Reading[]
}

/** Plain numbers only: "<5" or "Positive" can't be placed on a line honestly. */
function toNumber(value: string): number | null {
  const text = value.trim().replace(/,(?=\d{3}\b)/g, '')
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : null
}

function parseRange(range: string): [number, number] | null {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/i.exec(range.replace(/,(?=\d{3}\b)/g, ''))
  return match && Number(match[1]) < Number(match[2]) ? [Number(match[1]), Number(match[2])] : null
}

function buildSeries(records: IMedicalRecord[], person: string): Series[] {
  const series = new Map<string, Series>()
  for (const record of records) {
    if (!isTestReport(record) || personKey(record.patientName) !== person) continue
    for (const test of record.testResults ?? []) {
      const value = toNumber(test.value ?? '')
      if (value === null || !test.parameter) continue
      const unit = (test.unit ?? '').trim()
      const key = `${test.parameter.trim().toLowerCase()}|${unit.toLowerCase()}`
      const entry = series.get(key) ?? { key, name: test.parameter.trim(), unit, readings: [] }
      entry.readings.push({
        value,
        date: recordDate(record),
        range: (test.referenceRange ?? '').trim(),
        flagged: isOutOfRange(test),
        record,
      })
      series.set(key, entry)
    }
  }
  return [...series.values()]
    .filter((s) => s.readings.length > 1)
    .map((s) => ({ ...s, readings: s.readings.sort((a, b) => a.date.localeCompare(b.date)) }))
    .sort((a, b) => b.readings.length - a.readings.length || a.name.localeCompare(b.name))
}

function niceTicks(min: number, max: number): number[] {
  const rough = (max - min) / 3 || Math.abs(max) / 3 || 1
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough)!
  const ticks: number[] = []
  for (let t = Math.floor(min / step) * step; ticks.length === 0 || ticks[ticks.length - 1] < max; t += step) {
    ticks.push(Number(t.toFixed(6)))
  }
  return ticks
}

const WIDTH = 640
const HEIGHT = 240
const PAD = { top: 18, right: 58, bottom: 30, left: 52 }

function TrendChart({ series }: { series: Series }) {
  const [active, setActive] = useState<number | null>(null)
  const { readings, unit, name } = series
  const last = readings[readings.length - 1]
  const range = parseRange(last.range)

  const values = readings.map((r) => r.value).concat(range ?? [])
  const ticks = niceTicks(Math.min(...values), Math.max(...values))
  const [low, high] = [ticks[0], ticks[ticks.length - 1]]
  const times = readings.map((r) => new Date(r.date).getTime())
  const span = times[times.length - 1] - times[0]

  const x = (i: number) =>
    PAD.left + (span ? (times[i] - times[0]) / span : i / (readings.length - 1)) * (WIDTH - PAD.left - PAD.right)
  const y = (v: number) => HEIGHT - PAD.bottom - ((v - low) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom)

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * WIDTH
    setActive(readings.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0))
  }

  const shown = active === null ? null : readings[active]

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${name}: ${readings.length} results from ${formatDate(readings[0].date)} to ${formatDate(last.date)}. The table below lists each one.`}
        className="w-full h-auto touch-pan-y"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
      >
        {range && (
          <rect x={PAD.left} width={WIDTH - PAD.left - PAD.right} y={y(range[1])} height={y(range[0]) - y(range[1])} fill={LINE} opacity={0.09} />
        )}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(t)} y2={y(t)} stroke="#D5DBD8" />
            <text x={PAD.left - 10} y={y(t) + 5} textAnchor="end" fontSize={15} fill="#56625D" className="tabular-nums">{t.toLocaleString('en')}</text>
          </g>
        ))}
        {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="#56625D" />}
        <polyline
          points={readings.map((r, i) => `${x(i)},${y(r.value)}`).join(' ')}
          fill="none"
          stroke={LINE}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {readings.map((r, i) =>
          r.flagged ? (
            <rect key={i} x={x(i) - 5} y={y(r.value) - 5} width={10} height={10} transform={`rotate(45 ${x(i)} ${y(r.value)})`} fill={FLAGGED} stroke="#fff" strokeWidth={2} paintOrder="stroke" />
          ) : (
            <circle key={i} cx={x(i)} cy={y(r.value)} r={5} fill={LINE} stroke="#fff" strokeWidth={2} paintOrder="stroke" />
          )
        )}
        <text x={x(readings.length - 1) + 12} y={y(last.value) + 6} fontSize={17} fontWeight={700} fill="#1B2421">{last.value}</text>
        <text x={PAD.left} y={HEIGHT - 6} fontSize={15} fill="#56625D">{formatDate(readings[0].date)}</text>
        <text x={WIDTH - PAD.right} y={HEIGHT - 6} fontSize={15} fill="#56625D" textAnchor="end">{formatDate(last.date)}</text>
      </svg>

      {shown && active !== null && (
        <div
          className="absolute top-0 -translate-x-1/2 px-3 py-1.5 rounded-md bg-white border border-line shadow-sheet pointer-events-none whitespace-nowrap text-sm"
          style={{ left: `${Math.min(82, Math.max(18, (x(active) / WIDTH) * 100))}%` }}
        >
          <span className="block text-base font-bold">{shown.value} {unit}</span>
          <span className="block text-muted">{formatDate(shown.date)}{shown.flagged && ', outside range'}</span>
        </div>
      )}
    </div>
  )
}

interface TrendsViewProps {
  records: IMedicalRecord[]
  onOpenRecord: (record: IMedicalRecord) => void
}

export function TrendsView({ records, onOpenRecord }: TrendsViewProps) {
  const people = useMemo(() => listPeople(records.filter(isTestReport)), [records])
  const [chosenPerson, setChosenPerson] = useState('')
  const [chosenTest, setChosenTest] = useState('')

  const person = people.some((p) => p.key === chosenPerson) ? chosenPerson : people[0]?.key ?? ''
  const series = useMemo(() => buildSeries(records, person), [records, person])
  const current = series.find((s) => s.key === chosenTest) ?? series[0]

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Trends</h1>
        <p className="mt-1 text-muted">How the same test has changed from one report to the next.</p>
      </div>

      {people.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="trend-person" className="label">Person</label>
            <select id="trend-person" value={person} onChange={(e) => setChosenPerson(e.target.value)} className="field">
              {people.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
            </select>
          </div>
          {current && (
            <div>
              <label htmlFor="trend-test" className="label">Test</label>
              <select id="trend-test" value={current.key} onChange={(e) => setChosenTest(e.target.value)} className="field">
                {series.map((s) => <option key={s.key} value={s.key}>{s.name}{s.unit && ` (${s.unit})`}</option>)}
              </select>
            </div>
          )}
        </div>
      )}

      {current ? (
        <section className="sheet p-4 sm:p-6">
          <h2 className="text-lg font-bold">
            {current.name} {current.unit && <span className="font-normal text-muted">{current.unit}</span>}
          </h2>
          <ul className="mt-1 mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-muted">
            {parseRange(current.readings[current.readings.length - 1].range) && (
              <li className="flex items-center gap-2">
                <span aria-hidden className="w-5 h-3" style={{ background: LINE, opacity: 0.2 }} />
                Range on the latest report
              </li>
            )}
            {current.readings.some((r) => r.flagged) && (
              <li className="flex items-center gap-2">
                <span aria-hidden className="w-2.5 h-2.5 rotate-45" style={{ background: FLAGGED }} />
                Marked outside range
              </li>
            )}
          </ul>
          <TrendChart key={current.key + person} series={current} />
          <table className="mt-4 w-full text-[15px]">
            <thead className="text-left text-muted">
              <tr className="border-b border-line">
                <th className="py-2 font-semibold">Date</th>
                <th className="py-2 font-semibold">Result</th>
                <th className="py-2 font-semibold">Range on report</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {[...current.readings].reverse().map((r, i) => (
                <tr key={i} className="border-b border-line last:border-0">
                  <td className="py-2">
                    <button onClick={() => onOpenRecord(r.record)} className="font-semibold text-leaf hover:underline underline-offset-4">{formatDate(r.date)}</button>
                  </td>
                  <td className="py-2 font-semibold">{r.value}{r.flagged && <span className="font-normal text-rx"> outside range</span>}</td>
                  <td className="py-2 text-muted">{r.range || 'Not given'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <div className="sheet p-6">
          <h2 className="text-lg font-bold">Nothing to compare yet</h2>
          <p className="mt-1 text-muted max-w-prose">
            {people.length > 0
              ? 'A line appears here once the same test, in the same unit, is on two or more of this person’s reports.'
              : 'Add two lab reports with the same test, for example haemoglobin, and the change between them shows here.'}
          </p>
        </div>
      )}
    </div>
  )
}
