// Warranty & after-sales service: products, warranty types, issues, statuses, SLA and filters.
// Shared by the customer page (/warranty) and Admin → Warranty & Service. Pure and tested.

export type Bi = {en: string; gu: string}
export type ProductKey = 'solar_panel' | 'inverter' | 'acdb_dcdb' | 'structure' | 'cable_wiring' | 'earthing_la' | 'net_meter' | 'battery' | 'monitoring' | 'workmanship' | 'full_system' | 'other'

export type Product = Bi & {key: ProductKey; hint: Bi; cover: Bi; serial: boolean; issues: string[]}
export const PRODUCTS: Product[] = [
  {key: 'solar_panel', en: 'Solar panels', gu: 'સોલાર પેનલ', hint: {en: 'Broken glass, hot spots, low output', gu: 'કાચ તૂટ્યો, હોટ સ્પોટ, ઓછું ઉત્પાદન'}, cover: {en: 'Product 10–12 years · Performance 25–30 years (brand card)', gu: 'પ્રોડક્ટ 10–12 વર્ષ · પર્ફોર્મન્સ 25–30 વર્ષ (બ્રાન્ડ કાર્ડ મુજબ)'}, serial: true, issues: ['low_generation', 'physical_damage', 'hot_spot', 'water_inside', 'other']},
  {key: 'inverter', en: 'Inverter', gu: 'ઇન્વર્ટર', hint: {en: 'Error code, no power, not starting', gu: 'એરર કોડ, પાવર નથી, ચાલુ થતું નથી'}, cover: {en: 'Manufacturer warranty, usually 5–10 years', gu: 'ઉત્પાદકની વોરંટી, સામાન્ય રીતે 5–10 વર્ષ'}, serial: true, issues: ['no_power', 'error_code', 'low_generation', 'noise_heat', 'wifi_app', 'other']},
  {key: 'acdb_dcdb', en: 'ACDB / DCDB box', gu: 'ACDB / DCDB બોક્સ', hint: {en: 'MCB/SPD trips, burn marks, water inside', gu: 'MCB/SPD ટ્રિપ, બળેલા નિશાન, અંદર પાણી'}, cover: {en: 'NewIndia warranty 5 years', gu: 'ન્યૂ ઇન્ડિયા વોરંટી 5 વર્ષ'}, serial: true, issues: ['tripping', 'fire_spark', 'water_inside', 'physical_damage', 'other']},
  {key: 'structure', en: 'Mounting structure', gu: 'સ્ટ્રક્ચર', hint: {en: 'Rust, loose bolts, shaking in wind', gu: 'કાટ, ઢીલા બોલ્ટ, પવનમાં હલે છે'}, cover: {en: 'Workmanship 5 years', gu: 'કારીગરી 5 વર્ષ'}, serial: false, issues: ['structure_damage', 'rust', 'leakage', 'other']},
  {key: 'cable_wiring', en: 'Cables & wiring', gu: 'કેબલ અને વાયરિંગ', hint: {en: 'Loose connector, burnt MC4, cut cable', gu: 'ઢીલું કનેક્ટર, બળેલું MC4, કપાયેલો કેબલ'}, cover: {en: 'Workmanship 5 years', gu: 'કારીગરી 5 વર્ષ'}, serial: false, issues: ['fire_spark', 'loose_connection', 'physical_damage', 'other']},
  {key: 'earthing_la', en: 'Earthing / lightning arrester', gu: 'અર્થિંગ / લાઇટનિંગ અરેસ્ટર', hint: {en: 'Shock, earth fault, damaged arrester', gu: 'શોક લાગે, અર્થ ફોલ્ટ, અરેસ્ટર નુકસાન'}, cover: {en: 'Workmanship 5 years', gu: 'કારીગરી 5 વર્ષ'}, serial: false, issues: ['shock', 'earth_fault', 'physical_damage', 'other']},
  {key: 'net_meter', en: 'Net meter / export', gu: 'નેટ મીટર / એક્સપોર્ટ', hint: {en: 'Units not exported, wrong bill', gu: 'યુનિટ એક્સપોર્ટ નથી થતા, ખોટું બિલ'}, cover: {en: 'We follow up with PGVCL for you', gu: 'PGVCL સાથે અમે ફોલો-અપ કરીએ છીએ'}, serial: false, issues: ['billing', 'meter_fault', 'other']},
  {key: 'battery', en: 'Battery', gu: 'બેટરી', hint: {en: 'Not charging, backup too short', gu: 'ચાર્જ નથી થતી, બેકઅપ ઓછો'}, cover: {en: 'Manufacturer warranty', gu: 'ઉત્પાદકની વોરંટી'}, serial: true, issues: ['not_charging', 'backup_low', 'physical_damage', 'other']},
  {key: 'monitoring', en: 'Monitoring app / Wi-Fi', gu: 'મોનિટરિંગ એપ / Wi-Fi', hint: {en: 'App offline, data not showing', gu: 'એપ ઓફલાઇન, ડેટા દેખાતો નથી'}, cover: {en: 'Free support', gu: 'ફ્રી સપોર્ટ'}, serial: false, issues: ['wifi_app', 'other']},
  {key: 'workmanship', en: 'Installation work', gu: 'ઇન્સ્ટોલેશન કામ', hint: {en: 'Roof leak, bad finishing, cleanup', gu: 'છત લીકેજ, ખરાબ ફિનિશિંગ'}, cover: {en: 'Workmanship 5 years', gu: 'કારીગરી 5 વર્ષ'}, serial: false, issues: ['leakage', 'loose_connection', 'other']},
  {key: 'full_system', en: 'Whole system / free service visit', gu: 'આખી સિસ્ટમ / ફ્રી સર્વિસ વિઝિટ', hint: {en: 'Check-up, cleaning advice, low units', gu: 'ચેક-અપ, સફાઈ સલાહ, ઓછા યુનિટ'}, cover: {en: '5 years free service: visit every 6 months', gu: '5 વર્ષ ફ્રી સર્વિસ: દર 6 મહિને વિઝિટ'}, serial: false, issues: ['service_visit', 'low_generation', 'no_power', 'other']},
  {key: 'other', en: 'Other product', gu: 'અન્ય પ્રોડક્ટ', hint: {en: 'Anything bought from NewIndia', gu: 'ન્યૂ ઇન્ડિયા પાસેથી લીધેલી કોઈપણ વસ્તુ'}, cover: {en: 'As per invoice / warranty card', gu: 'બિલ / વોરંટી કાર્ડ મુજબ'}, serial: true, issues: ['physical_damage', 'not_working', 'other']},
]
export const product = (k?: string | null) => PRODUCTS.find(p => p.key === k) || PRODUCTS[PRODUCTS.length - 1]

