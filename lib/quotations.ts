/**
 * Rooftop solar quotation builder: types, presets and the price / subsidy / savings engine.
 *
 * Three quotation types, matching the quotations NewIndia sends:
 *  - retail:  a home pays the full price at registration; the subsidy goes to their own bank account.
 *  - village: the price equals the MNRE benchmark; the home pays only its share and gives two subsidy
 *             cheques that NewIndia deposits when the subsidy arrives (optional 50-homes street-light offer).
 *  - society: one system per flat on a shared heavy elevated terrace structure; price per flat.
 *
 * Subsidy (PM Surya Ghar + Gujarat state top-up, GR 22 Oct 2026):
 *  - central: ₹30,000 per kW for the first 2 kW, ₹18,000 for the 3rd kW (max ₹78,000);
 *  - MNRE benchmark cost: ₹50,000 per kW up to 2 kW, ₹45,000 per kW for the rest;
 *  - Gujarat top-up (systems up to 2.18 kWp only): brings the total subsidy to 90% of the benchmark.
 * Every figure can be overridden on the quotation when the government changes a rate.
 */

export type QuoteTemplate = 'retail' | 'village' | 'society'
export type QuoteLang = 'en' | 'gu'
export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'lost'

export const QUOTE_TEMPLATES: { key: QuoteTemplate; label: string; hint: string }[] = [
  { key: 'retail', label: 'Home (full price)', hint: 'Customer pays the full price; subsidy comes to their own bank account' },
  { key: 'village', label: 'Village programme', hint: 'Customer pays only their share; subsidy paid to NewIndia by two cheques' },
  { key: 'society', label: 'Society (per flat)', hint: 'One system per flat on a shared terrace structure; price per flat' },
]
export const QUOTE_STATUSES: { key: QuoteStatus; label: string }[] = [
  { key: 'draft', label: 'Draft' }, { key: 'sent', label: 'Sent' }, { key: 'accepted', label: 'Accepted' }, { key: 'lost', label: 'Lost' },
]
export const DISCOMS = ['DGVCL', 'PGVCL', 'UGVCL', 'MGVCL', 'Torrent Power', 'PGVCL / DGVCL']
export const PANEL_BRANDS = ['Adani Solar', 'Waaree', 'Veda', 'Asot', 'Avaada', 'Premier Energies', 'Rayzon', 'Goldi', 'Tata Power Solar', 'Saatvik', 'Vikram Solar', 'Pahal']

export type QuoteData = {
  template: QuoteTemplate
  customer: {
    name: string           // person, or society name for a society quotation
    nameGu?: string        // name in Gujarati script, used on the Gujarati version
    address: string        // address / area (retail), or society address
    place: string          // city (retail), village (village), city (society)
    placeGu?: string
    taluka: string         // taluka / district (village)
    mobile: string
    consumerNo: string
    discom: string
    flats?: number | null  // society: flats expected to register (for the society total)
  }
  system: {
    panelWp: number              // watt-peak used for the subsidy (e.g. 720 when the label is 720–725)
    panelWpLabel?: string        // shown on the quote, e.g. "720–725"; defaults to panelWp
    panelCount: number
    inverterKw: number
    phase: 'single' | 'three'
    brands: string[]             // panel brands the customer chooses from
    inverterMakes: string
  }
  pricing: {
    price: number                // all-inclusive price incl. GST (per flat for a society)
    benchmark?: number | null    // overrides
    central?: number | null
    state?: number | null
  }
  terms: {
    validDays: number
    installDays: number
    acCableM: number
    villageOffer: boolean
    offerHomes: number
    offerLights: number
    unitRate: number             // ₹ per unit used for the savings estimate
    yieldPerKw: number           // units per kWp per day
  }
  signatory: { name: string; nameGu: string; designation: string; designationGu: string }
  notes?: string
}

export type QuoteRecord = {
  id?: string
  quote_no: string
  template: QuoteTemplate
  lang: QuoteLang
  status: QuoteStatus
  quote_date: string   // yyyy-mm-dd
  valid_until: string  // yyyy-mm-dd
  customer_name: string | null
  mobile: string | null
  place: string | null
  kwp: number
  price: number
  subsidy: number
  net: number
  data: QuoteData
  lead_id?: string | null
  created_at?: string
  updated_at?: string
}

