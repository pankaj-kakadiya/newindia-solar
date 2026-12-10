// Village camps: checklist, filters, sorting and counts for the camps page (pure, tested).

export const CAMP_STATUS: Record<string, string> = {planned: 'Planned', announced: 'Announced', completed: 'Completed', cancelled: 'Cancelled'}

export const PRE_EVENT: [string, string][] = [['sarpanch', 'Sarpanch / talati meeting done'], ['vendor', 'Partner vendor price locked in writing'], ['bank', 'Bank loan officer confirmed'], ['whatsapp', 'WhatsApp invite posted in village groups'], ['posters', 'Posters at dairy, ration shop, temple'], ['rickshaw', 'Loudspeaker rickshaw round (day before)']]
export const KIT: [string, string][] = [['demo', 'Demo kit: panel, inverter, ACDB + DCDB'], ['pamphlets', '300 pamphlets + banner'], ['gr', '5 printed copies of the GR'], ['devices', '2 phones/laptops with data + power bank'], ['sound', 'Mic, speaker, seating, water']]
export const CHECKLIST = [...PRE_EVENT, ...KIT]

export type CampRow = {
  id: string; camp_code: string; camp_date?: string | null; village: string; taluka?: string | null; district: string; venue?: string | null
  status: string; planner_id?: string | null; sarpanch_name?: string | null; sarpanch_phone?: string | null; partner_vendor?: string | null
  bank_partner?: string | null; attendance?: number | null; checklist?: Record<string, boolean> | null; notes?: string | null; created_at?: string
}
export type CampLeadStats = {leads: number; registered: number; commissioned: number}

export type CampFilters = {
  q: string; status: string; district: string; taluka: string; planner: string
  when: 'all' | 'today' | 'week' | 'upcoming' | 'past' | 'nodate' | 'custom'; from: string; to: string
  prep: 'all' | 'complete' | 'incomplete'; leads: 'all' | 'with' | 'none'
  sort: 'smart' | 'date_asc' | 'date_desc' | 'leads' | 'code' | 'village'
}
export const DEFAULT_CAMP_FILTERS: CampFilters = {q: '', status: 'all', district: 'all', taluka: 'all', planner: 'all', when: 'all', from: '', to: '', prep: 'all', leads: 'all', sort: 'smart'}

/** Today in India as YYYY-MM-DD. */
export const istToday = (now = new Date()) => new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10)
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10)
const dateOf = (c: CampRow) => (c.camp_date ? String(c.camp_date).slice(0, 10) : '')

export function campPrep(c: CampRow) {
  const done = CHECKLIST.filter(([k]) => c.checklist?.[k]).length
  return {done, total: CHECKLIST.length, complete: done === CHECKLIST.length}
}

