// Household documents for the PM Surya Ghar campaign: what to collect, and how complete a file is.

export type DocType =
  | 'light_bill' | 'aadhaar' | 'bank_proof' | 'photo' | 'roof_photo' | 'property_proof' | 'caste_certificate'
  | 'site_survey' | 'panels_installed' | 'inverter' | 'net_meter' | 'earthing' | 'customer_with_system' | 'other'

export type DocGroup = 'registration' | 'installation' | 'other'

export type DocDef = {key: DocType; label: string; gu: string; group: DocGroup; hint: string}

export const DOC_TYPES: DocDef[] = [
  {key: 'light_bill', label: 'Latest light bill', gu: 'તાજું લાઇટ બિલ', group: 'registration', hint: 'Shows consumer number and name'},
  {key: 'aadhaar', label: 'Aadhaar card', gu: 'આધાર કાર્ડ', group: 'registration', hint: 'Front and back; name must match the bill or be a family member'},
  {key: 'bank_proof', label: 'Bank passbook / cancelled cheque', gu: 'બેંક પાસબુક / કેન્સલ ચેક', group: 'registration', hint: 'Account for the subsidy (same person as the application)'},
  {key: 'photo', label: 'Passport photo', gu: 'પાસપોર્ટ ફોટો', group: 'registration', hint: 'Clear face photo'},
  {key: 'roof_photo', label: 'Roof photo', gu: 'છાપરાનો ફોટો', group: 'registration', hint: 'Whole roof, shade-free area visible'},
  {key: 'property_proof', label: 'Property / tax bill', gu: 'મિલકત વેરા બિલ / માલિકીનો પુરાવો', group: 'registration', hint: 'Panchayat tax bill or ownership proof'},
  {key: 'caste_certificate', label: 'SC/ST certificate', gu: 'જાતિનો દાખલો (SC/ST)', group: 'registration', hint: 'Needed only for SC/ST households (5% share)'},
  {key: 'site_survey', label: 'Site survey photo', gu: 'સાઇટ સર્વે ફોટો', group: 'installation', hint: 'Roof with measurements / structure layout'},
  {key: 'panels_installed', label: 'Panels installed', gu: 'લાગેલી પેનલ', group: 'installation', hint: 'Full array with structure'},
  {key: 'inverter', label: 'Inverter photo', gu: 'ઇન્વર્ટર ફોટો', group: 'installation', hint: 'Inverter with serial number visible'},
  {key: 'net_meter', label: 'Net meter photo', gu: 'નેટ મીટર ફોટો', group: 'installation', hint: 'Net meter after installation'},
  {key: 'earthing', label: 'Earthing & LA', gu: 'અર્થિંગ અને LA', group: 'installation', hint: 'Earthing pits and lightning arrester'},
  {key: 'customer_with_system', label: 'Customer with system', gu: 'ગ્રાહક સાથે સિસ્ટમ', group: 'installation', hint: 'Geo-tagged photo for the subsidy claim'},
  {key: 'other', label: 'Other document', gu: 'અન્ય દસ્તાવેજ', group: 'other', hint: 'Anything else'},
]

export const docDef = (key: string) => DOC_TYPES.find(d => d.key === key)
export const docLabel = (key: string) => docDef(key)?.label || key

type LeadLike = {category?: string | null; stage?: string | null}
type DocRow = {doc_type: string; status?: string | null}

const INSTALL_STAGES = ['installed', 'commissioned', 'subsidy_received']

/** Documents a household must have for portal registration (SC/ST also need the certificate). */
export function requiredRegistrationDocs(lead: LeadLike): DocType[] {
  const base: DocType[] = ['light_bill', 'aadhaar', 'bank_proof', 'photo', 'roof_photo', 'property_proof']
  return lead.category === 'sc' || lead.category === 'st' ? [...base, 'caste_certificate'] : base
}

/** Installation proof photos, expected once the system is installed. */
export function requiredInstallationDocs(lead: LeadLike): DocType[] {
  return INSTALL_STAGES.includes(lead.stage || '') ? ['panels_installed', 'inverter', 'net_meter', 'earthing', 'customer_with_system'] : []
}

export type DocSummary = {
  required: DocType[]
  have: DocType[]
  missing: DocType[]
  rejected: DocType[]
  verified: number
  complete: boolean
  installMissing: DocType[]
  state: 'none' | 'partial' | 'complete'
}

/** How complete a household's documents are. A rejected document counts as missing. */
export function docSummary(lead: LeadLike, docs: DocRow[]): DocSummary {
  const ok = new Set(docs.filter(d => d.status !== 'rejected').map(d => d.doc_type))
  const rejected = [...new Set(docs.filter(d => d.status === 'rejected').map(d => d.doc_type))].filter(t => !ok.has(t)) as DocType[]
  const required = requiredRegistrationDocs(lead)
  const have = required.filter(t => ok.has(t))
  const missing = required.filter(t => !ok.has(t))
  const installMissing = requiredInstallationDocs(lead).filter(t => !ok.has(t))
  return {
    required, have, missing, rejected,
    verified: docs.filter(d => d.status === 'verified').length,
    complete: missing.length === 0,
    installMissing,
    state: have.length === 0 ? 'none' : missing.length ? 'partial' : 'complete',
  }
}

/** Group a flat list of document rows by household. */
export function docsByLead<T extends {lead_id: string}>(rows: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const r of rows) { const list = m.get(r.lead_id); if (list) list.push(r); else m.set(r.lead_id, [r]) }
  return m
}

const EXT: Record<string, string> = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf'}
export const ALLOWED_DOC_MIME = Object.keys(EXT)
export const MAX_DOC_BYTES = 15 * 1024 * 1024

/** Storage path for a new file: <lead_id>/<doc_type>-<random>.<ext>. */
export function docPath(leadId: string, docType: string, mime: string, random: string) {
  return `${leadId}/${docType}-${random}.${EXT[mime] || 'bin'}`
}
