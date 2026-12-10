'use client'

import {FormEvent, useEffect, useRef, useState} from 'react'
import {Home, Loader2, Phone, Users} from 'lucide-react'
import {supabase} from '../../lib/supabase'
import {trackLead} from '../../lib/track'
import {BILL_BANDS, HOMES_BANDS, ROLES} from '../../lib/saurashtra-abhiyan'
import {calcSuryaGharSubsidy, type HouseholdCategory} from '../../lib/surya-ghar-campaign'
import {DEFAULT_ABHIYAN_CONTENT, telHref, waHref, type AbhiyanContent} from '../../lib/abhiyan-content'
import {captureUtm, readUtm, sourceFromUtm} from './tracking'
import VillagePicker, {EMPTY_PLACE, type PlaceValue} from './VillagePicker'
import SuccessDialog from './SuccessDialog'
import s from './abhiyan.module.css'

export type RegType = 'village' | 'home'

type Draft = {name: string; mobile: string; role: string; homes: string; bill: string; category: string; kw: string; place: PlaceValue}
const EMPTY: Draft = {name: '', mobile: '', role: 'sarpanch', homes: '', bill: '', category: 'general', kw: '2.18', place: EMPTY_PLACE}

/** Sizes a home can apply for. 2.18 kW gets the Gujarat top-up (pay 10%); above it only the central subsidy (max ₹78,000). */
export const SYSTEM_SIZES = [2.18, 3, 4, 5, 6, 8, 10]
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
function sizeLabel(kw: number, category: string) {
  const est = calcSuryaGharSubsidy(kw, (category as HouseholdCategory) || 'general')
  return kw === 2.18 ? `2.18 kW અભિયાન – ભરો ${inr(est.householdPays)}` : `${kw} kW – ભરો આશરે ${inr(est.householdPays)}`
}
const DRAFT_KEY = 'nis_abhiyan_draft_v2'

const ERRORS: Record<string, string> = {
  invalid_name: 'કૃપા કરીને પૂરું નામ લખો',
  invalid_mobile: '10 આંકડાનો સાચો મોબાઇલ નંબર લખો',
  invalid_district: 'જિલ્લો પસંદ કરો',
  invalid_taluka: 'તાલુકો પસંદ કરો',
  invalid_village: 'ગામ પસંદ કરો અથવા નામ લખો',
  consent_required: 'સંપર્ક માટે મંજૂરી જરૂરી છે',
  too_many: 'આ નંબરથી આજે ઘણાં રજીસ્ટ્રેશન થયાં છે. કૃપા કરીને અમને ફોન કરો.',
}

export type Registered = {type: RegType; ref: string; name: string; village: string; saved: boolean; whatsappText: string}

const villageName = (p: PlaceValue) => p.village?.gu || p.village?.en || p.customVillage
const villageEn = (p: PlaceValue) => p.village?.en || p.customVillage

