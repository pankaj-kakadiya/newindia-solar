'use client'

// Keeps the ad source (utm_* / fbclid / gclid) for the visit, so a registration made after browsing
// the calculator is still attributed to the Facebook / Instagram / Google ad that brought the visitor.

const KEY = 'nis_abhiyan_utm'
const PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'v']

export function captureUtm() {
  if (typeof window === 'undefined') return
  try {
    const url = new URLSearchParams(window.location.search)
    const found: Record<string, string> = {}
    for (const key of PARAMS) {
      const value = url.get(key)
      if (value) found[key] = value.slice(0, 120)
    }
    if (Object.keys(found).length) sessionStorage.setItem(KEY, JSON.stringify(found))
  } catch {/* storage can be unavailable in in-app browsers */}
}

export function readUtm(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}
  } catch {
    return {}
  }
}

export function sourceFromUtm(utm: Record<string, string>) {
  const s = (utm.utm_source || '').toLowerCase()
  if (utm.fbclid || /facebook|instagram|meta|fb|ig/.test(s)) return 'meta_ads'
  if (utm.gclid || /google|youtube/.test(s)) return 'google_ads'
  if (/whatsapp|wa/.test(s)) return 'whatsapp'
  return s ? s.slice(0, 40) : 'website'
}