const round = (n: number) => Math.round(n + 1e-9)
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const floorTo = (n: number, step: number) => Math.floor(n / step + 1e-9) * step
const roundTo = (n: number, step: number) => Math.round(n / step) * step

export const STATE_TOPUP_MAX_KWP = 2.18

/** System size in kWp from the panels (2 decimals, or 3 when needed, e.g. 2.175). */
export function systemKwp(panelWp: number, panelCount: number) {
  const kw = (Number(panelWp) || 0) * (Number(panelCount) || 0) / 1000
  return Math.round(kw * 1000) / 1000
}
export function benchmarkCost(kw: number) { return round(50000 * clamp(kw, 0, 2) + 45000 * Math.max(0, kw - 2)) }
export function centralSubsidy(kw: number) { return round(30000 * clamp(kw, 0, 2) + 18000 * clamp(kw - 2, 0, 1)) }
export function stateTopUp(kw: number, benchmark = benchmarkCost(kw), central = centralSubsidy(kw)) {
  if (kw <= 0 || kw > STATE_TOPUP_MAX_KWP + 1e-9) return 0
  return Math.max(0, round(0.9 * benchmark) - central)
}
export function defaultInverterKw(kw: number) { return Math.max(1, Math.ceil(kw - 0.3 - 1e-9)) }

export type QuoteFigures = {
  kwp: number; kwpLabel: string; panelLabel: string
  price: number; benchmark: number; central: number; state: number; subsidy: number; net: number
  govtShare: number; youShare: number
  stateApplies: boolean
  units: { day: number; monthLo: number; monthHi: number; yearLo: number; yearHi: number }
  saving: { month: number; monthLo: number; monthHi: number; year: number }
  paybackMonths: number | null
  society: { flats: number; total: number; subsidy: number; net: number } | null
}

export function kwpLabel(kw: number) {
  const s = kw.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
  return /\.\d$/.test(s) ? kw.toFixed(2) : s
}

/** Every number shown on a quotation, from its configuration. */
export function quoteFigures(d: QuoteData): QuoteFigures {
  const kwp = systemKwp(d.system.panelWp, d.system.panelCount)
  const price = Math.max(0, round(Number(d.pricing.price) || 0))
  const benchmark = d.pricing.benchmark != null && d.pricing.benchmark !== ('' as any) ? round(Number(d.pricing.benchmark)) : benchmarkCost(kwp)
  const central = d.pricing.central != null && d.pricing.central !== ('' as any) ? round(Number(d.pricing.central)) : centralSubsidy(kwp)
  const state = d.pricing.state != null && d.pricing.state !== ('' as any) ? round(Number(d.pricing.state)) : stateTopUp(kwp, benchmark, central)
  const subsidy = central + state
  const net = price - subsidy
  const yieldKw = Number(d.terms.yieldPerKw) || 4.2, rate = Number(d.terms.unitRate) || 6
  const day = kwp * yieldKw, month = day * 30
  const monthLo = roundTo(month, 5), monthHi = monthLo + 10
  const savingMonth = month * rate
  const sMonthLo = floorTo(savingMonth, 50)
  const flats = Math.max(0, Math.floor(Number(d.customer.flats) || 0))
  return {
    kwp, kwpLabel: kwpLabel(kwp),
    panelLabel: `${d.system.panelCount} × ${d.system.panelWpLabel?.trim() || d.system.panelWp} Wp`,
    price, benchmark, central, state, subsidy, net,
    govtShare: price > 0 ? clamp(Math.round(subsidy / price * 100), 0, 100) : 0,
    youShare: price > 0 ? clamp(100 - Math.round(subsidy / price * 100), 0, 100) : 0,
    stateApplies: kwp > 0 && kwp <= STATE_TOPUP_MAX_KWP + 1e-9,
    units: { day: Math.round(day), monthLo, monthHi, yearLo: roundTo(monthLo * 12, 100), yearHi: roundTo(monthHi * 12, 100) },
    saving: { month: floorTo(savingMonth, 50), monthLo: sMonthLo, monthHi: sMonthLo + (sMonthLo < 1500 ? 50 : 100), year: floorTo(savingMonth * 12, 500) },
    paybackMonths: net > 0 && savingMonth > 0 ? Math.max(1, Math.round(net / savingMonth)) : null,
    society: d.template === 'society' && flats > 0 ? { flats, total: price * flats, subsidy: subsidy * flats, net: net * flats } : null,
  }
}

