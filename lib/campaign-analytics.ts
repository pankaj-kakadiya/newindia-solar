// Surya Ghar campaign analytics. Pure functions over rows already loaded in the admin (unit-tested).
import {INSTALL_STEPS, PROCESS_STAGE_ORDER, processProgress, stepDone} from './installation-process'
import {docSummary} from './campaign-documents'

export type Range = {from: number; to: number} // ms, [from, to)
type Lead = {id: string; stage: string; created_at: string; district?: string | null; taluka?: string | null; camp_id?: string | null; assigned_to?: string | null; created_by?: string | null; partner_user_id?: string | null; partner_assigned_at?: string | null; category?: string | null; system_kw?: number | string | null; lead_source?: string | null; next_follow_up_at?: string | null; process?: Record<string, {done_at?: string | null}> | null}
type WebReg = {id: string; created_at: string; status: string; source?: string | null; utm?: Record<string, string> | null; district: string; reg_type: string; system_kw?: number | string | null; lead_id?: string | null; assigned_to?: string | null}
type Doc = {lead_id: string; doc_type: string; status: string | null; uploaded_by?: string | null; created_at?: string}
type Activity = {lead_id: string; activity_type: string; created_by: string | null; created_at: string}

const DAY = 864e5
const IST = 5.5 * 3600e3
/** yyyy-mm-dd of a timestamp in India time. */
export const istDay = (t: number) => new Date(t + IST).toISOString().slice(0, 10)
export const inRange = (v: string | null | undefined, r: Range) => { if (!v) return false; const t = Date.parse(v); return t >= r.from && t < r.to }

/** Range presets in India time: last N days including today, or everything. */
export function rangeFor(preset: '7d' | '30d' | '90d' | 'all' | 'custom', now = Date.now(), from?: string, to?: string): Range {
  const todayStart = Date.parse(`${istDay(now)}T00:00:00+05:30`)
  if (preset === 'all') return {from: 0, to: todayStart + DAY}
  if (preset === 'custom') return {from: from ? Date.parse(`${from}T00:00:00+05:30`) : 0, to: to ? Date.parse(`${to}T00:00:00+05:30`) + DAY : todayStart + DAY}
  const n = preset === '7d' ? 7 : preset === '30d' ? 30 : 90
  return {from: todayStart - (n - 1) * DAY, to: todayStart + DAY}
}

/** One row per day: website registrations and households added (camp / import / website conversion). */
export function dailySeries(web: WebReg[], leads: Lead[], r: Range, maxDays = 120) {
  const start = Math.max(r.from, r.to - maxDays * DAY)
  const days: {day: string; web: number; households: number}[] = []
  for (let t = start; t < r.to; t += DAY) days.push({day: istDay(t), web: 0, households: 0})
  const idx = new Map(days.map((d, i) => [d.day, i]))
  for (const w of web) { const i = idx.get(istDay(Date.parse(w.created_at))); if (i != null) days[i].web++ }
  for (const l of leads) { const i = idx.get(istDay(Date.parse(l.created_at))); if (i != null) days[i].households++ }
  return days
}

/** Website registrations by a key (source / ad campaign / district): count, converted to household, rate. */
export function breakdown(web: WebReg[], key: (w: WebReg) => string) {
  const m = new Map<string, {key: string; regs: number; converted: number; contacted: number; spam: number}>()
  for (const w of web) {
    const k = key(w) || '—'
    const row = m.get(k) || {key: k, regs: 0, converted: 0, contacted: 0, spam: 0}
    row.regs++
    if (w.lead_id || w.status === 'converted') row.converted++
    if (w.status !== 'new') row.contacted++
    if (w.status === 'spam' || w.status === 'duplicate') row.spam++
    m.set(k, row)
  }
  return [...m.values()].map(r => ({...r, rate: r.regs ? r.converted / r.regs : 0})).sort((a, b) => b.regs - a.regs)
}

const reached = (stage: string, target: string) => stage !== 'lost' && (PROCESS_STAGE_ORDER as readonly string[]).indexOf(stage) >= (PROCESS_STAGE_ORDER as readonly string[]).indexOf(target)

/** Household funnel: added → documents complete → registered → … → subsidy received. */
export function funnel(leads: Lead[], docs: Map<string, Doc[]>) {
  const rows = [
    {key: 'added', label: 'Households added', n: leads.length},
    {key: 'docs', label: 'Documents complete', n: leads.filter(l => docSummary(l, docs.get(l.id) || []).complete).length},
    {key: 'registered', label: 'Portal registered', n: leads.filter(l => reached(l.stage, 'registered')).length},
    {key: 'feasibility_approved', label: 'PGVCL feasibility approved', n: leads.filter(l => reached(l.stage, 'feasibility_approved')).length},
    {key: 'survey_done', label: 'Site survey done', n: leads.filter(l => reached(l.stage, 'survey_done')).length},
    {key: 'installed', label: 'Installed', n: leads.filter(l => reached(l.stage, 'installed')).length},
    {key: 'commissioned', label: 'Commissioned / net meter', n: leads.filter(l => reached(l.stage, 'commissioned')).length},
    {key: 'subsidy_received', label: 'Subsidy received', n: leads.filter(l => reached(l.stage, 'subsidy_received')).length},
  ]
  return rows.map((r, i) => ({...r, ofPrev: i === 0 ? 1 : rows[i - 1].n ? r.n / rows[i - 1].n : 0, ofTotal: rows[0].n ? r.n / rows[0].n : 0}))
}

const dayMs = (d: string | null | undefined) => d ? Date.parse(d.length <= 10 ? `${d}T12:00:00+05:30` : d) : NaN

