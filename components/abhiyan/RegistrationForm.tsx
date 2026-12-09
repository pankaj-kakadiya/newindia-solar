'use client'

import {FormEvent, useEffect, useRef, useState} from 'react'
import {CheckCircle2, Home, Loader2, MessageCircle, Phone, Users} from 'lucide-react'
import {supabase} from '../../lib/supabase'
import {trackLead} from '../../lib/track'
import {BILL_BANDS, HOMES_BANDS, ROLES} from '../../lib/saurashtra-abhiyan'
import {DEFAULT_ABHIYAN_CONTENT, telHref, waHref, type AbhiyanContent} from '../../lib/abhiyan-content'
import {captureUtm, readUtm, sourceFromUtm} from './tracking'
import s from './abhiyan.module.css'

export type RegType = 'village' | 'home'

type Draft = {name: string; mobile: string; village: string; taluka: string; district: string; role: string; homes: string; bill: string; category: string}
const EMPTY: Draft = {name: '', mobile: '', village: '', taluka: '', district: '', role: 'sarpanch', homes: '', bill: '', category: 'general'}
const DRAFT_KEY = 'nis_abhiyan_draft'

const ERRORS: Record<string, string> = {
  invalid_name: 'કૃપા કરીને પૂરું નામ લખો',
  invalid_mobile: '10 આંકડાનો સાચો મોબાઇલ નંબર લખો',
  invalid_village: 'ગામનું નામ લખો',
  invalid_district: 'જિલ્લો પસંદ કરો',
  consent_required: 'સંપર્ક માટે મંજૂરી જરૂરી છે',
  too_many: 'આ નંબરથી આજે ઘણાં રજીસ્ટ્રેશન થયાં છે. કૃપા કરીને અમને ફોન કરો.',
}

function messageFor(type: RegType, d: Draft, districts: AbhiyanContent['districts'], extra?: {kw?: number; bill?: number}) {
  const guDistrict = (en: string) => districts.find(x => x.en === en)?.gu || en
  const lines = [
    type === 'village' ? 'નમસ્તે, મારે અમારા ગામમાં મફત સોલાર કેમ્પ રજીસ્ટર કરવો છે.' : 'નમસ્તે, મારે મારા ઘર માટે સોલાર રજીસ્ટ્રેશન કરવું છે.',
    `નામ: ${d.name}`,
    `મોબાઇલ: ${d.mobile}`,
    `ગામ: ${d.village}${d.taluka ? `, તા. ${d.taluka}` : ''}`,
    `જિલ્લો: ${guDistrict(d.district)}`,
  ]
  if (type === 'village') {
    lines.push(`હોદ્દો: ${ROLES.find(r => r.key === d.role)?.gu || d.role}`)
    if (d.homes) lines.push(`રસ ધરાવતા ઘર: ${d.homes}`)
  } else {
    if (d.bill) lines.push(`માસિક લાઇટ બિલ: ${d.bill}`)
    if (extra?.bill) lines.push(`લાઇટ બિલ (કેલ્ક્યુલેટર): ₹${extra.bill}`)
    if (extra?.kw) lines.push(`સૂચવેલી સિસ્ટમ: ${extra.kw} kW`)
    lines.push(`કેટેગરી: ${d.category === 'general' ? 'સામાન્ય' : d.category.toUpperCase()}`)
  }
  lines.push('— newindiasolar.com પરથી')
  return lines.join('\n')
}

