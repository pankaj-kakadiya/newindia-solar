// Filtering and sorting for Admin → Surya Ghar Campaign → Website registrations.
// Pure functions so they can be unit-tested without the browser.

export type WebRegistration = {
  id: string
  reg_type: 'village' | 'home' | string
  full_name: string
  mobile: string
  village: string
  village_gu?: string | null
  village_code?: string | null
  village_custom?: boolean | null
  taluka?: string | null
  district: string
  role?: string | null
  homes_estimate?: string | null
  bill_band?: string | null
  monthly_bill?: number | null
  system_kw?: number | string | null
  category?: string | null
  source?: string | null
  utm?: Record<string, string> | null
  page?: string | null
  status: string
  lead_id?: string | null
  assigned_to?: string | null
  notes?: string | null
  contacted_at?: string | null
  created_at: string
  updated_at?: string | null
}

export type RegFilters = {
  q: string
  type: 'all' | 'village' | 'home'
  status: string // 'open' | 'all' | a status key
  district: string
  taluka: string
  source: string
  campaign: string // 'all' | '__none' | utm_campaign
  category: string // 'all' | general | sc | st
  size: 'all' | 'standard' | 'big' | 'unknown'
  lead: 'all' | 'converted' | 'not_converted'
  village: 'all' | 'listed' | 'typed'
  assigned: string // 'all' | 'me' | 'none' | user id
  date: 'all' | 'today' | '7d' | '30d' | 'custom'
  from: string // yyyy-mm-dd, used when date = custom
  to: string
  sort: 'newest' | 'oldest' | 'name' | 'village'
}

export const DEFAULT_REG_FILTERS: RegFilters = {
  q: '', type: 'all', status: 'open', district: 'all', taluka: 'all', source: 'all', campaign: 'all',
  category: 'all', size: 'all', lead: 'all', village: 'all', assigned: 'all', date: 'all', from: '', to: '', sort: 'newest',
}

export const OPEN_STATUSES = ['new', 'contacted', 'camp_planned']
const BIG_BILL_BANDS = ['₹1,500–3,000', '₹3,000+']

/** 'big' = likely a 3 kW+ customer (calculator size above 2.18 kW or a bill of ₹1,500+). */
export function systemSize(r: WebRegistration): 'standard' | 'big' | 'unknown' {
  const kw = Number(r.system_kw)
  if (Number.isFinite(kw) && kw > 2.18) return 'big'
  if (r.bill_band && BIG_BILL_BANDS.includes(r.bill_band)) return 'big'
  if (Number(r.monthly_bill) >= 1500) return 'big'
  if ((Number.isFinite(kw) && kw > 0) || r.bill_band || r.monthly_bill) return 'standard'
  return 'unknown'
}

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

function inDateRange(createdAt: string, f: RegFilters, now: Date) {
  if (f.date === 'all') return true
  const t = Date.parse(createdAt)
  if (!Number.isFinite(t)) return false
  if (f.date === 'today') return t >= dayStart(now)
  if (f.date === '7d') return t >= dayStart(now) - 6 * 864e5
  if (f.date === '30d') return t >= dayStart(now) - 29 * 864e5
  const from = f.from ? new Date(`${f.from}T00:00:00`).getTime() : -Infinity
  const to = f.to ? new Date(`${f.to}T00:00:00`).getTime() + 864e5 : Infinity
  return t >= from && t < to
}

export function filterRegistrations(rows: WebRegistration[], f: RegFilters, now = new Date(), me: string | null = null): WebRegistration[] {
  const text = f.q.trim().toLowerCase()
  const digits = text.replace(/\D/g, '')
  const out = rows.filter(r => {
    if (f.type !== 'all' && r.reg_type !== f.type) return false
    if (f.status === 'open' ? !OPEN_STATUSES.includes(r.status) : f.status !== 'all' && r.status !== f.status) return false
    if (f.district !== 'all' && r.district !== f.district) return false
    if (f.taluka !== 'all' && (r.taluka || '') !== f.taluka) return false
    if (f.source !== 'all' && (r.source || 'website') !== f.source) return false
    const campaign = r.utm?.utm_campaign || ''
    if (f.campaign === '__none' ? campaign !== '' : f.campaign !== 'all' && campaign !== f.campaign) return false
    if (f.category !== 'all' && (r.category || 'general') !== f.category) return false
    if (f.size !== 'all' && systemSize(r) !== f.size) return false
    if (f.lead === 'converted' && !r.lead_id) return false
    if (f.lead === 'not_converted' && r.lead_id) return false
    if (f.village === 'typed' && !r.village_custom) return false
    if (f.village === 'listed' && r.village_custom) return false
    if (f.assigned === 'me' ? r.assigned_to !== me : f.assigned === 'none' ? !!r.assigned_to : f.assigned !== 'all' && r.assigned_to !== f.assigned) return false
    if (!inDateRange(r.created_at, f, now)) return false
    if (text) {
      const hay = [r.full_name, r.village, r.village_gu, r.taluka, r.district, r.notes, campaign].map(v => String(v || '').toLowerCase())
      if (!hay.some(v => v.includes(text)) && !(digits.length >= 3 && r.mobile.includes(digits))) return false
    }
    return true
  })
  const by = {
    newest: (a: WebRegistration, b: WebRegistration) => Date.parse(b.created_at) - Date.parse(a.created_at),
    oldest: (a: WebRegistration, b: WebRegistration) => Date.parse(a.created_at) - Date.parse(b.created_at),
    name: (a: WebRegistration, b: WebRegistration) => a.full_name.localeCompare(b.full_name),
    village: (a: WebRegistration, b: WebRegistration) => a.village.localeCompare(b.village) || a.full_name.localeCompare(b.full_name),
  }[f.sort]
  return out.sort(by)
}

/** Number of filters that differ from the defaults (the search box and sort order are not counted). */
export function activeFilterCount(f: RegFilters) {
  return (Object.keys(DEFAULT_REG_FILTERS) as (keyof RegFilters)[])
    .filter(k => !['q', 'sort', 'from', 'to'].includes(k) && f[k] !== DEFAULT_REG_FILTERS[k]).length
}

/** Value → count lists for the filter dropdowns, most common first. */
export function countBy(rows: WebRegistration[], pick: (r: WebRegistration) => string | null | undefined) {
  const m = new Map<string, number>()
  for (const r of rows) { const k = pick(r); if (k) m.set(k, (m.get(k) || 0) + 1) }
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
