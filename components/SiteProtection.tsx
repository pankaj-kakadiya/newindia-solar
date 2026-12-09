'use client'

import {useEffect} from 'react'
import {usePathname} from 'next/navigation'

const editable = (t: EventTarget | null) => t instanceof Element && !!t.closest('input, textarea, select, [contenteditable="true"], [data-allow-copy]')

/**
 * Public pages only: no text selection, copy, cut, right-click menu, image dragging or pinch / double-tap zoom.
 * Form fields still work normally (typing, pasting a phone number). The admin panel is not affected.
 * This discourages casual copying; it cannot stop screenshots or someone reading the page source.
 */
export default function SiteProtection() {
  const path = usePathname() || '/'
  const on = !path.startsWith('/admin')

  useEffect(() => {
    const root = document.documentElement
    if (!on) {root.removeAttribute('data-protect'); return}
    root.setAttribute('data-protect', '')
    const block = (e: Event) => {if (!editable(e.target)) e.preventDefault()}
    const keys = (e: KeyboardEvent) => {
      if (editable(e.target)) return
      const k = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a', 's', 'u', 'p'].includes(k)) e.preventDefault()
    }
    const pinch = (e: Event) => e.preventDefault() // iOS Safari ignores user-scalable=no
    const twoFinger = (e: TouchEvent) => {if (e.touches.length > 1) e.preventDefault()}
    const ctrlWheel = (e: WheelEvent) => {if (e.ctrlKey) e.preventDefault()}
    document.addEventListener('copy', block)
    document.addEventListener('cut', block)
    document.addEventListener('contextmenu', block)
    document.addEventListener('dragstart', block)
    document.addEventListener('selectstart', block)
    document.addEventListener('keydown', keys)
    document.addEventListener('gesturestart', pinch as EventListener, {passive: false} as AddEventListenerOptions)
    document.addEventListener('touchmove', twoFinger, {passive: false})
    window.addEventListener('wheel', ctrlWheel, {passive: false})
    return () => {
      root.removeAttribute('data-protect')
      document.removeEventListener('copy', block)
      document.removeEventListener('cut', block)
      document.removeEventListener('contextmenu', block)
      document.removeEventListener('dragstart', block)
      document.removeEventListener('selectstart', block)
      document.removeEventListener('keydown', keys)
      document.removeEventListener('gesturestart', pinch as EventListener)
      document.removeEventListener('touchmove', twoFinger)
      window.removeEventListener('wheel', ctrlWheel)
    }
  }, [on])

  return null
}
