'use client'

import {useEffect, useState} from 'react'
import Link from 'next/link'
import {ArrowRight, BadgeCheck, Calculator, CheckCircle2, Clock3, FileText, Gift, Home, Landmark, Lightbulb, MessageCircle, Phone, ShieldCheck, Sun, Users, Zap} from 'lucide-react'
import '@fontsource/noto-sans-gujarati/400.css'
import '@fontsource/noto-sans-gujarati/600.css'
import '@fontsource/noto-sans-gujarati/800.css'
import RegistrationForm, {type RegType} from './RegistrationForm'
import StoreHeader from '../StoreHeader'
import StoreFooter from '../StoreFooter'
import {calcSuryaGharSubsidy} from '../../lib/surya-ghar-campaign'
import {ABHIYAN_KW, abhiyanFiller, telHref, waHref, type AbhiyanContent} from '../../lib/abhiyan-content'
import s from './abhiyan.module.css'

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
const CHIP_ICONS = [Sun, Landmark, Zap, Lightbulb, BadgeCheck, CheckCircle2]

function Highlight({text, part}: {text: string; part: string}) {
  const i = part ? text.indexOf(part) : -1
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<em>{part}</em>{text.slice(i + part.length)}</>
}

export default function AbhiyanLanding({content: c}: {content: AbhiyanContent}) {
  const [regType, setRegType] = useState<RegType>('village')
  const f = abhiyanFiller(c)
  const general = calcSuryaGharSubsidy(ABHIYAN_KW, 'general')
  const sc = calcSuryaGharSubsidy(ABHIYAN_KW, 'sc')
  const tel = telHref(c.phone)

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('type')
    if (t === 'home' || t === 'village') setRegType(t)
  }, [])

  const goRegister = (t: RegType) => {
    setRegType(t)
    requestAnimationFrame(() => document.getElementById('register')?.scrollIntoView({behavior: 'smooth', block: 'start'}))
  }

  return (
    <div className={s.page} data-abhiyan-page="">
      <StoreHeader campaign="abhiyan" />
      <main id="main-content">
        <section className={s.hero} aria-labelledby="abhiyan-title">
          <div className={s.wrap}>
            <div className={s.heroGrid}>
              <div className={s.heroCopy}>
                <span className={s.eyebrow}><Sun size={15} aria-hidden="true" /> {f(c.hero.eyebrow)}</span>
                <h1 id="abhiyan-title"><Highlight text={f(c.hero.title)} part={f(c.hero.highlight)} /></h1>
                <p className={s.lead}>{f(c.hero.lead)}</p>
                <ul className={s.chips}>
                  {c.hero.chips.map((chip, i) => {const Icon = CHIP_ICONS[i % CHIP_ICONS.length]; return <li key={i}><Icon size={16} aria-hidden="true" /> {f(chip)}</li>})}
                </ul>
                <div className={s.priceCard}>
                  <span>{f(c.hero.priceLabel)}</span>
                  <strong>{inr(general.householdPays)}</strong>
                  <small>{f(c.hero.priceNote)}</small>
                </div>
                <div className={s.heroCtas}>
                  <button type="button" className={s.btnPrimary} onClick={() => goRegister('village')}><Users size={18} aria-hidden="true" /> ગામનો કેમ્પ રજીસ્ટર કરો</button>
                  <button type="button" className={s.btnLight} onClick={() => goRegister('home')}><Home size={18} aria-hidden="true" /> વ્યક્તિગત રજીસ્ટ્રેશન</button>
                </div>
              </div>
              <RegistrationForm key={regType} initialType={regType} content={c} />
            </div>
          </div>
        </section>

        {c.sections.stats && <section className={s.stats} aria-label="મુખ્ય આંકડા">
          <div className={s.wrap}>
            <div><b>{inr(general.householdPays)}</b><span>સામાન્ય પરિવાર</span></div>
            <div><b>{inr(sc.householdPays)}</b><span>SC / ST પરિવાર</span></div>
            <div><b>{inr(general.governmentTotal)}</b><span>કુલ સરકારી સબસિડી</span></div>
            <div><b>2–3 દિવસ</b><span>મંજૂરી પછી ફિટિંગ</span></div>
          </div>
        </section>}

        {c.sections.steps && c.steps.length > 0 && <section className={s.section} aria-labelledby="steps-title">
          <div className={s.wrap}>
            <div className={s.head}><span>{c.steps.length} સરળ પગલાં</span><h2 id="steps-title">કેમ્પ કેવી રીતે થાય?</h2></div>
            <ol className={s.steps}>
              {c.steps.map((step, i) => <li key={i}><i>{i + 1}</i><div><h3>{f(step.title)}</h3><p>{f(step.body)}</p></div></li>)}
            </ol>
          </div>
        </section>}

        {c.sections.price && <section className={`${s.section} ${s.soft}`} aria-labelledby="price-title">
          <div className={s.wrap}>
            <div className={s.split}>
              <div>
                <div className={s.head}><span>પૂરો હિસાબ</span><h2 id="price-title">{f(c.priceTitle)}</h2></div>
                <ul className={s.ticks}>
                  {c.pricePoints.map((p, i) => <li key={i}><CheckCircle2 size={20} aria-hidden="true" /> {f(p)}</li>)}
                </ul>
              </div>
              <div className={s.bill}>
                <div><span>{ABHIYAN_KW} kWp સિસ્ટમ કિંમત (GST સહિત)</span><b>{inr(general.benchmark)}</b></div>
                <div><span>કેન્દ્ર સરકાર સબસિડી (PM સૂર્ય ઘર)</span><b className={s.minus}>− {inr(general.central)}</b></div>
                <div><span>ગુજરાત રાજ્ય ટોપ-અપ સબસિડી</span><b className={s.minus}>− {inr(general.state)}</b></div>
                <div className={s.billTotal}><span>તમે ભરો (સામાન્ય પરિવાર)</span><b>{inr(general.householdPays)}</b></div>
                <p>{f(c.priceFootnote)}</p>
              </div>
            </div>
          </div>
        </section>}

        {c.sections.offer && <section className={s.section} aria-labelledby="offer-title">
          <div className={s.wrap}>
            <div className={s.offer}>
              <div className={s.offerBadge}><Gift size={22} aria-hidden="true" /> {f(c.offer.badge)}</div>
              <div className={s.offerBig} aria-hidden="true">{c.offer.big}</div>
              <h2 id="offer-title">{f(c.offer.title)}</h2>
              <p>{f(c.offer.body)}</p>
              <button type="button" className={s.btnPrimary} onClick={() => goRegister('village')}><Users size={18} aria-hidden="true" /> ગામનો કેમ્પ રજીસ્ટર કરો</button>
              <small>{f(c.offer.terms)}</small>
            </div>
          </div>
        </section>}

        {c.sections.calculator && <section className={`${s.section} ${s.soft}`} aria-labelledby="calc-teaser">
          <div className={s.wrap}>
            <Link href="/solar-subsidy-calculator" className={s.calcTeaser}>
              <Calculator size={34} aria-hidden="true" />
              <div><h2 id="calc-teaser">તમારા લાઇટ બિલ પ્રમાણે કેટલી સિસ્ટમ જોઈએ?</h2><p>લાઇટ બિલ લખો અને જુઓ – સિસ્ટમ સાઇઝ, કિંમત, સબસિડી અને મહિને બચત.</p></div>
              <span>સબસિડી કેલ્ક્યુલેટર <ArrowRight size={18} aria-hidden="true" /></span>
            </Link>
          </div>
        </section>}

        {c.sections.included && c.included.length > 0 && <section className={s.section} aria-labelledby="included-title">
          <div className={s.wrap}>
            <div className={s.head}><span>કોઈ છુપો ખર્ચ નહીં</span><h2 id="included-title">કિંમતમાં બધું સામેલ</h2></div>
            <div className={s.included}>
              {c.included.map((item, i) => <div key={i}><BadgeCheck size={22} aria-hidden="true" /><div><h3>{f(item.title)}</h3><p>{f(item.body)}</p></div></div>)}
            </div>
          </div>
        </section>}

        {(c.sections.documents || c.sections.faq) && <section className={`${s.section} ${s.soft}`} aria-labelledby="docs-title">
          <div className={s.wrap}>
            <div className={s.split}>
              {c.sections.documents && <div>
                <div className={s.head}><span>તૈયારી</span><h2 id="docs-title">કેમ્પમાં સાથે લાવવાના દસ્તાવેજ</h2></div>
                <ul className={s.docs}>
                  {c.documents.map((doc, i) => <li key={i}><FileText size={18} aria-hidden="true" /> {f(doc)}</li>)}
                </ul>
                {c.documentsNote && <p className={s.note}><ShieldCheck size={18} aria-hidden="true" /> {f(c.documentsNote)}</p>}
              </div>}
              {c.sections.faq && c.faq.length > 0 && <div>
                <div className={s.head}><span>પ્રશ્નો</span><h2>વારંવાર પૂછાતા પ્રશ્નો</h2></div>
                <div className={s.faq}>
                  {c.faq.map((q, i) => <details key={i}><summary>{f(q.title)}</summary><p>{f(q.body)}</p></details>)}
                </div>
              </div>}
            </div>
          </div>
        </section>}

        {c.sections.final && <section className={s.final} aria-labelledby="final-title">
          <div className={s.wrap}>
            <h2 id="final-title">{f(c.final.title)}</h2>
            {c.final.note && <p><Clock3 size={17} aria-hidden="true" /> {f(c.final.note)}</p>}
            <div className={s.heroCtas}>
              <button type="button" className={s.btnPrimary} onClick={() => goRegister('village')}><Users size={18} aria-hidden="true" /> ગામનો કેમ્પ</button>
              <button type="button" className={s.btnLight} onClick={() => goRegister('home')}><Home size={18} aria-hidden="true" /> વ્યક્તિગત રજીસ્ટ્રેશન</button>
            </div>
            <p className={s.finalCall}>અથવા અમને ફોન કરો: <a href={tel}>{c.phone}</a> – ફોન પર જ રજીસ્ટ્રેશન કરાવો, અથવા માહિતી મેળવો</p>
            <small>{f(c.final.footnote)}</small>
          </div>
        </section>}
      </main>
      <div className={s.mobileBar} data-abhiyan-bar="" role="region" aria-label="ઝડપી સંપર્ક">
        <a href={tel}><Phone size={18} aria-hidden="true" /> ફોન</a>
        <a href={waHref(c.whatsapp, 'નમસ્તે, મારે સૌરાષ્ટ્ર સોલાર અભિયાન વિશે માહિતી જોઈએ છે.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /> WhatsApp</a>
        <button type="button" onClick={() => goRegister(regType)}>રજીસ્ટર કરો</button>
      </div>
      <StoreFooter hideCta />
    </div>
  )
}
