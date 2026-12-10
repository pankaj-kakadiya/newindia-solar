// Filters for the Surya Ghar household table. Pure functions (unit-tested).
import {processProgress, PROCESS_STAGE_ORDER} from './installation-process'
import {docSummary} from './campaign-documents'

export type LeadRow = {
  id: string; full_name: string; mobile?: string | null; village?: string | null; taluka?: string | null; district: string
  camp_id?: string | null; consumer_number?: string | null; portal_application_no?: string | null; category?: string | null
  system_kw?: number | string | null; stage: string; assigned_to?: string | null; partner_user_id?: string | null
  next_follow_up_at?: string | null; lead_source?: string | null; lead_source_detail?: string | null; created_at: string; notes?: string | null; process?: Record<string, unknown> | null
}

export type LeadFilters = {
  q: string; district: string; taluka: string; camp: string; stage: string; step: string
  owner: string; partner: string; category: string; size: 'all' | 'standard' | 'big' | 'unknown'
  docs: 'all' | 'complete' | 'partial' | 'none'; follow: 'all' | 'overdue' | 'today' | 'upcoming' | 'none'
  source: string; date: 'all' | 'today' | '7d' | '30d' | 'custom'; from: string; to: string
  sort: 'newest' | 'oldest' | 'name' | 'follow' | 'stage'
}

export const DEFAULT_LEAD_FILTERS: LeadFilters = {
  q: '', district: 'all', taluka: 'all', camp: 'all', stage: 'all', step: 'all', owner: 'all', partner: 'all', category: 'all',
  size: 'all', docs: 'all', follow: 'all', source: 'all', date: 'all', from: '', to: '', sort: 'newest',
}

const CLOSED = ['subsidy_received', 'lost']
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

export function leadSize(l: LeadRow): 'standard' | 'big' | 'unknown' {
  const kw = Number(l.system_kw)
  if (!Number.isFinite(kw) || kw <= 0) return 'unknown'
  return kw > 2.18 ? 'big' : 'standard'
}

export function followState(l: LeadRow, now: Date): 'overdue' | 'today' | 'upcoming' | 'none' | 'closed' {
  if (CLOSED.includes(l.stage)) return 'closed'
  if (!l.next_follow_up_at) return 'none'
  const t = Date.parse(l.next_follow_up_at), start = dayStart(now)
  if (t < start) return 'overdue'
  if (t < start + 864e5) return 'today'
  return 'upcoming'
}

/** Current step number 1–9, or 10 when all nine are done. */
export const currentStep = (l: LeadRow) => processProgress(l as never).current

export function filterLeads(rows: LeadRow[], f: LeadFilters, ctx: {me: string | null; docs: Map<string, {doc_type: string; status?: string | null}[]>; now?: Date}): LeadRow[] {
  const now = ctx.now || new Date()
  const text = f.q.trim().toLowerCase(), digits = text.replace(/\D/g, '')
  const out = rows.filter(l => {
    if (f.district !== 'all' && l.district !== f.district) return false
    if (f.taluka !== 'all' && (l.taluka || '') !== f.taluka) return false
    if (f.camp !== 'all' && (f.camp === 'none' ? !!l.camp_id : l.camp_id !== f.camp)) return false
    if (f.stage === 'open' ? CLOSED.includes(l.stage) : f.stage !== 'all' && l.stage !== f.stage) return false
    if (f.step !== 'all') { const s = currentStep(l); if (f.step === 'done' ? s <= 9 : s !== Number(f.step) || l.stage === 'lost') return false }
    if (f.owner === 'me' ? l.assigned_to !== ctx.me : f.owner === 'none' ? !!l.assigned_to : f.owner !== 'all' && l.assigned_to !== f.owner) return false
    if (f.partner === 'none' ? !!l.partner_user_id : f.partner === 'any' ? !l.partner_user_id : f.partner !== 'all' && l.partner_user_id !== f.partner) return false
    if (f.category !== 'all' && (l.category || 'general') !== f.category) return false
    if (f.size !== 'all' && leadSize(l) !== f.size) return false
    if (f.docs !== 'all' && docSummary(l, ctx.docs.get(l.id) || []).state !== f.docs) return false
    if (f.follow !== 'all' && followState(l, now) !== f.follow) return false
    if (f.source !== 'all' && (l.lead_source || '') !== f.source) return false
    if (f.date !== 'all') {
      const t = Date.parse(l.created_at), start = dayStart(now)
      const from = f.date === 'today' ? start : f.date === '7d' ? start - 6 * 864e5 : f.date === '30d' ? start - 29 * 864e5 : f.from ? new Date(`${f.from}T00:00:00`).getTime() : -Infinity
      const to = f.date === 'custom' && f.to ? new Date(`${f.to}T00:00:00`).getTime() + 864e5 : Infinity
      if (!(t >= from && t < to)) return false
    }
    if (text) {
      const hay = [l.full_name, l.village, l.taluka, l.consumer_number, l.portal_application_no, l.notes, l.lead_source_detail, l.district].map(v => String(v || '').toLowerCase())
      if (!hay.some(v => v.includes(text)) && !(digits.length >= 3 && String(l.mobile || '').includes(digits))) return false
    }
    return true
  })
  const stageIdx = (s: string) => s === 'lost' ? 99 : (PROCESS_STAGE_ORDER as readonly string[]).indexOf(s)
  const followT = (l: LeadRow) => l.next_follow_up_at ? Date.parse(l.next_follow_up_at) : Infinity
  const by: Record<LeadFilters['sort'], (a: LeadRow, b: LeadRow) => number> = {
    newest: (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
    oldest: (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
    name: (a, b) => a.full_name.localeCompare(b.full_name),
    follow: (a, b) => followT(a) - followT(b),
    stage: (a, b) => stageIdx(a.stage) - stageIdx(b.stage) || a.full_name.localeCompare(b.full_name),
  }
  return out.sort(by[f.sort])
}

export function activeLeadFilters(f: LeadFilters) {
  return (Object.keys(DEFAULT_LEAD_FILTERS) as (keyof LeadFilters)[]).filter(k => !['q', 'sort', 'from', 'to'].includes(k) && f[k] !== DEFAULT_LEAD_FILTERS[k]).length
}