export const ISSUES: Record<string, Bi & {urgent?: boolean}> = {
  no_power: {en: 'No power / system stopped', gu: 'પાવર નથી / સિસ્ટમ બંધ', urgent: true},
  fire_spark: {en: 'Burning smell, spark or smoke', gu: 'બળવાની ગંધ, તણખા કે ધુમાડો', urgent: true},
  shock: {en: 'Electric shock', gu: 'કરંટ લાગે છે', urgent: true},
  structure_damage: {en: 'Structure loose or bent', gu: 'સ્ટ્રક્ચર ઢીલું કે વળી ગયું', urgent: true},
  low_generation: {en: 'Low generation / fewer units', gu: 'ઓછું ઉત્પાદન / ઓછા યુનિટ'},
  error_code: {en: 'Error code on display', gu: 'ડિસ્પ્લે પર એરર કોડ'},
  physical_damage: {en: 'Broken / physical damage', gu: 'તૂટેલું / નુકસાન'},
  hot_spot: {en: 'Hot spot / burn mark on panel', gu: 'પેનલ પર હોટ સ્પોટ / બળેલો ડાઘ'},
  water_inside: {en: 'Water inside', gu: 'અંદર પાણી'},
  noise_heat: {en: 'Noise or too hot', gu: 'અવાજ કે વધુ ગરમ'},
  wifi_app: {en: 'App / Wi-Fi not working', gu: 'એપ / Wi-Fi ચાલતું નથી'},
  tripping: {en: 'MCB / SPD tripping', gu: 'MCB / SPD ટ્રિપ થાય છે'},
  rust: {en: 'Rust', gu: 'કાટ'},
  leakage: {en: 'Roof leakage', gu: 'છત લીકેજ'},
  loose_connection: {en: 'Loose connection', gu: 'ઢીલું કનેક્શન'},
  earth_fault: {en: 'Earth fault', gu: 'અર્થ ફોલ્ટ'},
  billing: {en: 'Bill / export units wrong', gu: 'બિલ / એક્સપોર્ટ યુનિટ ખોટા'},
  meter_fault: {en: 'Meter fault', gu: 'મીટર ખરાબ'},
  not_charging: {en: 'Not charging', gu: 'ચાર્જ નથી થતી'},
  backup_low: {en: 'Backup too short', gu: 'બેકઅપ ઓછો'},
  service_visit: {en: 'Free service / check-up visit', gu: 'ફ્રી સર્વિસ / ચેક-અપ વિઝિટ'},
  not_working: {en: 'Not working', gu: 'ચાલતું નથી'},
  other: {en: 'Something else', gu: 'બીજું કંઈ'},
}
export const issueLabel = (k?: string | null) => ISSUES[k || 'other'] || {en: k || 'Other', gu: k || 'અન્ય'}

