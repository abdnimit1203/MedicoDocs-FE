'use client'

import { useEffect, useState } from 'react'
import { ReactLenis } from 'lenis/react'
import 'lenis/dist/lenis.css'

/** Smooth scrolling for the landing page. Not loaded for people who ask for less motion. */
export function SmoothScroll() {
  const [allowed, setAllowed] = useState(false)
  useEffect(() => {
    setAllowed(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [])
  return allowed ? <ReactLenis root options={{ lerp: 0.1, anchors: true }} /> : null
}
