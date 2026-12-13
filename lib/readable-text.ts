/**
 * Product copy typed in ALL CAPS is hard to read and looks like shouting.
 * readableText() turns mostly-uppercase text into sentence case, keeps the
 * technical abbreviations buyers expect (ACDB, MCB, SPD, kW…) and fixes a few
 * common catalogue typos. Normal mixed-case text is returned unchanged.
 */
const KEEP_UPPER = new Set([
  'AC', 'DC', 'ACDB', 'DCDB', 'SPD', 'MCB', 'MCCB', 'RCCB', 'ELCB', 'MPPT', 'IP', 'IP65', 'IP66', 'IP67',
  'PV', 'GST', 'BIS', 'ISI', 'IEC', 'UV', 'PVC', 'FRP', 'ABS', 'DB', 'EPC', 'BOQ', 'BOM', 'RFQ', 'SKU',
  'MOQ', 'LED', 'PM', 'SC', 'ST', 'NIS', 'II', 'III', 'TPN', 'DP', 'SP', 'FP', 'MC4', 'SS', 'GI', 'CRCA',
])
const BRANDS: Record<string, string> = {
  schutz: 'Schutz', siemens: 'Siemens', havells: 'Havells', empower: 'Empower', fonix: 'Fonix', sibass: 'Sibass',
  orbit: 'Orbit', finder: 'Finder', sighter: 'Sighter', winsurge: 'Winsurge', tally: 'Tally', polycab: 'Polycab',
  schneider: 'Schneider', legrand: 'Legrand', lk: 'L&K', abb: 'ABB', eco: 'Eco', pro: 'Pro',
}
const FIXES: [RegExp, string][] = [
  [/\bshingle phase\b/gi, 'single phase'],
  [/\b(\d+)\s*in\s*(\d+)\s*out\b/gi, '$1 in $2 out'],
  [/\b(\d+)\s*in(\d+)\s*out\b/gi, '$1 in $2 out'],
  [/,(?=\S)/g, ', '],
  [/\b(\d+(?:\.\d+)?)\s*kw\b/gi, '$1 kW'],
  [/\bkw\b/gi, 'kW'],
]

export function isShouting(text: string) {
  const letters = text.replace(/[^A-Za-z]/g, '')
  if (letters.length < 20) return false
  const upper = letters.replace(/[^A-Z]/g, '').length
  return upper / letters.length > 0.7
}

export function readableText(value?: string | null): string {
  const text = String(value ?? '').trim()
  if (!text) return ''
  let out = text
  if (isShouting(text)) {
    out = text.toLowerCase().replace(/[A-Za-z0-9]+/g, word => {
      const up = word.toUpperCase()
      if (KEEP_UPPER.has(up) || /^[a-z]\d+$/i.test(word)) return up
      return BRANDS[word] ?? word
    })
    // Capitalise the first letter of each sentence.
    out = out.replace(/(^|[.!?]\s+)([a-z])/g, (_, lead, ch) => lead + ch.toUpperCase())
    out = out.replace(/\bnew india solar\b/gi, 'New India Solar')
  }
  for (const [pattern, replacement] of FIXES) out = out.replace(pattern, replacement)
  return out.replace(/\s{2,}/g, ' ').trim()
}

/** Cut text at a word boundary so it fits a search-result snippet. */
export function clampText(value: string, max: number) {
  const text = value.replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[,;:\-–|]+$/, '').trimEnd()}…`
}
