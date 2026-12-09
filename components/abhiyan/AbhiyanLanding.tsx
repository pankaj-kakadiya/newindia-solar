'use client'

import {useEffect, useState} from 'react'
import Link from 'next/link'
import {ArrowRight, BadgeCheck, Calculator, CheckCircle2, Clock3, FileText, Gift, Home, Landmark, Lightbulb, MessageCircle, Phone, ShieldCheck, Sun, Users, Zap} from 'lucide-react'
import '@fontsource/noto-sans-gujarati/400.css'
import '@fontsource/noto-sans-gujarati/600.css'
import '@fontsource/noto-sans-gujarati/800.css'
import RegistrationForm, {type RegType} from './RegistrationForm'
import AbhiyanHeader from './AbhiyanHeader'
import StoreFooter from '../StoreFooter'
import {calcSuryaGharSubsidy} from '../../lib/surya-ghar-campaign'
import {ABHIYAN, DOCUMENTS_GU, FAQ_GU, INCLUDED_GU, STEPS_GU, whatsappHref} from '../../lib/saurashtra-abhiyan'
import s from './abhiyan.module.css'

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

export default function AbhiyanLanding() {
  const [regType, setRegType] = useState<RegType>('village')
  const general = calcSuryaGharSubsidy(ABHIYAN.systemKw, 'general')
  const sc = calcSuryaGharSubsidy(ABHIYAN.systemKw, 'sc')

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('type')
    if (t === 'home' || t === 'village') setRegType(t)
  }, [])

  const goRegister = (t: RegType) => {
    setRegType(t)
    requestAnimationFrame(() => document.getElementById('register')?.scrollIntoView({behavior: 'smooth', block: 'start'}))
  }

  return (
    <div className={s.page}>
      <AbhiyanHeader />
      <main id="main-content">
        <section className={s.hero} aria-labelledby="abhiyan-title">
          <div className={s.wrap}>
            <div className={s.heroGrid}>
              <div className={s.heroCopy}>
                <span className={s.eyebrow}><Sun size={15} aria-hidden="true" /> {ABHIYAN.nameGu} • {ABHIYAN.taglineGu}</span>
                <h1 id="abhiyan-title">તમારા ગામમાં <em>મફત સોલાર કેમ્પ</em></h1>
                <p className={s.lead}>ઘરે બેઠા 1 મિનિટમાં રજીસ્ટર કરો. સરપંચ કે આગેવાન આખા ગામનો કેમ્પ નોંધાવી શકે, અથવા ફક્ત તમારા ઘર માટે વ્યક્તિગત રજીસ્ટ્રેશન કરો. અમારી ટીમ તમને ફોન કરશે.</p>
                <ul className={s.chips}>
                  <li><Sun size={16} aria-hidden="true" /> 2.18 kW સિસ્ટમ</li>
                  <li><Landmark size={16} aria-hidden="true" /> 90% સરકારી સબસિડી</li>
                  <li><Zap size={16} aria-hidden="true" /> મંજૂરી પછી 2–3 દિવસમાં ફિટિંગ</li>
                  <li><Lightbulb size={16} aria-hidden="true" /> 50 કનેક્શન = 50 સ્ટ્રીટલાઇટ મફત*</li>
                </ul>
                <div className={s.priceCard}>
                  <span>પાત્ર પરિવારે ભરવાના ફક્ત</span>
                  <strong>{inr(general.householdPays)}</strong>
                  <small>SC/ST પરિવાર {inr(sc.householdPays)} • {inr(general.benchmark)} ની સિસ્ટમ • શરતો લાગુ</small>
                </div>
                <div className={s.heroCtas}>
                  <button type="button" className={s.btnPrimary} onClick={() => goRegister('village')}><Users size={18} aria-hidden="true" /> ગામનો કેમ્પ રજીસ્ટર કરો</button>
                  <button type="button" className={s.btnLight} onClick={() => goRegister('home')}><Home size={18} aria-hidden="true" /> વ્યક્તિગત રજીસ્ટ્રેશન</button>
                </div>
              </div>
              <RegistrationForm key={regType} initialType={regType} />
            </div>
          </div>
        </section>

        <section className={s.stats} aria-label="મુખ્ય આંકડા">
          <div className={s.wrap}>
            <div><b>{inr(general.householdPays)}</b><span>સામાન્ય પરિવાર</span></div>
            <div><b>{inr(sc.householdPays)}</b><span>SC / ST પરિવાર</span></div>
            <div><b>{inr(general.governmentTotal)}</b><span>કુલ સરકારી સબસિડી</span></div>
            <div><b>2–3 દિવસ</b><span>મંજૂરી પછી ફિટિંગ</span></div>
          </div>
        </section>

        <section className={s.section} aria-labelledby="steps-title">
          <div className={s.wrap}>
            <div className={s.head}><span>4 સરળ પગલાં</span><h2 id="steps-title">કેમ્પ કેવી રીતે થાય?</h2></div>
            <ol className={s.steps}>
              {STEPS_GU.map((step, i) => (
                <li key={step.title}><i>{i + 1}</i><div><h3>{step.title}</h3><p>{step.body}</p></div></li>
              ))}
            </ol>
          </div>
        </section>

        <section className={`${s.section} ${s.soft}`} aria-labelledby="price-title">
          <div className={s.wrap}>
            <div className={s.split}>
              <div>
                <div className={s.head}><span>પૂરો હિસાબ</span><h2 id="price-title">{inr(general.benchmark)} નું સોલાર – તમે ભરો ફક્ત {inr(general.householdPays)}</h2></div>
                <ul className={s.ticks}>
                  <li><CheckCircle2 size={20} aria-hidden="true" /> રજીસ્ટ્રેશન વખતે {inr(general.householdPays)} – આ જ તમારો પૂરો હિસ્સો</li>
                  <li><CheckCircle2 size={20} aria-hidden="true" /> ઇન્સ્ટોલેશન વખતે સબસિડીની રકમના 2 ચેક ન્યૂ ઇન્ડિયાના નામે</li>
                  <li><CheckCircle2 size={20} aria-hidden="true" /> સબસિડી તમારા ખાતામાં આવે પછી જ, તમને જાણ કરીને ચેક જમા</li>
                  <li><CheckCircle2 size={20} aria-hidden="true" /> વીજ કંપની ટેકનિકલ મંજૂરી ના આપે તો {inr(general.householdPays)} પૂરા પરત</li>
                </ul>
              </div>
              <div className={s.bill}>
                <div><span>2.18 kWp સિસ્ટમ કિંમત (GST સહિત)</span><b>{inr(general.benchmark)}</b></div>
                <div><span>કેન્દ્ર સરકાર સબસિડી (PM સૂર્ય ઘર)</span><b className={s.minus}>− {inr(general.central)}</b></div>
                <div><span>ગુજરાત રાજ્ય ટોપ-અપ સબસિડી</span><b className={s.minus}>− {inr(general.state)}</b></div>
                <div className={s.billTotal}><span>તમે ભરો (સામાન્ય પરિવાર)</span><b>{inr(general.householdPays)}</b></div>
                <p>SC / ST પરિવાર: {inr(sc.householdPays)} • ગુજરાત GR તા. 22-10-2026 મુજબ • અંતિમ રકમ વીજ કંપની નક્કી કરે</p>
              </div>
            </div>
          </div>
        </section>

        <section className={s.section} aria-labelledby="offer-title">
          <div className={s.wrap}>
            <div className={s.offer}>
              <div className={s.offerBadge}><Gift size={22} aria-hidden="true" /> ગામ માટે ખાસ ઓફર</div>
              <div className={s.offerBig} aria-hidden="true">50 = 50</div>
              <h2 id="offer-title">ગામમાં 50 કનેક્શન થાય, તો 50 સોલાર સ્ટ્રીટલાઇટ બિલકુલ મફત*</h2>
              <p>ગામ કે ગ્રામ પંચાયતને કોઈ ખર્ચ નહીં. સરપંચશ્રી – આખા ગામનો કેમ્પ રજીસ્ટર કરો અને પડોશીઓને સાથે લાવો.</p>
              <button type="button" className={s.btnPrimary} onClick={() => goRegister('village')}><Users size={18} aria-hidden="true" /> ગામનો કેમ્પ રજીસ્ટર કરો</button>
              <small>*એક જ ગામમાં ન્યૂ ઇન્ડિયા દ્વારા 50 રૂફટોપ સિસ્ટમ કમિશન થયા પછી, સરપંચ / પંચાયત સાથે નક્કી કરેલી જગ્યાએ. રોકડ કે ડિસ્કાઉન્ટ બદલે નહીં.</small>
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.soft}`} aria-labelledby="calc-teaser">
          <div className={s.wrap}>
            <Link href="/solar-subsidy-calculator" className={s.calcTeaser}>
              <Calculator size={34} aria-hidden="true" />
              <div><h2 id="calc-teaser">તમારા લાઇટ બિલ પ્રમાણે કેટલી સિસ્ટમ જોઈએ?</h2><p>લાઇટ બિલ લખો અને જુઓ – સિસ્ટમ સાઇઝ, કિંમત, સબસિડી અને મહિને બચત.</p></div>
              <span>સબસિડી કેલ્ક્યુલેટર <ArrowRight size={18} aria-hidden="true" /></span>
            </Link>
          </div>
        </section>

        <section className={s.section} aria-labelledby="included-title">
          <div className={s.wrap}>
            <div className={s.head}><span>કોઈ છુપો ખર્ચ નહીં</span><h2 id="included-title">કિંમતમાં બધું સામેલ</h2></div>
            <div className={s.included}>
              {INCLUDED_GU.map(item => <div key={item.title}><BadgeCheck size={22} aria-hidden="true" /><div><h3>{item.title}</h3><p>{item.sub}</p></div></div>)}
            </div>
          </div>
        </section>

        <section className={`${s.section} ${s.soft}`} aria-labelledby="docs-title">
          <div className={s.wrap}>
            <div className={s.split}>
              <div>
                <div className={s.head}><span>તૈયારી</span><h2 id="docs-title">કેમ્પમાં સાથે લાવવાના દસ્તાવેજ</h2></div>
                <ul className={s.docs}>
                  {DOCUMENTS_GU.map(doc => <li key={doc}><FileText size={18} aria-hidden="true" /> {doc}</li>)}
                </ul>
                <p className={s.note}><ShieldCheck size={18} aria-hidden="true" /> લાઇટ બિલ અને બેંક ખાતામાં નામ સરખું હોવું જોઈએ. મીટર બાપુજીના નામે હોય તો પણ કેમ્પમાં મદદ મળશે.</p>
              </div>
              <div>
                <div className={s.head}><span>પ્રશ્નો</span><h2>વારંવાર પૂછાતા પ્રશ્નો</h2></div>
                <div className={s.faq}>
                  {FAQ_GU.map(f => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={s.final} aria-labelledby="final-title">
          <div className={s.wrap}>
            <h2 id="final-title">તમારું ગામ હજી લિસ્ટમાં નથી? આજે જ રજીસ્ટર કરો!</h2>
            <p><Clock3 size={17} aria-hidden="true" /> કેમ્પ ફક્ત {ABHIYAN.campsUntilGu} સુધી</p>
            <div className={s.heroCtas}>
              <button type="button" className={s.btnPrimary} onClick={() => goRegister('village')}><Users size={18} aria-hidden="true" /> ગામનો કેમ્પ</button>
              <button type="button" className={s.btnLight} onClick={() => goRegister('home')}><Home size={18} aria-hidden="true" /> વ્યક્તિગત રજીસ્ટ્રેશન</button>
            </div>
            <p className={s.finalCall}>અથવા અમને ફોન કરો: <a href={`tel:${ABHIYAN.phoneTel}`}>{ABHIYAN.phoneDisplay}</a> – ફોન પર જ રજીસ્ટ્રેશન કરાવો, અથવા માહિતી મેળવો</p>
            <small>PM સૂર્ય ઘર રજિસ્ટર્ડ વેન્ડર (PGVCL / DGVCL) • કિંમત અને સબસિડી સરકારી નિયમો મુજબ • *શરતો લાગુ</small>
          </div>
        </section>
      </main>
      <div className={s.mobileBar} data-abhiyan-bar="" role="region" aria-label="ઝડપી સંપર્ક">
        <a href={`tel:${ABHIYAN.phoneTel}`}><Phone size={18} aria-hidden="true" /> ફોન</a>
        <a href={whatsappHref('નમસ્તે, મારે સૌરાષ્ટ્ર સોલાર અભિયાન વિશે માહિતી જોઈએ છે.')} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden="true" /> WhatsApp</a>
        <button type="button" onClick={() => goRegister(regType)}>રજીસ્ટર કરો</button>
      </div>
      <StoreFooter />
    </div>
  )
}