/** Problems that should be fixed before a quotation is sent. */
export function quoteWarnings(d: QuoteData, f = quoteFigures(d)): string[] {
  const w: string[] = []
  if (!d.customer.name.trim()) w.push('Add the customer name.')
  if (d.customer.mobile && !/^[6-9][0-9]{9}$/.test(d.customer.mobile.replace(/\D/g, '').slice(-10))) w.push('Mobile number should have 10 digits.')
  if (f.kwp <= 0) w.push('Add the panel wattage and number of panels.')
  if (!f.stateApplies && f.kwp > 0 && d.pricing.state == null) w.push(`Gujarat state top-up applies only up to ${STATE_TOPUP_MAX_KWP} kWp, so it is ₹0 on this ${f.kwpLabel} kWp system.`)
  if (f.price <= 0) w.push('Add the system price.')
  else if (f.net < 0) w.push('The subsidy is more than the price. Check the price.')
  if (d.template === 'village' && f.price !== f.benchmark) w.push(`Village quotations normally use the benchmark price (${inr(f.benchmark)}).`)
  if (!d.system.brands.filter(Boolean).length) w.push('Pick at least one panel brand.')
  return w
}

// ---------- formatting ----------

export function inr(n: number) {
  const v = Math.round(Number(n) || 0)
  return (v < 0 ? '−₹' : '₹') + Math.abs(v).toLocaleString('en-IN')
}
export const num = (n: number) => Math.round(Number(n) || 0).toLocaleString('en-IN')

const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const GU_MONTHS = ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર']
const GU_SHORT = ['જાન્યુ.', 'ફેબ્રુ.', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગ.', 'સપ્ટે.', 'ઓક્ટો.', 'નવે.', 'ડિસે.']
const parts = (iso: string) => { const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number); return { y, m: (m || 1) - 1, d: d || 1 } }
export function longDate(iso: string, lang: QuoteLang = 'en') { const p = parts(iso); return `${p.d} ${(lang === 'gu' ? GU_MONTHS : EN_MONTHS)[p.m]} ${p.y}` }
export function shortDate(iso: string, lang: QuoteLang = 'en') { const p = parts(iso); return `${p.d} ${lang === 'gu' ? GU_SHORT[p.m] : EN_MONTHS[p.m].slice(0, 3)} ${p.y}` }
export function addDays(iso: string, days: number) {
  const p = parts(iso); const t = new Date(Date.UTC(p.y, p.m, p.d + Math.round(Number(days) || 0)))
  return t.toISOString().slice(0, 10)
}
export function todayIst() { return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10) }
/** Indian financial year of a date, e.g. 2026-12-05 → "2026-27". */
export function financialYear(iso: string) { const p = parts(iso); const start = p.m >= 3 ? p.y : p.y - 1; return `${start}-${String((start + 1) % 100).padStart(2, '0')}` }
export function formatQuoteNo(fy: string, seq: number) { return `NIS/RTS/${fy}/${String(seq).padStart(3, '0')}` }