export const WARRANTY_TYPES: (Bi & {key: string; hint: Bi})[] = [
  {key: 'product', en: 'Product warranty', gu: 'પ્રોડક્ટ વોરંટી', hint: {en: 'A part is faulty', gu: 'કોઈ પાર્ટ ખરાબ છે'}},
  {key: 'performance', en: 'Performance warranty', gu: 'પર્ફોર્મન્સ વોરંટી', hint: {en: 'Panels give much less than promised', gu: 'પેનલ વચન કરતાં ઘણું ઓછું આપે છે'}},
  {key: 'workmanship', en: 'Installation / workmanship', gu: 'ઇન્સ્ટોલેશન / કારીગરી', hint: {en: 'Our fitting or wiring', gu: 'અમારું ફિટિંગ કે વાયરિંગ'}},
  {key: 'free_service', en: 'Free service visit', gu: 'ફ્રી સર્વિસ વિઝિટ', hint: {en: '6-monthly check-up', gu: 'દર 6 મહિને ચેક-અપ'}},
  {key: 'amc', en: 'AMC / paid service', gu: 'AMC / પેઇડ સર્વિસ', hint: {en: 'Outside warranty', gu: 'વોરંટી બહાર'}},
  {key: 'not_sure', en: "I'm not sure", gu: 'ખબર નથી', hint: {en: 'We will check for you', gu: 'અમે તપાસીશું'}},
]
export const warrantyLabel = (k?: string | null) => WARRANTY_TYPES.find(w => w.key === k) || WARRANTY_TYPES[WARRANTY_TYPES.length - 1]

