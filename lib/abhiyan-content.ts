// Editable content for the Saurashtra Solar Abhiyan page, the subsidy calculator and the homepage block.
// Stored in cms_settings under key 'abhiyan' (Admin → Content → Solar Abhiyan). Anything missing falls back
// to these defaults. Subsidy amounts are never typed by hand: they come from calcSuryaGharSubsidy, and text
// can use the placeholders {pay} {pay_sc} {benchmark} {subsidy} {central} {state} {phone} {kw} {camps_until}.

import {calcSuryaGharSubsidy} from './surya-ghar-campaign'

export type Pair = {title: string; body: string}
export type District = {en: string; gu: string}

export type AbhiyanContent = {
  enabled: boolean
  phone: string
  whatsapp: string
  campsUntil: string
  hero: {eyebrow: string; title: string; highlight: string; lead: string; chips: string[]; priceLabel: string; priceNote: string}
  form: {title: string; subtitle: string; successTitle: string; successVillage: string; successHome: string}
  sections: {stats: boolean; steps: boolean; price: boolean; offer: boolean; calculator: boolean; included: boolean; documents: boolean; faq: boolean; final: boolean}
  steps: Pair[]
  priceTitle: string
  pricePoints: string[]
  priceFootnote: string
  offer: {badge: string; big: string; title: string; body: string; terms: string}
  included: Pair[]
  documents: string[]
  documentsNote: string
  faq: Pair[]
  final: {title: string; note: string; footnote: string}
  districts: District[]
  home: {show: boolean; badge: string; title: string; body: string; points: string[]}
  calculator: {ratePerUnit: number; unitsPerKwPerDay: number; quickBills: number[]; title: string; highlight: string; lead: string; disclaimer: string}
  seo: {pageTitle: string; pageDescription: string; calcTitle: string; calcDescription: string}
}

