'use client'

import {useEffect, useMemo, useState} from 'react'
import Link from 'next/link'
import {ArrowRight, Calculator, CheckCircle2, IndianRupee, Info, PiggyBank, Sun, Zap} from 'lucide-react'
import '@fontsource/noto-sans-gujarati/400.css'
import '@fontsource/noto-sans-gujarati/600.css'
import '@fontsource/noto-sans-gujarati/800.css'
import StoreHeader from '../StoreHeader'
import RegistrationForm from './RegistrationForm'
import StoreFooter from '../StoreFooter'
import {calculateSolar, type CalcOption} from '../../lib/solar-calculator'
import type {HouseholdCategory} from '../../lib/surya-ghar-campaign'
import {captureUtm} from './tracking'
import type {AbhiyanContent} from '../../lib/abhiyan-content'
import s from './abhiyan.module.css'

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

function months(n: number | null) {
  if (!n) return '—'
  if (n < 12) return `આશરે ${n} મહિના`
  const y = Math.floor(n / 12), m = n % 12
  return `આશરે ${y} વર્ષ${m ? ` ${m} મહિના` : ''}`
}

function OptionCard({o, title, badge, highlight}: {o: CalcOption; title: string; badge?: string; highlight?: boolean}) {
  return (
    <article className={`${s.resultCard} ${highlight ? s.resultHot : ''}`}>
      {badge && <span className={s.resultBadge}>{badge}</span>}
      <h3>{title}</h3>
      <div className={s.resultKw}><Sun size={22} aria-hidden="true" /> {o.kw} kW <small>• મહિને આશરે {o.monthlyUnits} યુનિટ</small></div>
      <dl className={s.resultRows}>
        <div><dt>સિસ્ટમ કિંમત (MNRE બેન્ચમાર્ક)</dt><dd>{inr(o.benchmark)}</dd></div>
        <div><dt>કેન્દ્ર સરકાર સબસિડી</dt><dd className={s.minus}>− {inr(o.central)}</dd></div>
        <div><dt>ગુજરાત ટોપ-અપ સબસિડી</dt><dd className={s.minus}>{o.stateEligible ? `− ${inr(o.state)}` : 'લાગુ નથી (2.18 kW થી વધુ)'}</dd></div>
        <div className={s.resultTotal}><dt>તમારે ભરવાના</dt><dd>{inr(o.householdPays)}</dd></div>
      </dl>
      <div className={s.resultSave}>
        <span><PiggyBank size={18} aria-hidden="true" /> મહિને બચત <b>{inr(o.monthlySaving)}</b></span>
        <span><IndianRupee size={18} aria-hidden="true" /> વર્ષે બચત <b>{inr(o.yearlySaving)}</b></span>
        <span><CheckCircle2 size={18} aria-hidden="true" /> પૈસા પાછા <b>{months(o.paybackMonths)}</b></span>
        <span><Zap size={18} aria-hidden="true" /> બિલ કવર <b>{o.coverPercent}%</b></span>
      </div>
    </article>
  )
}

