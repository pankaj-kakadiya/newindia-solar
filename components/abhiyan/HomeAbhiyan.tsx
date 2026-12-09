'use client'

import Link from 'next/link'
import {ArrowRight, Calculator, Gift, Home, Landmark, Phone, Sun, Users} from 'lucide-react'
import '@fontsource/noto-sans-gujarati/600.css'
import '@fontsource/noto-sans-gujarati/800.css'
import {useSiteContent} from '../SiteContentProvider'
import {calcSuryaGharSubsidy} from '../../lib/surya-ghar-campaign'
import {ABHIYAN_KW, abhiyanFiller, mergeAbhiyanContent, telHref} from '../../lib/abhiyan-content'
import s from './home-abhiyan.module.css'

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
const ICONS = [Landmark, Sun, Gift, Users, Home]

// Homepage block for the live Saurashtra Solar Abhiyan. Text, phone and on/off come from Admin → Content → Solar Abhiyan.
export default function HomeAbhiyan() {
  const {abhiyan} = useSiteContent()
  const c = mergeAbhiyanContent(abhiyan)
  if (!c.enabled || !c.home.show) return null
  const f = abhiyanFiller(c)
  const g = calcSuryaGharSubsidy(ABHIYAN_KW, 'general')
  const title = f(c.home.title)
  const pay = inr(g.householdPays)
  const at = title.lastIndexOf(pay)
  return (
    <section className={s.band} aria-labelledby="home-abhiyan-title">
      <div className={s.wrap}>
        <div className={s.grid}>
          <div className={s.copy}>
            <span className={s.live}><i aria-hidden="true" /> {f(c.home.badge)}</span>
            <h2 id="home-abhiyan-title">{at < 0 ? title : <>{title.slice(0, at)}<em>{pay}</em>{title.slice(at + pay.length)}</>}</h2>
            <p>{f(c.home.body)}</p>
            <ul className={s.points}>
              {c.home.points.map((p, i) => {const Icon = ICONS[i % ICONS.length]; return <li key={i}><Icon size={17} aria-hidden="true" /> {f(p)}</li>})}
            </ul>
            <div className={s.ctas}>
              <Link className={s.primary} href="/saurashtra-solar-abhiyan?type=village"><Users size={18} aria-hidden="true" /> ગામનો કેમ્પ રજીસ્ટર કરો</Link>
              <Link className={s.light} href="/saurashtra-solar-abhiyan?type=home"><Home size={18} aria-hidden="true" /> મારા ઘર માટે</Link>
              <a className={s.call} href={telHref(c.phone)}><Phone size={16} aria-hidden="true" /> {c.phone}</a>
            </div>
          </div>
          <div className={s.side}>
            <div className={s.price}>
              <div><span>{ABHIYAN_KW} kWp સિસ્ટમ</span><b>{inr(g.benchmark)}</b></div>
              <div><span>કેન્દ્ર સબસિડી</span><b className={s.minus}>− {inr(g.central)}</b></div>
              <div><span>ગુજરાત ટોપ-અપ</span><b className={s.minus}>− {inr(g.state)}</b></div>
              <div className={s.total}><span>તમે ભરો</span><b>{pay}</b></div>
            </div>
            <Link href="/solar-subsidy-calculator" className={s.calc}>
              <Calculator size={26} aria-hidden="true" />
              <span><b>સોલાર સબસિડી કેલ્ક્યુલેટર</b><small>લાઇટ બિલ લખો – સિસ્ટમ, કિંમત અને બચત જુઓ</small></span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