/**
 * Per installation step: households waiting at it now, how long finished households took for it
 * (from the previous step's date, or the day the household was added, to this step's date), and how many
 * have waited longer than `stuckDays`.
 */
export function stepStats(leads: Lead[], now = Date.now(), stuckDays = 14) {
  return INSTALL_STEPS.map((s, i) => {
    const durations: number[] = []
    const waiting: Lead[] = []
    for (const l of leads) {
      if (l.stage === 'lost') continue
      const prevDone = i === 0 ? dayMs(l.created_at) : dayMs(l.process?.[INSTALL_STEPS[i - 1].key]?.done_at)
      const thisDone = dayMs(l.process?.[s.key]?.done_at)
      if (Number.isFinite(prevDone) && Number.isFinite(thisDone) && thisDone >= prevDone) durations.push((thisDone - prevDone) / DAY)
      if (processProgress(l as never).current === s.n) waiting.push(l)
    }
    const since = (l: Lead) => { const p = i === 0 ? dayMs(l.created_at) : dayMs(l.process?.[INSTALL_STEPS[i - 1].key]?.done_at); return Number.isFinite(p) ? (now - p) / DAY : null }
    const stuck = waiting.filter(l => { const d = since(l); return d != null && d > stuckDays })
    durations.sort((a, b) => a - b)
    return {
      n: s.n, key: s.key, title: s.title, owner: s.owner,
      waiting: waiting.length, stuck: stuck.length, stuckIds: stuck.map(l => l.id),
      done: leads.filter(l => l.stage !== 'lost' && stepDone(l as never, s)).length,
      avgDays: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null,
      medianDays: durations.length ? durations[Math.floor(durations.length / 2)] : null,
      measured: durations.length,
    }
  })
}

/** Grouped household table (district / taluka / camp / category / size). */
export function groupLeads(leads: Lead[], docs: Map<string, Doc[]>, key: (l: Lead) => string) {
  const m = new Map<string, Lead[]>()
  for (const l of leads) { const k = key(l) || '—'; const list = m.get(k); if (list) list.push(l); else m.set(k, [l]) }
  return [...m.entries()].map(([k, L]) => ({
    key: k, households: L.length,
    docsComplete: L.filter(l => docSummary(l, docs.get(l.id) || []).complete).length,
    registered: L.filter(l => reached(l.stage, 'registered')).length,
    installed: L.filter(l => reached(l.stage, 'installed')).length,
    commissioned: L.filter(l => reached(l.stage, 'commissioned')).length,
    lost: L.filter(l => l.stage === 'lost').length,
  })).sort((a, b) => b.households - a.households)
}

/** Work per staff member in the range plus their current book. */
export function staffStats(staffIds: string[], leads: Lead[], activities: Activity[], docRows: Doc[], r: Range, now = Date.now()) {
  return staffIds.map(id => {
    const mine = leads.filter(l => l.assigned_to === id)
    const acts = activities.filter(a => a.created_by === id && inRange(a.created_at, r))
    const count = (t: string) => acts.filter(a => a.activity_type === t).length
    return {
      id,
      assigned: mine.length,
      added: leads.filter(l => l.created_by === id && inRange(l.created_at, r)).length,
      calls: count('call'), whatsapp: count('whatsapp'), notes: count('note'), visits: count('visit'),
      processUpdates: count('process'),
      docsUploaded: docRows.filter(d => d.uploaded_by === id && inRange(d.created_at, r)).length,
      registered: mine.filter(l => reached(l.stage, 'registered')).length,
      installed: mine.filter(l => reached(l.stage, 'installed')).length,
      overdue: mine.filter(l => !['subsidy_received', 'lost'].includes(l.stage) && l.next_follow_up_at && Date.parse(l.next_follow_up_at) < Date.parse(`${istDay(now)}T00:00:00+05:30`)).length,
      actions: acts.length,
    }
  }).filter(s => s.assigned || s.added || s.actions || s.docsUploaded).sort((a, b) => b.actions + b.added - (a.actions + a.added))
}

/** Registration partner: handed over, registered, average days from hand-over to portal registration. */
export function partnerStats(partnerIds: string[], leads: Lead[], docs: Map<string, Doc[]>) {
  return partnerIds.map(id => {
    const L = leads.filter(l => l.partner_user_id === id)
    const days: number[] = []
    for (const l of L) {
      const a = dayMs(l.partner_assigned_at), b = dayMs(l.process?.registration?.done_at)
      if (Number.isFinite(a) && Number.isFinite(b) && b >= a - DAY) days.push(Math.max(0, (b - a) / DAY))
    }
    return {
      id, handed: L.length,
      readyToRegister: L.filter(l => l.stage === 'lead' && docSummary(l, docs.get(l.id) || []).complete).length,
      waitingDocs: L.filter(l => !docSummary(l, docs.get(l.id) || []).complete).length,
      registered: L.filter(l => reached(l.stage, 'registered')).length,
      feasibility: L.filter(l => reached(l.stage, 'feasibility_approved')).length,
      avgDays: days.length ? days.reduce((x, y) => x + y, 0) / days.length : null,
    }
  })
}

export const pct = (x: number) => `${Math.round(x * 100)}%`

/** Days the household has been waiting at its current step (since the previous step was done, or since it was added). */
export function daysAtCurrentStep(l: Lead, now = Date.now()) {
  const cur = processProgress(l as never).current
  if (cur > INSTALL_STEPS.length) return null
  const since = cur === 1 ? dayMs(l.created_at) : dayMs(l.process?.[INSTALL_STEPS[cur - 2].key]?.done_at)
  return Number.isFinite(since) ? Math.max(0, Math.floor((now - since) / DAY)) : null
}
