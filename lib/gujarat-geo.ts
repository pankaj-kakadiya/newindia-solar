// Gujarat districts → talukas → villages for public forms (LGD directory, 19,201 villages).
// Data lives in /public/geo: gujarat-index.json (districts + talukas, English + Gujarati) and
// /geo/d/<districtCode>.json (villages per taluka: [lgdCode, English, Gujarati?]).
// Most villages have no official Gujarati name, so search also matches Gujarati typing against
// the English name by sound: "ખાંભા" finds "Khambha", "સાવરકુંડલા" finds "Savar Kundla".

export type GeoTaluka = {c: string; en: string; gu: string; n: number}
export type GeoDistrict = {c: string; en: string; gu: string; s: boolean; t: GeoTaluka[]}
export type GeoIndex = {source: string; villages: number; districts: GeoDistrict[]}
export type GeoVillage = {c: string; en: string; gu?: string}

let indexPromise: Promise<GeoIndex> | null = null
const districtCache = new Map<string, Promise<Record<string, [string, string, string?][]>>>()

export function loadGeoIndex() {
  if (!indexPromise) indexPromise = fetch('/geo/gujarat-index.json').then(r => {if (!r.ok) throw new Error('geo'); return r.json()}).catch(e => {indexPromise = null; throw e})
  return indexPromise
}

export async function loadVillages(districtCode: string, talukaCode: string): Promise<GeoVillage[]> {
  if (!/^\d{1,6}$/.test(districtCode)) return []
  let p = districtCache.get(districtCode)
  if (!p) {
    p = fetch(`/geo/d/${districtCode}.json`).then(r => {if (!r.ok) throw new Error('geo'); return r.json()})
    p.catch(() => districtCache.delete(districtCode))
    districtCache.set(districtCode, p)
  }
  const data = await p
  return (data[talukaCode] || []).map(([c, en, gu]) => ({c, en, gu}))
}

// ---------- bilingual phonetic matching ----------
const CONS: Record<string, string> = {
  'ક': 'k', 'ખ': 'kh', 'ગ': 'g', 'ઘ': 'gh', 'ઙ': 'n', 'ચ': 'ch', 'છ': 'chh', 'જ': 'j', 'ઝ': 'jh', 'ઞ': 'n',
  'ટ': 't', 'ઠ': 'th', 'ડ': 'd', 'ઢ': 'dh', 'ણ': 'n', 'ત': 't', 'થ': 'th', 'દ': 'd', 'ધ': 'dh', 'ન': 'n',
  'પ': 'p', 'ફ': 'ph', 'બ': 'b', 'ભ': 'bh', 'મ': 'm', 'ય': 'y', 'ર': 'r', 'લ': 'l', 'ળ': 'l', 'વ': 'v',
  'શ': 'sh', 'ષ': 'sh', 'સ': 's', 'હ': 'h',
}
const VOW: Record<string, string> = {'અ': 'a', 'આ': 'a', 'ઇ': 'i', 'ઈ': 'i', 'ઉ': 'u', 'ઊ': 'u', 'ઋ': 'ru', 'એ': 'e', 'ઐ': 'ai', 'ઓ': 'o', 'ઔ': 'au', 'ઍ': 'e', 'ઑ': 'o'}
const SIGN: Record<string, string> = {'ા': 'a', 'િ': 'i', 'ી': 'i', 'ુ': 'u', 'ૂ': 'u', 'ૃ': 'ru', 'ે': 'e', 'ૈ': 'ai', 'ો': 'o', 'ૌ': 'au', 'ૅ': 'e', 'ૉ': 'o'}

/** Gujarati script → rough Latin spelling ("જૂનાગઢ" → "junagadh"). */
export function gujaratiToLatin(text: string) {
  let out = ''
  const chars = [...text.normalize('NFC')]
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (CONS[ch]) {
      out += CONS[ch]
      const next = chars[i + 1]
      if (next === '્') {i++; continue}
      if (next && SIGN[next]) continue
      out += 'a'
    } else if (SIGN[ch]) out += SIGN[ch]
    else if (VOW[ch]) out += VOW[ch]
    else if (ch === 'ં' || ch === 'ઁ') out += 'n'
    else if (ch === '્' || ch === '઼' || ch === 'ઃ') continue
    else if (ch >= '૦' && ch <= '૯') out += String(ch.charCodeAt(0) - 0x0ae6)
    else out += ch
  }
  return out
}

/** Sound key that ignores vowels, aspiration and dental/retroflex differences. */
export function soundKey(text: string) {
  let s = gujaratiToLatin(text).toLowerCase()
  s = s.replace(/[^a-z0-9]/g, '')
    .replace(/ph/g, 'f').replace(/chh|ch|c/g, 'c').replace(/sh|z(?=h)/g, 's').replace(/z/g, 'j').replace(/w/g, 'v').replace(/q/g, 'k').replace(/x/g, 'ks')
    .replace(/([kgcjtdpb])h/g, '$1').replace(/h/g, '')
    .replace(/n(?=[bpm])/g, 'm')
  const first = s[0] || ''
  const rest = s.slice(1).replace(/[aeiouy]/g, '')
  return (first + rest).replace(/[aeiouy]/g, m => (m === first ? m : '')).replace(/(.)\1+/g, '$1')
}

const plain = (s: string) => s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '')

/** Vowel-keeping spelling for prefix matching while the person is still typing ("ભા" → "ba"). */
function softWords(text: string) {
  return gujaratiToLatin(text).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(w => w
    .replace(/ph/g, 'f').replace(/chh|ch/g, 'c').replace(/sh/g, 's').replace(/z/g, 'j').replace(/w/g, 'v')
    .replace(/([kgcjtdpb])h/g, '$1').replace(/ee|ii/g, 'i').replace(/oo|uu/g, 'u').replace(/aa/g, 'a').replace(/y/g, 'i')
    .replace(/n(?=[bpm])/g, 'm'))
}
const isGujarati = (s: string) => /[\u0A80-\u0AFF]/.test(s)

export type Searchable = {en: string; gu?: string}

/** Rank items for a query typed in English or Gujarati. Empty query keeps the original order. */
export function searchPlaces<T extends Searchable>(items: T[], query: string, limit = 60): T[] {
  const q = query.trim()
  if (!q) return items.slice(0, limit)
  const qp = plain(q), qk = soundKey(q)
  // Typed Gujarati drops its last inherent "a" so "ભા"/"નાન" can still be the start of a longer name.
  const qs = softWords(q).map((w, i, all) => (isGujarati(q) && i === all.length - 1 ? w.replace(/a$/, '') : w)).filter(Boolean)
  const scored: [number, T][] = []
  for (const item of items) {
    const en = plain(item.en), gu = item.gu ? plain(item.gu) : ''
    let score = 0
    if (en.startsWith(qp) || (gu && gu.startsWith(qp))) score = 100
    else if (en.includes(qp) || (gu && gu.includes(qp))) score = 80
    else {
      const words = softWords(item.en)
      const joined = words.join('')
      if (qs.length && joined.startsWith(qs.join(''))) score = 70
      else if (qs.length === 1 && words.some(w => w.startsWith(qs[0]))) score = 55
      else if (qk.length >= 2) {
        const k = soundKey(item.en)
        if (k.startsWith(qk)) score = 60
        else if (k.includes(qk)) score = 40
      }
    }
    if (score) scored.push([score - Math.min(item.en.length, 30) / 100, item])
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => x[1])
}

export const placeLabel = (p: Searchable) => (p.gu && p.gu !== p.en ? `${p.gu} (${p.en})` : p.en)
