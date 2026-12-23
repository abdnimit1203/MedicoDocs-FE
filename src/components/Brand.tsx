import React from 'react'
import Image from 'next/image'

export function Brand() {
  return (
    <span className="flex items-center gap-2.5">
      <Image src="/logo.png" alt="" width={38} height={38} className="rounded-lg" priority />
      <span className="text-xl font-bold leading-none">
        <span className="text-rx">Medico</span>
        <span className="text-leaf">Docs</span>
      </span>
    </span>
  )
}