export function quoteFileName(r: Pick<QuoteRecord, 'quote_no' | 'customer_name' | 'template'>, lang: QuoteLang, kw?: string) {
  const who = (r.customer_name || (r.template === 'village' ? `Village ${kw || ''} kW` : 'Customer')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  return `NewIndia Solar Quotation${lang === 'gu' ? ' Gujarati' : ''} - ${who}`
}

// ---------- defaults & presets ----------

export const DEFAULT_SIGNATORY = { name: 'Raj Savaliya', nameGu: 'રાજ સાવલિયા', designation: 'Sales Head', designationGu: 'સેલ્સ હેડ' }
const BASE_TERMS = { validDays: 7, installDays: 15, acCableM: 30, villageOffer: false, offerHomes: 50, offerLights: 50, unitRate: 6, yieldPerKw: 4.2 }
const INVERTERS = 'Polycab / V-Sole / Growatt / Deye'

export function emptyQuote(template: QuoteTemplate = 'retail'): QuoteData {
  const p = QUOTE_PRESETS.find(x => x.data.template === template)!
  const d: QuoteData = JSON.parse(JSON.stringify(p.data))
  d.customer = { name: '', nameGu: '', address: '', place: template === 'village' ? '' : 'Surat', placeGu: template === 'village' ? '' : 'સુરત', taluka: '', mobile: '', consumerNo: '', discom: template === 'village' ? 'PGVCL / DGVCL' : 'DGVCL', flats: template === 'society' ? null : undefined }
  return d
}

/** The quotations already sent, as starting points. */
export const QUOTE_PRESETS: { key: string; label: string; data: QuoteData }[] = [
  {
    key: 'village-218', label: 'Village 2.18 kW — pay ₹10,810 (benchmark price)', data: {
      template: 'village',
      customer: { name: '', nameGu: '', address: '', place: '', placeGu: '', taluka: '', mobile: '', consumerNo: '', discom: 'PGVCL / DGVCL' },
      system: { panelWp: 545, panelCount: 4, inverterKw: 2, phase: 'single', brands: ['Adani Solar', 'Waaree', 'Veda', 'Asot'], inverterMakes: INVERTERS },
      pricing: { price: 108100 },
      terms: { ...BASE_TERMS, validDays: 26, villageOffer: true },
      signatory: { ...DEFAULT_SIGNATORY },
    },
  },
  {
    key: 'retail-218', label: 'Home 2.18 kW — Surat retail ₹1,13,000', data: {
      template: 'retail',
      customer: { name: '', nameGu: '', address: '', place: 'Surat', placeGu: 'સુરત', taluka: '', mobile: '', consumerNo: '', discom: 'DGVCL' },
      system: { panelWp: 545, panelCount: 4, inverterKw: 2, phase: 'single', brands: ['Adani Solar', 'Waaree', 'Veda', 'Asot'], inverterMakes: INVERTERS },
      pricing: { price: 113000 },
      terms: { ...BASE_TERMS },
      signatory: { ...DEFAULT_SIGNATORY },
    },
  },
  {
    key: 'society-218', label: 'Society 2.18 kW per flat — ₹1,20,000 (4 × 545 Wp)', data: {
      template: 'society',
      customer: { name: '', nameGu: '', address: '', place: 'Surat', placeGu: 'સુરત', taluka: '', mobile: '', consumerNo: '', discom: 'DGVCL', flats: null },
      system: { panelWp: 545, panelCount: 4, inverterKw: 2, phase: 'single', brands: ['Adani Solar', 'Waaree', 'Avaada'], inverterMakes: INVERTERS },
      pricing: { price: 120000 },
      terms: { ...BASE_TERMS },
      signatory: { ...DEFAULT_SIGNATORY },
    },
  },
  {
    key: 'society-2175', label: 'Society 2.175 kW per flat — ₹1,20,000 (3 × 725 Wp)', data: {
      template: 'society',
      customer: { name: '', nameGu: '', address: '', place: 'Surat', placeGu: 'સુરત', taluka: '', mobile: '', consumerNo: '', discom: 'DGVCL', flats: null },
      system: { panelWp: 725, panelCount: 3, inverterKw: 2, phase: 'single', brands: ['Adani Solar', 'Waaree', 'Avaada'], inverterMakes: INVERTERS },
      pricing: { price: 120000 },
      terms: { ...BASE_TERMS },
      signatory: { ...DEFAULT_SIGNATORY },
    },
  },
  {
    key: 'society-144', label: 'Society 1.44 kW per flat — ₹85,000 (2 × 720–725 Wp)', data: {
      template: 'society',
      customer: { name: '', nameGu: '', address: '', place: 'Surat', placeGu: 'સુરત', taluka: '', mobile: '', consumerNo: '', discom: 'DGVCL', flats: null },
      system: { panelWp: 720, panelWpLabel: '720–725', panelCount: 2, inverterKw: 2, phase: 'single', brands: ['Adani Solar', 'Waaree', 'Avaada'], inverterMakes: INVERTERS },
      pricing: { price: 85000 },
      terms: { ...BASE_TERMS },
      signatory: { ...DEFAULT_SIGNATORY },
    },
  },
]

/** The row saved to the database for a quotation (summary columns + the full configuration). */
export function quoteRow(r: Omit<QuoteRecord, 'kwp' | 'price' | 'subsidy' | 'net' | 'customer_name' | 'mobile' | 'place'>): QuoteRecord {
  const f = quoteFigures(r.data)
  return {
    ...r,
    customer_name: r.data.customer.name.trim() || null,
    mobile: r.data.customer.mobile.replace(/\D/g, '').slice(-10) || null,
    place: r.data.customer.place.trim() || null,
    kwp: f.kwp, price: f.price, subsidy: f.subsidy, net: f.net,
  }
}