function messageFor(type: RegType, d: Draft, extra?: {bill?: number}) {
  const p = d.place
  const lines = [
    type === 'village' ? 'નમસ્તે, મારે અમારા ગામમાં મફત સોલાર કેમ્પ રજીસ્ટર કરવો છે.' : 'નમસ્તે, મારે મારા ઘર માટે સોલાર રજીસ્ટ્રેશન કરવું છે.',
    `નામ: ${d.name}`,
    `મોબાઇલ: ${d.mobile}`,
    `ગામ: ${villageName(p)}${p.taluka ? `, તા. ${p.taluka.gu}` : ''}`,
    `જિલ્લો: ${p.district?.gu || ''}`,
  ]
  if (type === 'village') {
    lines.push(`હોદ્દો: ${ROLES.find(r => r.key === d.role)?.gu || d.role}`)
    if (d.homes) lines.push(`રસ ધરાવતા ઘર: ${d.homes}`)
  } else {
    if (d.bill) lines.push(`માસિક લાઇટ બિલ: ${d.bill}`)
    if (extra?.bill) lines.push(`લાઇટ બિલ (કેલ્ક્યુલેટર): ₹${extra.bill}`)
    lines.push(`સિસ્ટમ: ${d.kw ? `${d.kw} kW` : 'ખબર નથી – સલાહ આપો'}`)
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
  const [done, setDone] = useState<Registered | null>(null)
  const [serverError, setServerError] = useState('')
  const startedAt = useRef(Date.now())
  const trap = useRef<HTMLInputElement>(null)
  const tel = telHref(content.phone)

  useEffect(() => {
    captureUtm()
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}')
      setD(prev => ({...prev, ...saved, ...(kw ? {kw: String(kw)} : {}), place: {...EMPTY_PLACE, ...(saved.place || {})}}))
    } catch {/* ignore */}
  }, [])
  // The calculator passes the size the visitor chose; keep the form in step when they pick another.
  useEffect(() => {if (kw) setD(prev => ({...prev, kw: String(kw)}))}, [kw])

  const save = (next: Draft) => {try {localStorage.setItem(DRAFT_KEY, JSON.stringify(next))} catch {/* ignore */}}
  const set = (key: Exclude<keyof Draft, 'place'>) => (e: {target: {value: string}}) => {
    const value = key === 'mobile' ? e.target.value.replace(/\D/g, '').slice(-10) : e.target.value
    setD(prev => {const next = {...prev, [key]: value}; save(next); return next})
    if (errors[key]) setErrors(prev => ({...prev, [key]: ''}))
  }
  const setPlace = (place: PlaceValue) => {
    setD(prev => {const next = {...prev, place}; save(next); return next})
    setErrors(prev => ({...prev, district: '', taluka: '', village: ''}))
  }

  function validate() {
    const e: Record<string, string> = {}
    if (d.name.trim().length < 2) e.name = ERRORS.invalid_name
    if (!/^[6-9]\d{9}$/.test(d.mobile)) e.mobile = ERRORS.invalid_mobile
    if (!d.place.district) e.district = ERRORS.invalid_district
    else if (!d.place.taluka) e.taluka = ERRORS.invalid_taluka
    else if (!d.place.village && d.place.customVillage.trim().length < 2) e.village = ERRORS.invalid_village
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
    const whatsappText = messageFor(type, d, {bill})
    const base = {type, name: d.name.trim(), village: villageName(d.place), whatsappText}
    // Bots fill the hidden field or submit instantly; show success without saving.
    if (trap.current?.value || Date.now() - startedAt.current < 1500) {setDone({...base, ref: '', saved: true}); return}
    setBusy(true)
    const utm = readUtm()
    const p = d.place
    const payload = {
      reg_type: type,
      full_name: d.name.trim(),
      mobile: d.mobile,
      village: villageEn(p).trim(),
      village_gu: p.village?.gu || null,
      village_code: p.village?.c || null,
      village_custom: !p.village,
      taluka: p.taluka?.en || '',
      taluka_code: p.taluka?.c || null,
      district: p.district?.en || '',
      district_code: p.district?.c || null,
      role: type === 'village' ? d.role : null,
      homes_estimate: type === 'village' ? d.homes : null,
      bill_band: type === 'home' ? d.bill : null,
      monthly_bill: bill || null,
      system_kw: type === 'home' && Number(d.kw) > 0 ? Number(d.kw) : null,
      category: type === 'home' ? d.category : 'general',
      consent,
      source: sourceFromUtm(utm),
      utm,
      page: typeof window !== 'undefined' ? window.location.pathname : null,
    }
    try {
      const {data, error} = await supabase.rpc('submit_campaign_registration', {payload})
      if (error) {
        const code = Object.keys(ERRORS).find(k => error.message?.includes(k))
        if (code === 'too_many') {setServerError(ERRORS.too_many); return}
        if (code) {setErrors({[code.replace('invalid_', '')]: ERRORS[code]}); return}
        throw error
      }
      const regId = String((data as any)?.id || '')
      trackLead(type === 'village' ? 'abhiyan_village_camp' : Number(d.kw) > 2.18 ? 'abhiyan_home_3kw_plus' : 'abhiyan_home')
      setDone({...base, ref: regId ? `NIS-${regId.replace(/-/g, '').slice(0, 6).toUpperCase()}` : '', saved: true})
      try {localStorage.removeItem(DRAFT_KEY)} catch {/* ignore */}
      setD(EMPTY)
    } catch {
      // Database unreachable: the visitor sends the same details on WhatsApp from the dialog.
      setDone({...base, ref: '', saved: false})
    } finally {
      setBusy(false)
    }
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
          <Home size={20} aria-hidden="true" /><b>વ્યક્તિગત</b><small>મારું ઘર • 2.18 થી 10 kW</small>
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
        <VillagePicker id={id} value={d.place} onChange={setPlace} errors={{district: errors.district, taluka: errors.taluka, village: errors.village}} />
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
        {type === 'home' && (() => {
          const sizes = [...new Set([...SYSTEM_SIZES, ...(kw ? [kw] : [])])].sort((a, b) => a - b)
          const chosen = Number(d.kw)
          const est = chosen > 0 ? calcSuryaGharSubsidy(chosen, (d.category as HouseholdCategory) || 'general') : null
          return (
            <div className={s.sizeBox}>
              <label className={s.field}>
                <span>કઈ સિસ્ટમ જોઈએ છે?</span>
                <select id={`${id}-kw`} value={d.kw} onChange={set('kw')}>
                  {sizes.map(k => <option key={k} value={String(k)}>{sizeLabel(k, d.category)}</option>)}
                  <option value="">ખબર નથી – સર્વે પછી સલાહ આપો</option>
                </select>
              </label>
              {est ? (
                <p className={est.stateEligible ? s.prefill : s.sizeNote}>
                  {est.stateEligible
                    ? <>સિસ્ટમ {inr(est.benchmark)} • સરકારી સબસિડી {inr(est.governmentTotal)} • <b>તમે ભરો {inr(est.householdPays)}</b></>
                    : <>{chosen} kW: સિસ્ટમ આશરે {inr(est.benchmark)} • કેન્દ્ર સબસિડી {inr(est.central)} • <b>તમે ભરો આશરે {inr(est.householdPays)}</b>. 2.18 kW થી મોટી સિસ્ટમમાં ગુજરાત ટોપ-અપ મળતું નથી; અંતિમ ભાવ સર્વે પછી.</>}
                </p>
              ) : <p className={s.sizeNote}>અમારી ટીમ તમારું લાઇટ બિલ જોઈને યોગ્ય સિસ્ટમ સૂચવશે.</p>}
              {bill ? <p className={s.hintSmall}>કેલ્ક્યુલેટર: લાઇટ બિલ ₹{bill.toLocaleString('en-IN')}{kw ? ` → સૂચવેલી ${kw} kW` : ''}</p> : null}
            </div>
          )
        })()}
        <label className={s.check}>
          <input id={`${id}-consent`} type="checkbox" checked={consent} onChange={e => {setConsent(e.target.checked); if (errors.consent) setErrors(p => ({...p, consent: ''}))}} {...aria('consent')} />
          <span>ન્યૂ ઇન્ડિયા સોલાર મને કેમ્પ અને સોલાર વિશે ફોન / WhatsApp કરી શકે.</span>
        </label>
        {err('consent')}
        {serverError && <p className={s.serverErr} role="alert">{serverError}</p>}
        <button className={s.btnPrimary} disabled={busy}>
          {busy ? <><Loader2 size={18} className={s.spin} aria-hidden="true" /> મોકલી રહ્યા છીએ…</> : '✅ રજીસ્ટર કરો'}
        </button>
        <p className={s.orCall}>અથવા સીધો ફોન કરો: <a href={tel}><Phone size={14} aria-hidden="true" /> {content.phone}</a></p>
      </form>
      {done && <SuccessDialog result={done} content={content} whatsappToTeam={waHref(content.whatsapp, done.whatsappText)} onClose={() => {setDone(null); startedAt.current = Date.now()}} />}
    </div>
  )
}
