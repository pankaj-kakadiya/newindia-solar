// Manual and camp-day lead entry: where the lead came from, system size (list or typed),
// and saving safely before / after the 20261210230000 database update.

import {canonicalTaluka} from './gujarat-places'

export type LeadSource = {key: string; label: string; gu: string; detail?: string}

/** Where a household lead came from. `detail` is the label of the optional text box shown with it. */
export const LEAD_SOURCES: LeadSource[] = [
  {key: 'village_camp', label: 'Village camp', gu: 'ગામ કેમ્પ'},
  {key: 'phone_call', label: 'Phone call (incoming)', gu: 'ફોન કોલ'},
  {key: 'tele_calling', label: 'Tele-calling (outgoing)', gu: 'ટેલી-કોલિંગ'},
  {key: 'walk_in', label: 'Walk-in at office', gu: 'ઓફિસ પર રૂબરૂ'},
  {key: 'referral', label: 'Referral (customer / friend)', gu: 'ઓળખાણથી', detail: 'Referred by (name, village)'},
  {key: 'sarpanch', label: 'Sarpanch / panchayat', gu: 'સરપંચ / પંચાયત', detail: 'Sarpanch / panchayat name'},
  {key: 'field_visit', label: 'Door-to-door / field visit', gu: 'ઘરે ઘરે મુલાકાત', detail: 'Staff / area'},
  {key: 'agent', label: 'Agent / dealer', gu: 'એજન્ટ / ડીલર', detail: 'Agent / dealer name'},
  {key: 'whatsapp', label: 'WhatsApp', gu: 'વોટ્સએપ', detail: 'Group / number'},
  {key: 'facebook', label: 'Facebook / Instagram', gu: 'ફેસબુક / ઇન્સ્ટાગ્રામ'},
  {key: 'youtube', label: 'YouTube', gu: 'યુટ્યુબ'},
  {key: 'google', label: 'Google', gu: 'ગૂગલ'},
  {key: 'website', label: 'Website', gu: 'વેબસાઇટ'},
  {key: 'pamphlet', label: 'Pamphlet / poster / banner', gu: 'પેમ્ફલેટ / પોસ્ટર', detail: 'Where it was seen'},
  {key: 'newspaper', label: 'Newspaper', gu: 'છાપું', detail: 'Newspaper name'},
  {key: 'existing_customer', label: 'Existing customer', gu: 'જૂના ગ્રાહક'},
  {key: 'excel_import', label: 'Excel import', gu: 'Excel'},
  {key: 'other', label: 'Other', gu: 'અન્ય', detail: 'Write where'},
]

const OLD_KEYS: Record<string, string> = {instagram: 'Instagram', share: 'WhatsApp share', direct: 'Direct / organic'}
export const sourceLabel = (key?: string | null) => (key ? LEAD_SOURCES.find(s => s.key === key)?.label || OLD_KEYS[key] || key : '—')
export const sourceDetailLabel = (key?: string | null) => LEAD_SOURCES.find(s => s.key === key)?.detail || null

/** System sizes offered in the list (kW DC). Anything else up to 10 kW can be typed. */
export const SYSTEM_SIZES = ['1', '1.09', '2', '2.18', '3', '3.27', '4', '4.36', '5', '5.45', '6', '7', '8', '9', '10']
export const MAX_KW = 10
export const MIN_KW = 0.5

/** Typed size → kW rounded to 2 decimals, or null when empty / not a number / outside 0.5–10 kW. */
export function parseKw(input: unknown): number | null {
  const t = String(input ?? '').trim().replace(/\s*kw$/i, '').replace(',', '.')
  if (!t || !/^\d+(\.\d+)?$/.test(t)) return null
  const n = Math.round(Number(t) * 100) / 100
  return n >= MIN_KW && n <= MAX_KW ? n : null
}
export const isListedSize = (v: unknown) => SYSTEM_SIZES.includes(String(v ?? '').trim()) || SYSTEM_SIZES.some(s => Number(s) === Number(v))

/** LGD taluka name → the spelling the campaign already uses in its 3 districts ("Savar Kundla" → "Savarkundla"). */
export const campaignTaluka = (district: string, lgdTaluka: string) => canonicalTaluka(district, lgdTaluka) || lgdTaluka

type Result = {data: any; error: {message: string; code?: string} | null}

/**
 * Save a lead and, if the database update has not been applied yet, retry without the parts it
 * does not know: a district outside Gir Somnath / Amreli / Bhavnagar is saved as "Other" and the
 * real district goes into the notes; the source details go into the notes.
 */
export async function saveLeadCompat(payload: Record<string, any>, exec: (p: Record<string, any>) => PromiseLike<Result>): Promise<Result & {fellBack: boolean}> {
  let p = {...payload}
  let fellBack = false
  for (let i = 0; i < 3; i++) {
    const res = await exec(p)
    const msg = res.error?.message || ''
    if (res.error && /district_check/.test(msg) && p.district !== 'Other') {
      p = {...p, district: 'Other', notes: addNote(p.notes, `District: ${p.district}`)}
      fellBack = true
      continue
    }
    if (res.error && /lead_source_detail/.test(msg) && 'lead_source_detail' in p) {
      const {lead_source_detail, ...rest} = p
      p = {...rest, notes: lead_source_detail ? addNote(rest.notes, `Source: ${lead_source_detail}`) : rest.notes}
      fellBack = true
      continue
    }
    return {...res, fellBack}
  }
  return {...(await exec(p)), fellBack}
}

const addNote = (notes: unknown, line: string) => {
  const n = String(notes ?? '').trim()
  return n.includes(line) ? n : n ? `${line} · ${n}` : line
}