export default function RegistrationForm({initialType = 'village', kw, bill, id = 'register', content = DEFAULT_ABHIYAN_CONTENT}: {initialType?: RegType; kw?: number; bill?: number; id?: string; content?: AbhiyanContent}) {
  const [type, setType] = useState<RegType>(initialType)
  const [d, setD] = useState<Draft>(EMPTY)
  const [consent, setConsent] = useState(true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<'saved' | 'offline' | null>(null)
  const [serverError, setServerError] = useState('')
  const startedAt = useRef(Date.now())
  const trap = useRef<HTMLInputElement>(null)

  useEffect(() => {
    captureUtm()
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}')
      setD(prev => ({...prev, ...saved}))
    } catch {/* ignore */}
  }, [])

  const set = (key: keyof Draft) => (e: {target: {value: string}}) => {
    const value = key === 'mobile' ? e.target.value.replace(/\D/g, '').slice(-10) : e.target.value
    setD(prev => {
      const next = {...prev, [key]: value}
      try {localStorage.setItem(DRAFT_KEY, JSON.stringify(next))} catch {/* ignore */}
      return next
    })
    if (errors[key]) setErrors(prev => ({...prev, [key]: ''}))
  }

  function validate() {
    const e: Record<string, string> = {}
    if (d.name.trim().length < 2) e.name = ERRORS.invalid_name
    if (!/^[6-9]\d{9}$/.test(d.mobile)) e.mobile = ERRORS.invalid_mobile
    if (!d.village.trim()) e.village = ERRORS.invalid_village
    if (!d.district) e.district = ERRORS.invalid_district
    if (!consent) e.consent = ERRORS.consent_required
    setErrors(e)
    const first = Object.keys(e)[0]
    if (first) document.getElementById(`${id}-${first}`)?.focus()
    return !first
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    if (busy) return
    setServerError('')
    if (!validate()) return
    // Bots fill the hidden field or submit instantly; show success without saving.
    if (trap.current?.value || Date.now() - startedAt.current < 1500) {setDone('saved'); return}
    setBusy(true)
    const utm = readUtm()
    const payload = {
      reg_type: type,
      full_name: d.name.trim(),
      mobile: d.mobile,
      village: d.village.trim(),
      taluka: d.taluka.trim(),
      district: d.district,
      role: type === 'village' ? d.role : null,
      homes_estimate: type === 'village' ? d.homes : null,
      bill_band: type === 'home' ? d.bill : null,
      monthly_bill: bill || null,
      system_kw: kw || null,
      category: type === 'home' ? d.category : 'general',
      consent,
      source: sourceFromUtm(utm),
      utm,
      page: typeof window !== 'undefined' ? window.location.pathname : null,
    }
    try {
      const {error} = await supabase.rpc('submit_campaign_registration', {payload})
      if (error) {
        const code = Object.keys(ERRORS).find(k => error.message?.includes(k))
        if (code && code !== 'too_many') {setErrors({[code.replace('invalid_', '')]: ERRORS[code]}); return}
        if (code === 'too_many') {setServerError(ERRORS.too_many); return}
        throw error
      }
      trackLead(type === 'village' ? 'abhiyan_village_camp' : 'abhiyan_home')
      setDone('saved')
      try {localStorage.removeItem(DRAFT_KEY)} catch {/* ignore */}
    } catch {
      // Database unreachable: the visitor can still send the same details on WhatsApp.
      setDone('offline')
    } finally {
      setBusy(false)
    }
  }

  const wa = waHref(content.whatsapp, messageFor(type, d, content.districts, {kw, bill}))
  const tel = telHref(content.phone)

  if (done) {
    return (
      <div className={s.formCard} id={id} role="status" aria-live="polite">
        <div className={s.done}>
          <CheckCircle2 size={44} aria-hidden="true" />
          {done === 'saved' ? (
            <>
              <h3>{content.form.successTitle}</h3>
              <p>{type === 'village' ? content.form.successVillage : content.form.successHome}</p>
              <a className={s.btnWa} href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /> WhatsApp પર પણ વિગત મોકલો</a>
            </>
          ) : (
            <>
              <h3>છેલ્લું પગલું!</h3>
              <p>નીચેના લીલા બટનથી તમારી વિગત WhatsApp પર મોકલો. અમારી ટીમ તમને જલ્દી ફોન કરશે.</p>
              <a className={s.btnWa} href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /> WhatsApp પર મોકલો</a>
            </>
          )}
          <a className={s.btnGhost} href={tel}><Phone size={17} aria-hidden="true" /> {content.phone}</a>
          <button type="button" className={s.linkBtn} onClick={() => {setDone(null); startedAt.current = Date.now()}}>બીજું રજીસ્ટ્રેશન કરો</button>
        </div>
      </div>
    )
  }

  const err = (k: string) => errors[k] ? <span className={s.err} id={`${id}-${k}-err`}>{errors[k]}</span> : null
  const aria = (k: string) => ({'aria-invalid': !!errors[k] || undefined, 'aria-describedby': errors[k] ? `${id}-${k}-err` : undefined})

  return (
    <div className={s.formCard} id={id}>
      <div className={s.formHead}>
        <h2>{content.form.title}</h2>
        <p>{content.form.subtitle}</p>
      </div>
      <div className={s.toggle} role="group" aria-label="રજીસ્ટ્રેશનનો પ્રકાર">
        <button type="button" aria-pressed={type === 'village'} onClick={() => setType('village')}>
          <Users size={20} aria-hidden="true" /><b>ગામનો કેમ્પ</b><small>સરપંચ / આગેવાન</small>
        </button>
        <button type="button" aria-pressed={type === 'home'} onClick={() => setType('home')}>
          <Home size={20} aria-hidden="true" /><b>વ્યક્તિગત</b><small>ફક્ત મારા ઘર માટે</small>
        </button>
      </div>
      <form onSubmit={submit} noValidate className={s.form}>
        <input ref={trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className={s.trap} />
        <label className={s.field}>
          <span>તમારું પૂરું નામ *</span>
          <input id={`${id}-name`} value={d.name} onChange={set('name')} autoComplete="name" placeholder="દા.ત. રમેશભાઈ પટેલ" maxLength={120} {...aria('name')} />
          {err('name')}
        </label>
        <label className={s.field}>
          <span>મોબાઇલ નંબર (WhatsApp) *</span>
          <input id={`${id}-mobile`} value={d.mobile} onChange={set('mobile')} inputMode="numeric" autoComplete="tel-national" placeholder="10 આંકડાનો નંબર" maxLength={10} {...aria('mobile')} />
          {err('mobile')}
        </label>
        <div className={s.row2}>
          <label className={s.field}>
            <span>ગામ *</span>
            <input id={`${id}-village`} value={d.village} onChange={set('village')} placeholder="ગામનું નામ" maxLength={120} {...aria('village')} />
            {err('village')}
          </label>
          <label className={s.field}>
            <span>તાલુકો</span>
            <input id={`${id}-taluka`} value={d.taluka} onChange={set('taluka')} placeholder="તાલુકો" maxLength={120} />
          </label>
        </div>
        <label className={s.field}>
          <span>જિલ્લો *</span>
          <select id={`${id}-district`} value={d.district} onChange={set('district')} {...aria('district')}>
            <option value="">પસંદ કરો</option>
            {content.districts.map(x => <option key={x.en} value={x.en}>{x.gu}</option>)}
          </select>
          {err('district')}
        </label>
        {type === 'village' ? (
          <div className={s.row2}>
            <label className={s.field}>
              <span>તમે કોણ છો?</span>
              <select value={d.role} onChange={set('role')}>{ROLES.map(r => <option key={r.key} value={r.key}>{r.gu}</option>)}</select>
            </label>
            <label className={s.field}>
              <span>અંદાજે કેટલા ઘર રસ ધરાવે છે?</span>
              <select value={d.homes} onChange={set('homes')}><option value="">પસંદ કરો</option>{HOMES_BANDS.map(h => <option key={h}>{h}</option>)}</select>
            </label>
          </div>
        ) : (
          <div className={s.row2}>
            <label className={s.field}>
              <span>માસિક લાઇટ બિલ</span>
              <select value={d.bill} onChange={set('bill')}><option value="">પસંદ કરો</option>{BILL_BANDS.map(b => <option key={b}>{b}</option>)}</select>
            </label>
            <label className={s.field}>
              <span>પરિવાર કેટેગરી</span>
              <select value={d.category} onChange={set('category')}><option value="general">સામાન્ય</option><option value="sc">SC</option><option value="st">ST</option></select>
            </label>
          </div>
        )}
        {kw ? <p className={s.prefill}>કેલ્ક્યુલેટર મુજબ સૂચવેલી સિસ્ટમ: <b>{kw} kW</b>{bill ? <> • લાઇટ બિલ ₹{bill.toLocaleString('en-IN')}</> : null}</p> : null}
        <label className={s.check}>
          <input id={`${id}-consent`} type="checkbox" checked={consent} onChange={e => {setConsent(e.target.checked); if (errors.consent) setErrors(p => ({...p, consent: ''}))}} {...aria('consent')} />
          <span>ન્યૂ ઇન્ડિયા સોલાર મને કેમ્પ અને સોલાર વિશે ફોન / WhatsApp કરી શકે.</span>
        </label>
        {err('consent')}
        {serverError && <p className={s.serverErr} role="alert">{serverError}</p>}
        <button className={s.btnPrimary} disabled={busy}>
          {busy ? <><Loader2 size={18} className={s.spin} aria-hidden="true" /> મોકલી રહ્યા છીએ…</> : '✅ રજીસ્ટર કરો'}
        </button>
        <p className={s.orCall}>અથવા સીધો ફોન કરો: <a href={tel}>{content.phone}</a></p>
      </form>
    </div>
  )
}
