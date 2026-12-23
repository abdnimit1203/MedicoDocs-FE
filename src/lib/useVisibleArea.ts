import { useEffect, useState } from 'react'

/**
 * The part of the screen that is really visible. On a phone the keyboard covers the bottom of the page
 * without resizing it, so a full-height screen has to follow this instead.
 */
export function useVisibleArea(active: boolean) {
  const [area, setArea] = useState<{ top: number; height: number; keyboard: boolean } | null>(null)

  useEffect(() => {
    const view = window.visualViewport
    if (!active || !view) return
    let tallest = 0
    let width = 0
    const read = () => {
      if (view.scale > 1.01) return // Zoomed in to read: leave the layout alone.
      if (view.width !== width) tallest = 0
      width = view.width
      tallest = Math.max(tallest, view.height)
      const typing = document.activeElement?.tagName === 'TEXTAREA'
      setArea({ top: view.offsetTop, height: view.height, keyboard: typing && tallest - view.height > 150 })
    }
    read()
    view.addEventListener('resize', read)
    view.addEventListener('scroll', read)
    return () => {
      view.removeEventListener('resize', read)
      view.removeEventListener('scroll', read)
      setArea(null)
    }
  }, [active])

  return area
}