export const DEFAULT_ABHIYAN_CONTENT: AbhiyanContent = {
  enabled: true,
  phone: '99099 77507',
  whatsapp: '919909977507',
  campsUntil: '15 ફેબ્રુઆરી',
  hero: {
    eyebrow: 'સૌરાષ્ટ્ર સોલાર અભિયાન • ઘર ઘર સોલાર',
    title: 'તમારા ગામમાં મફત સોલાર કેમ્પ',
    highlight: 'મફત સોલાર કેમ્પ',
    lead: 'ઘરે બેઠા 1 મિનિટમાં રજીસ્ટર કરો. સરપંચ કે આગેવાન આખા ગામનો કેમ્પ નોંધાવી શકે, અથવા ફક્ત તમારા ઘર માટે વ્યક્તિગત રજીસ્ટ્રેશન કરો. અમારી ટીમ તમને ફોન કરશે.',
    chips: ['{kw} kW સિસ્ટમ', '90% સરકારી સબસિડી', 'મંજૂરી પછી 2–3 દિવસમાં ફિટિંગ', '50 કનેક્શન = 50 સ્ટ્રીટલાઇટ મફત*'],
    priceLabel: 'પાત્ર પરિવારે ભરવાના ફક્ત',
    priceNote: 'SC/ST પરિવાર {pay_sc} • {benchmark} ની સિસ્ટમ • શરતો લાગુ',
  },
  form: {
    title: 'મફત કેમ્પ રજીસ્ટ્રેશન',
    subtitle: 'ફક્ત 1 મિનિટ • કોઈ ફી નહીં',
    successTitle: 'રજીસ્ટ્રેશન થઈ ગયું! 🎉',
    successVillage: 'આભાર! અમારી ટીમ ટૂંક સમયમાં તમને ફોન કરીને ગામના કેમ્પની તારીખ અને જગ્યા નક્કી કરશે.',
    successHome: 'આભાર! અમારી ટીમ ટૂંક સમયમાં તમને ફોન કરશે.',
  },
  sections: {stats: true, steps: true, price: true, offer: true, calculator: true, included: true, documents: true, faq: true, final: true},
  steps: [
    {title: 'ઓનલાઇન રજીસ્ટર', body: 'આ પેજ પર ગામ અથવા તમારા ઘરની વિગત ભરો – ફક્ત 1 મિનિટ.'},
    {title: 'ટીમનો ફોન', body: 'અમારી ટીમ ફોન કરીને કેમ્પની તારીખ અને જગ્યા નક્કી કરશે.'},
    {title: 'ગામમાં કેમ્પ', body: 'કેમ્પમાં જ PM સૂર્ય ઘર અરજી – કાગળિયાંમાં પણ મદદ.'},
    {title: '2–3 દિવસમાં ફિટિંગ', body: 'વીજ કંપનીની મંજૂરી અને ધાબું તૈયાર હોય પછી સોલાર ફિટ.'},
  ],
  priceTitle: '{benchmark} નું સોલાર – તમે ભરો ફક્ત {pay}',
  pricePoints: [
    'રજીસ્ટ્રેશન વખતે {pay} – આ જ તમારો પૂરો હિસ્સો',
    'ઇન્સ્ટોલેશન વખતે સબસિડીની રકમના 2 ચેક ન્યૂ ઇન્ડિયાના નામે',
    'સબસિડી તમારા ખાતામાં આવે પછી જ, તમને જાણ કરીને ચેક જમા',
    'વીજ કંપની ટેકનિકલ મંજૂરી ના આપે તો {pay} પૂરા પરત',
  ],
  priceFootnote: 'SC / ST પરિવાર: {pay_sc} • ગુજરાત GR તા. 22-10-2026 મુજબ • અંતિમ રકમ વીજ કંપની નક્કી કરે',
  offer: {
    badge: 'ગામ માટે ખાસ ઓફર',
    big: '50 = 50',
    title: 'ગામમાં 50 કનેક્શન થાય, તો 50 સોલાર સ્ટ્રીટલાઇટ બિલકુલ મફત*',
    body: 'ગામ કે ગ્રામ પંચાયતને કોઈ ખર્ચ નહીં. સરપંચશ્રી – આખા ગામનો કેમ્પ રજીસ્ટર કરો અને પડોશીઓને સાથે લાવો.',
    terms: '*એક જ ગામમાં ન્યૂ ઇન્ડિયા દ્વારા 50 રૂફટોપ સિસ્ટમ કમિશન થયા પછી, સરપંચ / પંચાયત સાથે નક્કી કરેલી જગ્યાએ. રોકડ કે ડિસ્કાઉન્ટ બદલે નહીં.',
  },
  included: [
    {title: '4 × 545 Wp DCR પેનલ', body: 'Adani / Waaree / Veda / Asot – તમારી પસંદ'},
    {title: '2 kW ઓન-ગ્રિડ ઇન્વર્ટર', body: 'Wi-Fi એપ સાથે • 10 વર્ષ ઉત્પાદક વોરંટી'},
    {title: 'HDGI સ્ટ્રક્ચર', body: 'હોટ-ડિપ ગેલ્વેનાઇઝ્ડ, પવન સામે મજબૂત'},
    {title: 'ACDB / DCDB', body: 'ન્યૂ ઇન્ડિયા બનાવટ'},
    {title: 'કોપર કેબલ, અર્થિંગ, લાઇટનિંગ એરેસ્ટર', body: 'મીટર સુધી 30 મીટર કેબલ સામેલ'},
    {title: 'નેટ મીટર + પોર્ટલ અરજી', body: '5 વર્ષ ફ્રી સર્વિસ • દર 6 મહિને ચેક-અપ'},
  ],
  documents: ['છેલ્લું લાઇટ બિલ', 'આધાર કાર્ડ', 'PAN કાર્ડ', 'કેન્સલ ચેક / પાસબુક', 'મિલકત વેરા બિલ', 'પાસપોર્ટ સાઇઝ ફોટો', 'મોબાઇલ અને ઇમેઇલ'],
  documentsNote: 'લાઇટ બિલ અને બેંક ખાતામાં નામ સરખું હોવું જોઈએ. મીટર બાપુજીના નામે હોય તો પણ કેમ્પમાં મદદ મળશે.',
  faq: [
    {title: 'કેમ્પ માટે કોઈ ફી છે?', body: 'ના, કેમ્પ અને રજીસ્ટ્રેશન મફત છે. પાત્ર પરિવારે સોલાર માટે ફક્ત {pay} (SC/ST {pay_sc}) એક જ વાર ભરવાના.'},
    {title: 'વ્યક્તિગત રજીસ્ટ્રેશન અને ગામના કેમ્પમાં શું ફરક છે?', body: 'ગામનો કેમ્પ સરપંચ / આગેવાન આખા ગામ માટે નોંધાવે છે અને કેમ્પ ગામમાં જ લાગે છે. વ્યક્તિગત રજીસ્ટ્રેશન ફક્ત તમારા ઘર માટે છે – અમારી ટીમ સીધો તમારો સંપર્ક કરશે.'},
    {title: 'મીટર બાપુજીના નામે છે અથવા કાગળિયાં અધૂરાં છે તો?', body: 'ચિંતા ના કરો. કેમ્પમાં આવા કેસ ભેગા કરીને વીજ કચેરી અને બેંક સાથે સુધારા કરાવવામાં મદદ કરીએ છીએ.'},
    {title: 'વધારાનો કોઈ ચાર્જ લાગે?', body: 'ભાવપત્રક મુજબનું બધું કિંમતમાં સામેલ છે. ફક્ત જરૂર પડે તો – મીટર સુધી 30 મીટરથી વધુ કેબલ, ઊંચું સ્ટ્રક્ચર કે ધાબાનું રિપેર – તેનો ચાર્જ લેખિતમાં નક્કી કરીને જ.'},
    {title: 'સબસિડી ક્યારે આવે અને ચેક ક્યારે જમા થાય?', body: 'કમિશનિંગ પછી સબસિડી સીધી તમારા બેંક ખાતામાં આવે છે. તમને જાણ કર્યા પછી જ ન્યૂ ઇન્ડિયા ચેક જમા કરે છે.'},
    {title: 'વીજ કંપની મંજૂરી ના આપે તો?', body: 'વીજ કંપની ટેકનિકલ મંજૂરી ના આપે તો {pay} પૂરા પરત.'},
  ],
  final: {
    title: 'તમારું ગામ હજી લિસ્ટમાં નથી? આજે જ રજીસ્ટર કરો!',
    note: 'કેમ્પ ફક્ત {camps_until} સુધી',
    footnote: 'PM સૂર્ય ઘર રજિસ્ટર્ડ વેન્ડર (PGVCL / DGVCL) • કિંમત અને સબસિડી સરકારી નિયમો મુજબ • *શરતો લાગુ',
  },
  districts: [
    {en: 'Rajkot', gu: 'રાજકોટ'}, {en: 'Jamnagar', gu: 'જામનગર'}, {en: 'Junagadh', gu: 'જૂનાગઢ'}, {en: 'Bhavnagar', gu: 'ભાવનગર'},
    {en: 'Amreli', gu: 'અમરેલી'}, {en: 'Gir Somnath', gu: 'ગીર સોમનાથ'}, {en: 'Porbandar', gu: 'પોરબંદર'}, {en: 'Devbhumi Dwarka', gu: 'દેવભૂમિ દ્વારકા'},
    {en: 'Morbi', gu: 'મોરબી'}, {en: 'Botad', gu: 'બોટાદ'}, {en: 'Surendranagar', gu: 'સુરેન્દ્રનગર'}, {en: 'Kutch', gu: 'કચ્છ'}, {en: 'Other', gu: 'અન્ય'},
  ],
  home: {
    show: true,
    badge: 'હાલમાં ચાલુ • સૌરાષ્ટ્ર સોલાર અભિયાન',
    title: '{benchmark} નું રૂફટોપ સોલાર, ફક્ત {pay} માં',
    body: 'PM સૂર્ય ઘર + ગુજરાત સરકારની નવી ટોપ-અપ સબસિડી સાથે {kw} kW સિસ્ટમ. તમારા ગામમાં મફત સોલાર કેમ્પ – અરજીથી ફિટિંગ, નેટ મીટર અને સબસિડી સુધી બધું ન્યૂ ઇન્ડિયા સોલારની ટીમ કરે છે.',
    points: ['90% સરકારી સબસિડી ({subsidy})', 'SC/ST પરિવાર ફક્ત {pay_sc}', 'ગામમાં 50 કનેક્શન = 50 સ્ટ્રીટલાઇટ મફત*'],
  },
  calculator: {
    ratePerUnit: 6,
    unitsPerKwPerDay: 4.1,
    quickBills: [500, 1000, 1500, 2500, 4000],
    title: 'સોલાર સબસિડી કેલ્ક્યુલેટર',
    highlight: 'સબસિડી કેલ્ક્યુલેટર',
    lead: 'તમારું માસિક લાઇટ બિલ લખો – કેટલી સિસ્ટમ જોઈએ, કિંમત કેટલી, સબસિડી કેટલી મળે અને મહિને કેટલી બચત થાય તે તરત જુઓ.',
    disclaimer: 'આ અંદાજ છે. કિંમત MNRE બેન્ચમાર્ક અને ગુજરાત GR તા. 22-10-2026 મુજબ છે; 2.18 kW થી મોટી સિસ્ટમનો અંતિમ ભાવ સર્વે પછી નક્કી થાય. બચત તમારા વપરાશ, ધાબા અને વીજ દર પર આધારિત છે. સબસિડીની અંતિમ રકમ વીજ કંપની / પોર્ટલ નક્કી કરે.',
  },
  seo: {
    pageTitle: 'સૌરાષ્ટ્ર સોલાર અભિયાન | મફત સોલાર કેમ્પ રજીસ્ટ્રેશન – ફક્ત ₹10,810 | New India Solar',
    pageDescription: 'PM સૂર્ય ઘર + ગુજરાત ટોપ-અપ: 2.18 kW રૂફટોપ સોલાર ફક્ત ₹10,810 (SC/ST ₹5,405). તમારા ગામમાં મફત સોલાર કેમ્પ માટે 1 મિનિટમાં રજીસ્ટર કરો. 50 કનેક્શન = 50 સ્ટ્રીટલાઇટ મફત.',
    calcTitle: 'સોલાર સબસિડી કેલ્ક્યુલેટર – લાઇટ બિલ પ્રમાણે સિસ્ટમ, કિંમત અને બચત | New India Solar',
    calcDescription: 'તમારું માસિક લાઇટ બિલ લખો અને જુઓ કેટલા kW સોલાર જોઈએ, PM સૂર્ય ઘર અને ગુજરાત ટોપ-અપ સબસિડી કેટલી મળે, તમારે કેટલા ભરવાના અને મહિને કેટલી બચત થાય.',
  },
}