export type ClaimStatus = 'new' | 'acknowledged' | 'visit_scheduled' | 'inspected' | 'with_manufacturer' | 'part_ordered' | 'repair_in_progress' | 'resolved' | 'closed' | 'rejected' | 'cancelled'
export const STATUSES: (Bi & {key: ClaimStatus; step: number; customer: Bi; done?: boolean})[] = [
  {key: 'new', step: 1, en: 'New', gu: 'નવો', customer: {en: 'We have received your claim.', gu: 'તમારો દાવો મળી ગયો છે.'}},
  {key: 'acknowledged', step: 2, en: 'Acknowledged', gu: 'સ્વીકાર્યો', customer: {en: 'Our service team has checked your claim and will call you.', gu: 'અમારી સર્વિસ ટીમે દાવો જોયો છે અને તમને ફોન કરશે.'}},
  {key: 'visit_scheduled', step: 3, en: 'Visit scheduled', gu: 'વિઝિટ નક્કી', customer: {en: 'A technician visit is booked.', gu: 'ટેકનિશિયન વિઝિટ નક્કી થઈ છે.'}},
  {key: 'inspected', step: 3, en: 'Inspected', gu: 'તપાસ થઈ', customer: {en: 'The technician has inspected the problem.', gu: 'ટેકનિશિયને સમસ્યા તપાસી છે.'}},
  {key: 'with_manufacturer', step: 4, en: 'Claim with manufacturer', gu: 'ઉત્પાદક પાસે દાવો', customer: {en: 'We have filed the warranty claim with the manufacturer for you.', gu: 'અમે તમારા વતી ઉત્પાદક પાસે વોરંટી દાવો કર્યો છે.'}},
  {key: 'part_ordered', step: 4, en: 'Part ordered', gu: 'પાર્ટ મંગાવ્યો', customer: {en: 'The replacement part is on its way.', gu: 'બદલવાનો પાર્ટ આવી રહ્યો છે.'}},
  {key: 'repair_in_progress', step: 4, en: 'Repair in progress', gu: 'રિપેર ચાલુ', customer: {en: 'Repair / replacement is in progress.', gu: 'રિપેર / બદલવાનું કામ ચાલુ છે.'}},
  {key: 'resolved', step: 5, done: true, en: 'Resolved', gu: 'ઉકેલાયો', customer: {en: 'The problem is fixed. Please confirm and rate us.', gu: 'સમસ્યા ઉકેલાઈ ગઈ છે. કૃપા કરી ખાતરી કરો અને રેટિંગ આપો.'}},
  {key: 'closed', step: 5, done: true, en: 'Closed', gu: 'બંધ', customer: {en: 'Claim closed. Thank you.', gu: 'દાવો બંધ. આભાર.'}},
  {key: 'rejected', step: 5, done: true, en: 'Not covered', gu: 'વોરંટીમાં નથી', customer: {en: 'This is not covered by warranty. Our team will explain the options.', gu: 'આ વોરંટીમાં આવતું નથી. અમારી ટીમ વિકલ્પો સમજાવશે.'}},
  {key: 'cancelled', step: 5, done: true, en: 'Cancelled', gu: 'રદ', customer: {en: 'Claim cancelled.', gu: 'દાવો રદ.'}},
]
export const statusOf = (k?: string | null) => STATUSES.find(s => s.key === k) || STATUSES[0]
export const OPEN_STATUSES: ClaimStatus[] = ['new', 'acknowledged', 'visit_scheduled', 'inspected', 'with_manufacturer', 'part_ordered', 'repair_in_progress']
export const isOpen = (s?: string | null) => OPEN_STATUSES.includes(s as ClaimStatus)
/** Customer progress tracker: 5 steps. */
export const TRACK_STEPS: Bi[] = [
  {en: 'Received', gu: 'મળ્યો'}, {en: 'Checked', gu: 'તપાસ્યો'}, {en: 'Visit / inspection', gu: 'વિઝિટ / તપાસ'}, {en: 'Repair / replacement', gu: 'રિપેર / બદલી'}, {en: 'Solved', gu: 'ઉકેલ'},
]

export const PRIORITIES = [{key: 'urgent', en: 'Urgent', hours: 24}, {key: 'high', en: 'High', hours: 48}, {key: 'normal', en: 'Normal', hours: 72}, {key: 'low', en: 'Low', hours: 120}] as const
export const COVERAGE: Record<string, string> = {pending: 'Not checked yet', covered: 'Covered', partly: 'Partly covered', not_covered: 'Not covered'}
export const SOURCES: Record<string, string> = {website: 'Website', phone: 'Phone call', whatsapp: 'WhatsApp', visit: 'Office / site visit', email: 'Email', staff: 'Entered by staff'}

