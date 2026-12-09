'use client'

import {useEffect, useMemo, useRef, useState} from 'react'
import {Check, ChevronDown, Loader2, MapPin, PencilLine, Search, X} from 'lucide-react'
import {loadGeoIndex, loadVillages, placeLabel, searchPlaces, type GeoDistrict, type GeoTaluka, type GeoVillage} from '../../lib/gujarat-geo'
import s from './abhiyan.module.css'

export type PlaceValue = {
  district: {c: string; en: string; gu: string} | null
  taluka: {c: string; en: string; gu: string} | null
  village: {c: string; en: string; gu?: string} | null
  /** Typed by the person when their village is not in the list. */
  customVillage: string
}
export const EMPTY_PLACE: PlaceValue = {district: null, taluka: null, village: null, customVillage: ''}

type Option = {key: string; en: string; gu?: string; sub?: string; group?: string}

/** Searchable list in a bottom sheet (phone) / dialog (desktop). Search works in English and Gujarati. */
function Picker({id, label, placeholder, value, options, disabled, loading, onPick, onCustom, customLabel, invalid, describedBy}: {
  id: string; label: string; placeholder: string; value: string; options: Option[]; disabled?: boolean; loading?: boolean
  onPick: (key: string) => void; onCustom?: (text: string) => void; customLabel?: string; invalid?: boolean; describedBy?: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [custom, setCustom] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const results = useMemo(() => searchPlaces(options, q, q ? 80 : 500), [options, q])

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => input.current?.focus(), 30)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {if (e.key === 'Escape') setOpen(false)}
    window.addEventListener('keydown', onKey)
    return () => {window.clearTimeout(t); document.body.style.overflow = prev; window.removeEventListener('keydown', onKey)}
  }, [open])

  const close = () => {setOpen(false); setQ(''); setCustom(null)}
  let lastGroup = ''

  return (
    <div className={s.field}>
      <span id={`${id}-label`}>{label}</span>
      <button type="button" id={id} className={`${s.pickBtn} ${value ? '' : s.pickEmpty}`} disabled={disabled} aria-haspopup="dialog" aria-labelledby={`${id}-label ${id}`} aria-invalid={invalid || undefined} aria-describedby={describedBy} onClick={() => setOpen(true)}>
        <span>{value || placeholder}</span>
        {loading ? <Loader2 size={18} className={s.spin} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
      </button>
      {open && (
        <div className={s.sheetBackdrop} role="presentation" onClick={close}>
          <div className={s.sheet} role="dialog" aria-modal="true" aria-label={label} onClick={e => e.stopPropagation()}>
            <div className={s.sheetHead}>
              <b>{label.replace(' *', '')}</b>
              <button type="button" className={s.sheetClose} aria-label="બંધ કરો" onClick={close}><X size={20} /></button>
            </div>
            {custom === null ? (
              <>
                <label className={s.sheetSearch}>
                  <Search size={18} aria-hidden="true" />
                  <input ref={input} value={q} onChange={e => setQ(e.target.value)} placeholder="ગુજરાતી કે English માં શોધો…" aria-label="શોધો" autoComplete="off" enterKeyHint="search" />
                  {q && <button type="button" aria-label="સાફ કરો" onClick={() => setQ('')}><X size={16} /></button>}
                </label>
                <ul className={s.sheetList} role="listbox" aria-label={label}>
                  {loading && <li className={s.sheetInfo}><Loader2 size={16} className={s.spin} /> લોડ થઈ રહ્યું છે…</li>}
                  {!loading && !results.length && <li className={s.sheetInfo}>“{q}” મળ્યું નહીં. જોડણી બદલીને શોધો{onCustom ? ' અથવા નીચે નામ લખો.' : '.'}</li>}
                  {results.map(o => {
                    const heading = !q && o.group && o.group !== lastGroup ? o.group : ''
                    if (heading) lastGroup = o.group || ''
                    return [
                      heading ? <li key={`g-${heading}`} className={s.sheetGroup} role="presentation">{heading}</li> : null,
                      <li key={o.key} role="option" aria-selected={false}>
                        <button type="button" onClick={() => {onPick(o.key); close()}}>
                          <span><b>{o.gu || o.en}</b>{o.gu && o.gu !== o.en && <small>{o.en}</small>}</span>
                          {o.sub && <em>{o.sub}</em>}
                        </button>
                      </li>,
                    ]
                  })}
                </ul>
                {onCustom && (
                  <button type="button" className={s.sheetCustom} onClick={() => setCustom(q)}>
                    <PencilLine size={18} aria-hidden="true" /> {customLabel || 'લિસ્ટમાં નથી? નામ લખો'}
                  </button>
                )}
              </>
            ) : (
              <form className={s.sheetCustomForm} onSubmit={e => {e.preventDefault(); if (custom.trim().length >= 2) {onCustom?.(custom.trim()); close()}}}>
                <label className={s.field}>
                  <span>તમારા ગામનું નામ લખો</span>
                  <input autoFocus value={custom} maxLength={120} onChange={e => setCustom(e.target.value)} placeholder="દા.ત. મોટા ભંડારીયા" />
                </label>
                <div className={s.sheetCustomActions}>
                  <button type="button" className={s.btnGhost} onClick={() => setCustom(null)}>પાછા લિસ્ટમાં</button>
                  <button className={s.btnPrimary} disabled={custom.trim().length < 2}><Check size={18} aria-hidden="true" /> આ નામ રાખો</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/** District → taluka → village (all 19,201 Gujarat villages, LGD). Saurashtra districts are listed first. */
export default function VillagePicker({id, value, onChange, errors}: {id: string; value: PlaceValue; onChange: (v: PlaceValue) => void; errors?: {district?: string; taluka?: string; village?: string}}) {
  const [districts, setDistricts] = useState<GeoDistrict[]>([])
  const [villages, setVillages] = useState<GeoVillage[]>([])
  const [loadingIdx, setLoadingIdx] = useState(true)
  const [loadingVil, setLoadingVil] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    loadGeoIndex().then(i => setDistricts(i.districts)).catch(() => setFailed(true)).finally(() => setLoadingIdx(false))
  }, [])

  useEffect(() => {
    if (!value.district || !value.taluka) {setVillages([]); return}
    let alive = true
    setLoadingVil(true)
    loadVillages(value.district.c, value.taluka.c).then(v => alive && setVillages(v)).catch(() => alive && setVillages([])).finally(() => alive && setLoadingVil(false))
    return () => {alive = false}
  }, [value.district?.c, value.taluka?.c])

  const district = districts.find(d => d.c === value.district?.c)
  const distOpts: Option[] = districts.map(d => ({key: d.c, en: d.en, gu: d.gu, sub: `${d.t.length} તાલુકા`, group: d.s ? 'સૌરાષ્ટ્ર અને કચ્છ' : 'બાકીનું ગુજરાત'}))
  const talOpts: Option[] = (district?.t || []).map((t: GeoTaluka) => ({key: t.c, en: t.en, gu: t.gu, sub: `${t.n} ગામ`}))
  const vilOpts: Option[] = villages.map(v => ({key: v.c, en: v.en, gu: v.gu}))
  const err = (k: 'district' | 'taluka' | 'village') => errors?.[k] ? <span className={s.err} id={`${id}-${k}-err`}>{errors[k]}</span> : null

  if (failed) return <p className={s.serverErr}>ગામનું લિસ્ટ લોડ ન થયું. પેજ ફરી ખોલો.</p>

  return (
    <div className={s.placeGroup}>
      <div className={s.placeTitle}><MapPin size={16} aria-hidden="true" /> તમારું ગામ પસંદ કરો <small>જિલ્લો → તાલુકો → ગામ</small></div>
      <Picker id={`${id}-district`} label="જિલ્લો *" placeholder="જિલ્લો પસંદ કરો" loading={loadingIdx} value={value.district ? placeLabel(value.district) : ''} options={distOpts}
        invalid={!!errors?.district} describedBy={errors?.district ? `${id}-district-err` : undefined}
        onPick={k => {const d = districts.find(x => x.c === k); if (d) onChange({district: {c: d.c, en: d.en, gu: d.gu}, taluka: null, village: null, customVillage: ''})}} />
      {err('district')}
      <Picker id={`${id}-taluka`} label="તાલુકો *" placeholder={value.district ? 'તાલુકો પસંદ કરો' : 'પહેલાં જિલ્લો પસંદ કરો'} disabled={!value.district} value={value.taluka ? placeLabel(value.taluka) : ''} options={talOpts}
        invalid={!!errors?.taluka} describedBy={errors?.taluka ? `${id}-taluka-err` : undefined}
        onPick={k => {const t = district?.t.find(x => x.c === k); if (t) onChange({...value, taluka: {c: t.c, en: t.en, gu: t.gu}, village: null, customVillage: ''})}} />
      {err('taluka')}
      <Picker id={`${id}-village`} label="ગામ *" placeholder={value.taluka ? 'ગામ પસંદ કરો' : 'પહેલાં તાલુકો પસંદ કરો'} disabled={!value.taluka} loading={loadingVil}
        value={value.village ? placeLabel(value.village) : value.customVillage ? `${value.customVillage} (નવું નામ)` : ''} options={vilOpts}
        invalid={!!errors?.village} describedBy={errors?.village ? `${id}-village-err` : undefined}
        onPick={k => {const v = villages.find(x => x.c === k); if (v) onChange({...value, village: v, customVillage: ''})}}
        onCustom={text => onChange({...value, village: null, customVillage: text})} customLabel="મારું ગામ લિસ્ટમાં નથી – નામ લખો" />
      {err('village')}
    </div>
  )
}
