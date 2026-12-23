import React from 'react'

export type BotMood = 'hello' | 'thinking' | 'talking' | 'happy' | 'sad'

const LIGHT = '#A5EBDC'
const LINE = '#195650'

function Face({ mood }: { mood: BotMood }) {
  const arc = { fill: 'none', stroke: LIGHT, strokeWidth: 4, strokeLinecap: 'round' as const }
  if (mood === 'happy') {
    return (
      <>
        <path d="M42 46q6-9 12 0M66 46q6-9 12 0" {...arc} />
        <path d="M52 51q8 9 16 0Z" fill={LIGHT} />
      </>
    )
  }
  if (mood === 'sad') {
    return (
      <>
        <path d="M42 39l10-4M78 39l-10-4" {...arc} strokeWidth={3} />
        <ellipse cx="48" cy="45" rx="4" ry="4.5" fill={LIGHT} />
        <ellipse cx="72" cy="45" rx="4" ry="4.5" fill={LIGHT} />
        <path d="M54 57q6-6 12 0" {...arc} strokeWidth={3} />
        <path className="bot-tear" d="M80 47q-4 6 0 7 4-1 0-7Z" fill="#7CC7F2" />
      </>
    )
  }
  const up = mood === 'thinking'
  return (
    <>
      <g className={up ? 'bot-look' : 'bot-blink'}>
        <circle cx={up ? 52 : 48} cy={up ? 40 : 43} r="5" fill={LIGHT} />
        <circle cx={up ? 76 : 72} cy={up ? 40 : 43} r="5" fill={LIGHT} />
      </g>
      {mood === 'talking' && <ellipse className="bot-talk" cx="60" cy="54" rx="6" ry="4.5" fill={LIGHT} />}
      {mood === 'hello' && <path d="M53 52q7 6 14 0" {...arc} strokeWidth={3} />}
      {up && <path d="M56 55h8" {...arc} strokeWidth={3} />}
    </>
  )
}

/** Medico Bot: a small helper in a pharmacy apron. Its face follows what the chat is doing. */
export function Bot({ mood, headOnly, className = '' }: { mood: BotMood; headOnly?: boolean; className?: string }) {
  const waving = mood === 'hello' || mood === 'happy'
  return (
    <svg aria-hidden viewBox={headOnly ? '10 0 100 74' : '0 0 120 132'} className={`shrink-0 overflow-visible ${className}`}>
      <g className={headOnly ? '' : mood === 'sad' ? 'bot-droop' : 'bot-bob'}>
        {!headOnly && (
          <>
            {/* legs, arms, body */}
            <path d="M48 116v9M72 116v9" stroke={LINE} strokeWidth="7" strokeLinecap="round" />
            <path d="M36 86q-12 6-12 18" fill="none" stroke={LINE} strokeWidth="7" strokeLinecap="round" />
            {waving ? (
              <path className="bot-wave" d="M84 88q14-2 18-18" fill="none" stroke={LINE} strokeWidth="7" strokeLinecap="round" />
            ) : mood === 'thinking' ? (
              <path d="M84 90q16 2 14-10-1-7-14-9" fill="none" stroke={LINE} strokeWidth="7" strokeLinecap="round" />
            ) : (
              <path d="M84 86q12 6 12 18" fill="none" stroke={LINE} strokeWidth="7" strokeLinecap="round" />
            )}
            <rect x="34" y="70" width="52" height="48" rx="17" fill="#fff" stroke={LINE} strokeWidth="3" />
            {/* apron */}
            <path d="M46 71v10M74 71v10" stroke="#6F1520" strokeWidth="4" />
            <path d="M44 81h32v9q9 2 9 8v4q0 15-16 15H51q-16 0-16-15v-4q0-6 9-8Z" fill="#8F1D2C" />
            <path d="M57 86h6v5h5v6h-5v5h-6v-5h-5v-6h5Z" fill="#fff" />
            <path d="M46 107h28" stroke="#fff" strokeOpacity=".45" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
        {/* a capsule for an antenna */}
        <path d="M60 20v-7" stroke={LINE} strokeWidth="4" />
        <g transform="rotate(-18 60 8)">
          <path d="M60 2.5h7a5.5 5.5 0 0 1 0 11h-7Z" fill="#8F1D2C" />
          <path d="M60 2.5h-7a5.5 5.5 0 0 0 0 11h7Z" fill="#F7E8D0" />
        </g>
        {/* head */}
        <rect x="13" y="36" width="12" height="18" rx="5" fill="#23736A" />
        <rect x="95" y="36" width="12" height="18" rx="5" fill="#23736A" />
        <rect x="21" y="19" width="78" height="53" rx="24" fill="#fff" stroke={LINE} strokeWidth="3" />
        <rect x="30" y="27" width="60" height="37" rx="17" fill="#14332F" />
        <Face mood={mood} />
        {mood === 'thinking' && !headOnly && (
          <g fill="#23736A">
            {[0, 1, 2].map((n) => <circle key={n} className="bot-dot" style={{ animationDelay: `${n * 0.2}s` }} cx={103 + n * 8} cy={20 - n * 6} r={2.5 + n * 0.8} />)}
          </g>
        )}
      </g>
    </svg>
  )
}
