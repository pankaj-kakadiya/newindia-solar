// Campaign targets: pace and status against the due date (pure, tested).

export type TargetStatus = 'done' | 'on_track' | 'behind' | 'overdue' | 'no_date'
export const TARGET_STATUS: Record<TargetStatus, string> = {done: 'Achieved', on_track: 'On track', behind: 'Behind', overdue: 'Overdue', no_date: 'No due date'}

/** Campaign start used when a target has no created_at (PM Surya Ghar village campaign began 1 Nov 2026). */
export const CAMPAIGN_START = '2026-11-01'

export function targetPace(t: {target_value: number | string; due_date?: string | null; created_at?: string | null}, actual: number, now = new Date()) {
  const goal = Number(t.target_value) || 0
  const pct = goal ? Math.min(100, Math.round(actual / goal * 100)) : 0
  const left = Math.max(0, goal - actual)
  if (goal && actual >= goal) return {pct, left: 0, daysLeft: null as number | null, perDay: 0, expectedPct: 100, status: 'done' as TargetStatus}
  if (!t.due_date) return {pct, left, daysLeft: null as number | null, perDay: 0, expectedPct: null as number | null, status: 'no_date' as TargetStatus}
  const end = Date.parse(`${String(t.due_date).slice(0, 10)}T23:59:59+05:30`)
  const start = Date.parse(t.created_at ? String(t.created_at) : `${CAMPAIGN_START}T00:00:00+05:30`)
  const daysLeft = Math.ceil((end - now.getTime()) / 864e5)
  if (daysLeft <= 0) return {pct, left, daysLeft, perDay: left, expectedPct: 100, status: 'overdue' as TargetStatus}
  const span = Math.max(1, end - start)
  const expectedPct = Math.max(0, Math.min(100, Math.round((now.getTime() - start) / span * 100)))
  const perDay = Math.ceil(left / daysLeft * 10) / 10
  return {pct, left, daysLeft, perDay, expectedPct, status: (pct + 5 >= expectedPct ? 'on_track' : 'behind') as TargetStatus}
}