/** Claim numbers: W + 6 characters, no 0/O/1/I/L. */
export const CLAIM_NO_RE = /^W[A-HJKMNP-Z2-9]{6}$/
export const normalizeClaimNo = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(?!W)/, 'W').slice(0, 7)
export const normalizeMobile10 = (v: string) => v.replace(/\D/g, '').slice(-10)
export const isMobile = (v: string) => /^[6-9]\d{9}$/.test(v)

export type ClaimRow = {
  id: string; claim_no: string; customer_name: string; mobile: string; district?: string | null; taluka?: string | null; village?: string | null
  product_type: string; warranty_type?: string | null; issue_category?: string | null; status: string; priority: string; sla_due?: string | null
  assigned_to?: string | null; visit_at?: string | null; coverage?: string | null; source?: string | null; rating?: number | null
  created_at: string; resolved_at?: string | null; first_response_at?: string | null; manufacturer_ticket?: string | null; brand?: string | null; serial_no?: string | null
  description?: string | null; reopen_count?: number | null
}

/** Open claim whose response / visit target has passed. */
export const isOverdue = (c: Pick<ClaimRow, 'status' | 'sla_due'>, now = Date.now()) => isOpen(c.status) && !!c.sla_due && Date.parse(c.sla_due) < now
export function slaText(c: Pick<ClaimRow, 'status' | 'sla_due'>, now = Date.now()) {
  if (!isOpen(c.status) || !c.sla_due) return ''
  const h = Math.round((Date.parse(c.sla_due) - now) / 3600_000)
  if (h < 0) return -h < 48 ? `${-h} h late` : `${Math.round(-h / 24)} days late`
  return h < 48 ? `${h} h left` : `${Math.round(h / 24)} days left`
}
const istDay = (t: string | number | Date) => new Date(new Date(t).getTime() + 5.5 * 3600_000).toISOString().slice(0, 10)

export type ClaimFilters = {q: string; view: 'open' | 'all' | 'overdue' | 'new' | 'today_visits' | 'manufacturer' | 'resolved' | 'unrated' | 'reopened'; status: string; product: string; priority: string; owner: string; district: string; coverage: string; source: string; sort: 'sla' | 'newest' | 'oldest' | 'priority'}
export const DEFAULT_CLAIM_FILTERS: ClaimFilters = {q: '', view: 'open', status: 'all', product: 'all', priority: 'all', owner: 'all', district: 'all', coverage: 'all', source: 'all', sort: 'sla'}
const PRIO_RANK: Record<string, number> = {urgent: 0, high: 1, normal: 2, low: 3}