export const ABHIYAN_KW = 2.18

// ---- sanitising what comes back from the CMS (it is edited by staff, but treat it as untrusted shape) ----
const str = (v: unknown, fallback: string, max = 600) => (typeof v === 'string' ? v.trim().slice(0, max) : fallback)
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)
const num = (v: unknown, fallback: number, min: number, max: number) => {
  const n = Number(v)
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback
}
const strList = (v: unknown, fallback: string[], maxItems = 20, max = 300) =>
  Array.isArray(v) ? v.map(x => (typeof x === 'string' ? x.trim().slice(0, max) : '')).filter(Boolean).slice(0, maxItems) : fallback
const pairList = (v: unknown, fallback: Pair[], maxItems = 20) =>
  Array.isArray(v)
    ? v.map(x => ({title: str((x as any)?.title, '', 200), body: str((x as any)?.body, '', 800)})).filter(x => x.title).slice(0, maxItems)
    : fallback

export function mergeAbhiyanContent(raw: unknown): AbhiyanContent {
  const d = DEFAULT_ABHIYAN_CONTENT
  const r: any = raw && typeof raw === 'object' ? raw : {}
  const digits = String(r.phone ?? '').replace(/\D/g, '')
  const wa = String(r.whatsapp ?? '').replace(/\D/g, '')
  const districts = Array.isArray(r.districts)
    ? r.districts.map((x: any) => ({en: str(x?.en, '', 40), gu: str(x?.gu, '', 40)})).filter((x: District) => x.en).slice(0, 40)
    : d.districts
  return {
    enabled: bool(r.enabled, d.enabled),
    phone: digits.length >= 10 ? str(r.phone, d.phone, 20) : d.phone,
    whatsapp: wa.length >= 10 && wa.length <= 15 ? wa : d.whatsapp,
    campsUntil: str(r.campsUntil, d.campsUntil, 60),
    hero: {
      eyebrow: str(r.hero?.eyebrow, d.hero.eyebrow, 120),
      title: str(r.hero?.title, d.hero.title, 160) || d.hero.title,
      highlight: str(r.hero?.highlight, d.hero.highlight, 120),
      lead: str(r.hero?.lead, d.hero.lead, 600),
      chips: strList(r.hero?.chips, d.hero.chips, 6, 80),
      priceLabel: str(r.hero?.priceLabel, d.hero.priceLabel, 80),
      priceNote: str(r.hero?.priceNote, d.hero.priceNote, 160),
    },
    form: {
      title: str(r.form?.title, d.form.title, 80) || d.form.title,
      subtitle: str(r.form?.subtitle, d.form.subtitle, 120),
      successTitle: str(r.form?.successTitle, d.form.successTitle, 80) || d.form.successTitle,
      successVillage: str(r.form?.successVillage, d.form.successVillage, 300),
      successHome: str(r.form?.successHome, d.form.successHome, 300),
    },
    sections: Object.fromEntries(Object.entries(d.sections).map(([k, v]) => [k, bool(r.sections?.[k], v)])) as AbhiyanContent['sections'],
    steps: pairList(r.steps, d.steps, 6),
    priceTitle: str(r.priceTitle, d.priceTitle, 160),
    pricePoints: strList(r.pricePoints, d.pricePoints, 8),
    priceFootnote: str(r.priceFootnote, d.priceFootnote, 300),
    offer: {
      badge: str(r.offer?.badge, d.offer.badge, 60),
      big: str(r.offer?.big, d.offer.big, 20),
      title: str(r.offer?.title, d.offer.title, 200),
      body: str(r.offer?.body, d.offer.body, 400),
      terms: str(r.offer?.terms, d.offer.terms, 400),
    },
    included: pairList(r.included, d.included, 12),
    documents: strList(r.documents, d.documents, 16, 120),
    documentsNote: str(r.documentsNote, d.documentsNote, 300),
    faq: pairList(r.faq, d.faq, 16),
    final: {
      title: str(r.final?.title, d.final.title, 160),
      note: str(r.final?.note, d.final.note, 160),
      footnote: str(r.final?.footnote, d.final.footnote, 300),
    },
    districts: districts.length ? districts : d.districts,
    home: {
      show: bool(r.home?.show, d.home.show),
      badge: str(r.home?.badge, d.home.badge, 100),
      title: str(r.home?.title, d.home.title, 160) || d.home.title,
      body: str(r.home?.body, d.home.body, 500),
      points: strList(r.home?.points, d.home.points, 5, 100),
    },
    calculator: {
      ratePerUnit: num(r.calculator?.ratePerUnit, d.calculator.ratePerUnit, 1, 20),
      unitsPerKwPerDay: num(r.calculator?.unitsPerKwPerDay, d.calculator.unitsPerKwPerDay, 2, 6),
      quickBills: Array.isArray(r.calculator?.quickBills)
        ? r.calculator.quickBills.map(Number).filter((n: number) => Number.isFinite(n) && n > 0 && n <= 100000).slice(0, 8)
        : d.calculator.quickBills,
      title: str(r.calculator?.title, d.calculator.title, 120) || d.calculator.title,
      highlight: str(r.calculator?.highlight, d.calculator.highlight, 80),
      lead: str(r.calculator?.lead, d.calculator.lead, 400),
      disclaimer: str(r.calculator?.disclaimer, d.calculator.disclaimer, 800),
    },
    seo: {
      pageTitle: str(r.seo?.pageTitle, d.seo.pageTitle, 160) || d.seo.pageTitle,
      pageDescription: str(r.seo?.pageDescription, d.seo.pageDescription, 320) || d.seo.pageDescription,
      calcTitle: str(r.seo?.calcTitle, d.seo.calcTitle, 160) || d.seo.calcTitle,
      calcDescription: str(r.seo?.calcDescription, d.seo.calcDescription, 320) || d.seo.calcDescription,
    },
  }
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

/** Replace {pay}, {pay_sc}, {benchmark}, {subsidy}, {central}, {state}, {phone}, {kw}, {camps_until}. */
export function abhiyanFiller(c: Pick<AbhiyanContent, 'phone' | 'campsUntil'>) {
  const g = calcSuryaGharSubsidy(ABHIYAN_KW, 'general')
  const sc = calcSuryaGharSubsidy(ABHIYAN_KW, 'sc')
  const values: Record<string, string> = {
    pay: inr(g.householdPays), pay_sc: inr(sc.householdPays), benchmark: inr(g.benchmark), subsidy: inr(g.governmentTotal),
    central: inr(g.central), state: inr(g.state), phone: c.phone, kw: String(ABHIYAN_KW), camps_until: c.campsUntil,
  }
  return (text: string) => text.replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m)
}

export function telHref(phone: string) {
  const d = phone.replace(/\D/g, '')
  return `tel:+${d.length === 10 ? `91${d}` : d}`
}

export function waHref(whatsapp: string, text: string) {
  return `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`
}