/** Days from today to the camp (0 = today, negative = past), or null without a date. */
export function daysTo(c: CampRow, now = new Date()) {
  const d = dateOf(c)
  if (!d) return null
  return Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${istToday(now)}T00:00:00Z`)) / 86400_000)
}
export function relDay(c: CampRow, now = new Date()) {
  const n = daysTo(c, now)
  if (n === null) return 'No date'
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  return n > 0 ? `In ${n} days` : `${-n} days ago`
}
/** Upcoming = planned or announced, today or later (or not dated yet). */
export const isUpcoming = (c: CampRow, now = new Date()) => (c.status === 'planned' || c.status === 'announced') && (daysTo(c, now) ?? 0) >= 0

export function filterCamps(rows: CampRow[], f: CampFilters, ctx: {me: string | null; stats: (id: string) => CampLeadStats; now?: Date}) {
  const now = ctx.now || new Date(), today = istToday(now), week = addDays(today, 6)
  const text = f.q.trim().toLowerCase(), digits = text.replace(/\D/g, '')
  const out = rows.filter(c => {
    if (f.status === 'active' ? !(c.status === 'planned' || c.status === 'announced') : f.status !== 'all' && c.status !== f.status) return false
    if (f.district !== 'all' && c.district !== f.district) return false
    if (f.taluka !== 'all' && (c.taluka || '') !== f.taluka) return false
    if (f.planner === 'me' ? c.planner_id !== ctx.me : f.planner === 'none' ? !!c.planner_id : f.planner !== 'all' && c.planner_id !== f.planner) return false
    const d = dateOf(c)
    if (f.when === 'today' && d !== today) return false
    if (f.when === 'week' && !(d >= today && d <= week)) return false
    if (f.when === 'upcoming' && !isUpcoming(c, now)) return false
    if (f.when === 'past' && !(d && d < today)) return false
    if (f.when === 'nodate' && d) return false
    if (f.when === 'custom' && ((f.from && (!d || d < f.from)) || (f.to && (!d || d > f.to)))) return false
    if (f.prep !== 'all' && campPrep(c).complete !== (f.prep === 'complete')) return false
    if (f.leads !== 'all' && (ctx.stats(c.id).leads > 0) !== (f.leads === 'with')) return false
    if (text) {
      const hay = [c.camp_code, c.village, c.taluka, c.district, c.venue, c.sarpanch_name, c.partner_vendor, c.bank_partner, c.notes].map(v => String(v || '').toLowerCase())
      if (!hay.some(v => v.includes(text)) && !(digits.length >= 3 && String(c.sarpanch_phone || '').includes(digits))) return false
    }
    return true
  })
  const byDate = (a: CampRow, b: CampRow) => (dateOf(a) || '9999').localeCompare(dateOf(b) || '9999')
  const sorters: Record<CampFilters['sort'], (a: CampRow, b: CampRow) => number> = {
    // Today first, then upcoming soonest first, then undated, then past most recent first, cancelled last.
    smart: (a, b) => rank(a) - rank(b) || (rank(a) === 3 ? byDate(b, a) : byDate(a, b)) || a.camp_code.localeCompare(b.camp_code),
    date_asc: byDate,
    date_desc: (a, b) => byDate(b, a),
    leads: (a, b) => ctx.stats(b.id).leads - ctx.stats(a.id).leads,
    code: (a, b) => a.camp_code.localeCompare(b.camp_code, undefined, {numeric: true}),
    village: (a, b) => a.village.localeCompare(b.village),
  }
  function rank(c: CampRow) {
    if (c.status === 'cancelled') return 4
    const n = daysTo(c, now)
    if (n === 0) return 0
    if (n === null) return 2
    return n > 0 ? 1 : 3
  }
  return out.sort(sorters[f.sort] || sorters.smart)
}

export function activeCampFilters(f: CampFilters) {
  return (['status', 'district', 'taluka', 'planner', 'when', 'prep', 'leads'] as const).filter(k => f[k] !== DEFAULT_CAMP_FILTERS[k]).length
}

export function campCounts(rows: CampRow[], stats: (id: string) => CampLeadStats, now = new Date()) {
  const today = istToday(now), week = addDays(today, 6)
  const live = rows.filter(c => c.status !== 'cancelled')
  return {
    today: live.filter(c => dateOf(c) === today).length,
    week: live.filter(c => dateOf(c) >= today && dateOf(c) <= week).length,
    upcoming: rows.filter(c => isUpcoming(c, now)).length,
    prepMissing: rows.filter(c => isUpcoming(c, now) && !campPrep(c).complete).length,
    noPlanner: live.filter(c => !c.planner_id && c.status !== 'completed').length,
    completed: rows.filter(c => c.status === 'completed').length,
    leads: rows.reduce((n, c) => n + stats(c.id).leads, 0),
    registered: rows.reduce((n, c) => n + stats(c.id).registered, 0),
  }
}

/** Next free camp IDs (C01, C02 … or continuing the highest Cnn already used). */
export function nextCampCodes(existing: {camp_code: string}[], count: number) {
  const used = new Set(existing.map(c => c.camp_code.trim().toUpperCase()))
  let n = existing.reduce((m, c) => Math.max(m, Number(/^C(\d+)$/i.exec(c.camp_code.trim())?.[1] || 0)), 0)
  const out: string[] = []
  while (out.length < count) {n++; const code = `C${String(n).padStart(2, '0')}`; if (!used.has(code)) out.push(code)}
  return out
}