export function filterClaims(rows: ClaimRow[], f: ClaimFilters, me: string | null, now = Date.now()) {
  const t = f.q.trim().toLowerCase(), digits = t.replace(/\D/g, ''), today = istDay(now)
  const out = rows.filter(c => {
    if (f.view === 'open' && !isOpen(c.status)) return false
    if (f.view === 'overdue' && !isOverdue(c, now)) return false
    if (f.view === 'new' && c.status !== 'new') return false
    if (f.view === 'today_visits' && !(c.visit_at && istDay(c.visit_at) === today && isOpen(c.status))) return false
    if (f.view === 'manufacturer' && !['with_manufacturer', 'part_ordered'].includes(c.status)) return false
    if (f.view === 'resolved' && !['resolved', 'closed'].includes(c.status)) return false
    if (f.view === 'unrated' && !(['resolved', 'closed'].includes(c.status) && !c.rating)) return false
    if (f.view === 'reopened' && !((c.reopen_count || 0) > 0)) return false
    if (f.status !== 'all' && c.status !== f.status) return false
    if (f.product !== 'all' && c.product_type !== f.product) return false
    if (f.priority !== 'all' && c.priority !== f.priority) return false
    if (f.owner === 'me' ? c.assigned_to !== me : f.owner === 'none' ? !!c.assigned_to : f.owner !== 'all' && c.assigned_to !== f.owner) return false
    if (f.district !== 'all' && (c.district || '') !== f.district) return false
    if (f.coverage !== 'all' && (c.coverage || 'pending') !== f.coverage) return false
    if (f.source !== 'all' && (c.source || 'website') !== f.source) return false
    if (t) {
      const hay = [c.claim_no, c.customer_name, c.village, c.taluka, c.district, c.brand, c.serial_no, c.manufacturer_ticket, c.description].map(v => String(v || '').toLowerCase())
      if (!hay.some(v => v.includes(t)) && !(digits.length >= 4 && c.mobile.includes(digits))) return false
    }
    return true
  })
  const sla = (c: ClaimRow) => (isOpen(c.status) && c.sla_due ? Date.parse(c.sla_due) : Number.MAX_SAFE_INTEGER)
  const sorters: Record<ClaimFilters['sort'], (a: ClaimRow, b: ClaimRow) => number> = {
    sla: (a, b) => sla(a) - sla(b) || (PRIO_RANK[a.priority] ?? 9) - (PRIO_RANK[b.priority] ?? 9) || Date.parse(b.created_at) - Date.parse(a.created_at),
    newest: (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
    oldest: (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
    priority: (a, b) => (PRIO_RANK[a.priority] ?? 9) - (PRIO_RANK[b.priority] ?? 9) || sla(a) - sla(b),
  }
  return out.sort(sorters[f.sort] || sorters.sla)
}

export function claimCounts(rows: ClaimRow[], now = Date.now()) {
  const today = istDay(now), monthStart = today.slice(0, 7)
  const done = rows.filter(c => c.resolved_at)
  const hours = done.map(c => (Date.parse(c.resolved_at!) - Date.parse(c.created_at)) / 3600_000).filter(h => h >= 0).sort((a, b) => a - b)
  const rated = rows.filter(c => c.rating)
  const firstResp = rows.filter(c => c.first_response_at)
  return {
    open: rows.filter(c => isOpen(c.status)).length,
    new: rows.filter(c => c.status === 'new').length,
    overdue: rows.filter(c => isOverdue(c, now)).length,
    todayVisits: rows.filter(c => c.visit_at && istDay(c.visit_at) === today && isOpen(c.status)).length,
    manufacturer: rows.filter(c => ['with_manufacturer', 'part_ordered'].includes(c.status)).length,
    resolvedThisMonth: done.filter(c => istDay(c.resolved_at!).startsWith(monthStart)).length,
    medianResolveDays: hours.length ? Math.round(hours[Math.floor(hours.length / 2)] / 24 * 10) / 10 : null,
    onTimePct: firstResp.length ? Math.round(firstResp.filter(c => !c.sla_due || Date.parse(c.first_response_at!) <= Date.parse(c.sla_due)).length / firstResp.length * 100) : null,
    avgRating: rated.length ? Math.round(rated.reduce((n, c) => n + (c.rating || 0), 0) / rated.length * 10) / 10 : null,
    rated: rated.length,
    unrated: rows.filter(c => ['resolved', 'closed'].includes(c.status) && !c.rating).length,
    reopened: rows.filter(c => (c.reopen_count || 0) > 0).length,
  }
}

/** Gujarati WhatsApp text for a status update to the customer. */
export function customerUpdateText(c: Pick<ClaimRow, 'claim_no' | 'customer_name' | 'status' | 'visit_at' | 'product_type'>, site = 'https://newindiasolar.com') {
  const s = statusOf(c.status), p = product(c.product_type)
  const visit = c.visit_at ? `\nવિઝિટ: ${new Date(c.visit_at).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata'})}` : ''
  return `નમસ્તે ${c.customer_name.split(' ')[0]} 🙏\nન્યૂ ઇન્ડિયા સોલાર – વોરંટી / સર્વિસ\nદાવો નં.: ${c.claim_no} (${p.gu})\nસ્થિતિ: ${s.gu} – ${s.customer.gu}${visit}\n\nસ્થિતિ જુઓ: ${site}/warranty?claim=${c.claim_no}\nમદદ: +91 99099 77507`
}