export default function SubsidyCalculator({content}: {content: AbhiyanContent}) {
  const cfg = content.calculator
  const [mode, setMode] = useState<'bill' | 'units'>('bill')
  const [value, setValue] = useState('1500')
  const [category, setCategory] = useState<HouseholdCategory>('general')
  const [rate, setRate] = useState(String(cfg.ratePerUnit))
  const [showForm, setShowForm] = useState(false)
  const [chosenKw, setChosenKw] = useState<number | null>(null)

  useEffect(() => {
    captureUtm()
    const q = new URLSearchParams(window.location.search)
    const bill = q.get('bill'), units = q.get('units')
    if (units && /^\d+$/.test(units)) {setMode('units'); setValue(units)} else if (bill && /^\d+$/.test(bill)) setValue(bill)
  }, [])

  const result = useMemo(() => calculateSolar({mode, value: Number(value), category, ratePerUnit: Number(rate), unitsPerKwPerDay: cfg.unitsPerKwPerDay}), [mode, value, category, rate, cfg.unitsPerKwPerDay])
  const r = result?.recommended
  function openForm(kw: number) {
    setChosenKw(kw); setShowForm(true)
    requestAnimationFrame(() => document.getElementById('calc-register')?.scrollIntoView({behavior: 'smooth', block: 'start'}))
  }
  const billValue = mode === 'bill' ? Number(value) || undefined : result ? Math.round(result.monthlyUnits * (Number(rate) || cfg.ratePerUnit)) : undefined

  return (
    <div className={s.page} data-abhiyan-page="">
      <StoreHeader campaign="calculator" />
      <main id="main-content">
        <section className={`${s.hero} ${s.heroCalc}`} aria-labelledby="calc-title">
          <div className={s.wrap}>
            <span className={s.eyebrow}><Calculator size={15} aria-hidden="true" /> PM સૂર્ય ઘર + ગુજરાત ટોપ-અપ</span>
            <h1 id="calc-title">{(() => {const i = cfg.highlight ? cfg.title.indexOf(cfg.highlight) : -1; return i < 0 ? cfg.title : <>{cfg.title.slice(0, i)}<em>{cfg.highlight}</em>{cfg.title.slice(i + cfg.highlight.length)}</>})()}</h1>
            <p className={s.lead}>{cfg.lead}</p>
          </div>
        </section>

        <section className={s.section}>
          <div className={s.wrap}>
            <div className={s.calcGrid}>
              <div className={s.calcInput}>
                <div className={s.toggle} role="group" aria-label="શું લખવું છે?">
                  <button type="button" aria-pressed={mode === 'bill'} onClick={() => {setMode('bill'); setValue('1500')}}><IndianRupee size={18} aria-hidden="true" /><b>લાઇટ બિલ (₹)</b><small>દર મહિને</small></button>
                  <button type="button" aria-pressed={mode === 'units'} onClick={() => {setMode('units'); setValue('250')}}><Zap size={18} aria-hidden="true" /><b>યુનિટ</b><small>બિલમાં લખેલા</small></button>
                </div>
                <label className={s.field}>
                  <span>{mode === 'bill' ? 'માસિક લાઇટ બિલ (₹)' : 'માસિક વપરાશ (યુનિટ)'}</span>
                  <input className={s.bigInput} inputMode="numeric" value={value} onChange={e => setValue(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-describedby="calc-hint" />
                </label>
                {mode === 'bill' && (
                  <div className={s.quick} role="group" aria-label="ઝડપી પસંદગી">
                    {cfg.quickBills.map(b => <button type="button" key={b} aria-pressed={Number(value) === b} onClick={() => setValue(String(b))}>₹{b.toLocaleString('en-IN')}</button>)}
                  </div>
                )}
                <p id="calc-hint" className={s.hint}>બે મહિનાનું બિલ આવતું હોય તો તેને અડધું કરીને લખો.</p>
                <label className={s.field}>
                  <span>પરિવાર કેટેગરી</span>
                  <select value={category} onChange={e => setCategory(e.target.value as HouseholdCategory)}>
                    <option value="general">સામાન્ય (10% ભરવાના)</option>
                    <option value="sc">SC (5% ભરવાના)</option>
                    <option value="st">ST (5% ભરવાના)</option>
                  </select>
                </label>
                <details className={s.advanced}>
                  <summary>ધારણાઓ બદલો</summary>
                  <label className={s.field}>
                    <span>યુનિટ દીઠ સરેરાશ ભાવ (₹)</span>
                    <input inputMode="decimal" value={rate} onChange={e => setRate(e.target.value.replace(/[^\d.]/g, '').slice(0, 5))} />
                  </label>
                  <p className={s.hint}>1 kW સોલાર સૌરાષ્ટ્રમાં રોજ આશરે {cfg.unitsPerKwPerDay} યુનિટ બનાવે (2.18 kW ≈ {Math.round(cfg.unitsPerKwPerDay * 2.18)} યુનિટ/દિવસ).</p>
                </details>
              </div>

              <div className={s.calcOut} aria-live="polite">
                {!result || !r ? (
                  <div className={s.calcEmpty}><Info size={22} aria-hidden="true" /> લાઇટ બિલ અથવા યુનિટ લખો.</div>
                ) : (
                  <>
                    <p className={s.calcSummary}>તમારો વપરાશ: મહિને આશરે <b>{result.monthlyUnits} યુનિટ</b> → જરૂરી સિસ્ટમ આશરે <b>{result.neededKw} kW</b></p>
                    <OptionCard o={r} highlight title={r.stateEligible ? 'સૌરાષ્ટ્ર સોલાર અભિયાન સિસ્ટમ' : 'તમારા વપરાશ પ્રમાણે સિસ્ટમ'} badge={r.stateEligible ? '90% સબસિડી' : 'ભલામણ'} />
                    {result.stateOffer && (
                      <>
                        <OptionCard o={result.stateOffer} title="અથવા: 2.18 kW અભિયાન સિસ્ટમ" badge="સૌથી ઓછું રોકાણ" />
                        <p className={s.warn}><Info size={16} aria-hidden="true" /> ગુજરાત ટોપ-અપ સબસિડી ફક્ત 2.18 kW સુધી મળે. તે લીધા પછી 3 વર્ષ સુધી ક્ષમતા વધારી શકાતી નથી. મોટી સિસ્ટમ માટે ફક્ત કેન્દ્ર સરકારની સબસિડી (મહત્તમ ₹78,000) મળે.</p>
                      </>
                    )}
                    <div className={s.calcCta}>
                      <button type="button" className={s.btnPrimary} onClick={() => openForm(r.kw)}>
                        {r.kw} kW માટે રજીસ્ટર કરો <ArrowRight size={18} aria-hidden="true" />
                      </button>
                      {result.stateOffer
                        ? <button type="button" className={s.btnGhost} onClick={() => openForm(result.stateOffer!.kw)}>2.18 kW ({inr(result.stateOffer.householdPays)}) માટે રજીસ્ટર કરો</button>
                        : <Link href="/saurashtra-solar-abhiyan" className={s.btnGhost}>અભિયાનની પૂરી માહિતી</Link>}
                    </div>
                    <p className={s.hint}>3, 4, 5 kW કે તેથી મોટી સિસ્ટમ જોઈએ છે? ફોર્મમાં સિસ્ટમ બદલી શકો છો.</p>
                    <p className={s.disclaimer}>{cfg.disclaimer}</p>
                  </>
                )}
              </div>
            </div>
            {showForm && r && (
              <div className={s.calcForm}>
                <RegistrationForm id="calc-register" initialType="home" kw={chosenKw ?? r.kw} bill={billValue} content={content} />
              </div>
            )}
          </div>
        </section>
      </main>
      <StoreFooter hideCta />
    </div>
  )
}
