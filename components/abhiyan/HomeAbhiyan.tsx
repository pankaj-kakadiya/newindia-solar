import Link from 'next/link'
import {ArrowRight, Calculator, Gift, Home, Landmark, Phone, Sun, Users} from 'lucide-react'
import '@fontsource/noto-sans-gujarati/600.css'
import '@fontsource/noto-sans-gujarati/800.css'
import {calcSuryaGharSubsidy} from '../../lib/surya-ghar-campaign'
import {ABHIYAN} from '../../lib/saurashtra-abhiyan'
import s from './home-abhiyan.module.css'

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

// Homepage block for the live Saurashtra Solar Abhiyan (rooftop EPC programme) and the subsidy calculator.
export default function HomeAbhiyan() {
  const g = calcSuryaGharSubsidy(ABHIYAN.systemKw, 'general')
  const sc = calcSuryaGharSubsidy(ABHIYAN.systemKw, 'sc')
  return (
    <section className={s.band} aria-labelledby="home-abhiyan-title">
      <div className={s.wrap}>
        <div className={s.grid}>
          <div className={s.copy}>
            <span className={s.live}><i aria-hidden="true" /> હાલમાં ચાલુ • {ABHIYAN.nameGu}</span>
            <h2 id="home-abhiyan-title">{inr(g.benchmark)} નું રૂફટોપ સોલાર, <em>ફક્ત {inr(g.householdPays)}</em> માં</h2>
            <p>PM સૂર્ય ઘર + ગુજરાત સરકારની નવી ટોપ-અપ સબસિડી સાથે 2.18 kW સિસ્ટમ. તમારા ગામમાં મફત સોલાર કેમ્પ – અરજીથી ફિટિંગ, નેટ મીટર અને સબસિડી સુધી બધું ન્યૂ ઇન્ડિયા સોલારની ટીમ કરે છે.</p>
            <ul className={s.points}>
              <li><Landmark size={17} aria-hidden="true" /> 90% સરકારી સબસિડી ({inr(g.governmentTotal)})</li>
              <li><Sun size={17} aria-hidden="true" /> SC/ST પરિવાર ફક્ત {inr(sc.householdPays)}</li>
              <li><Gift size={17} aria-hidden="true" /> ગામમાં 50 કનેક્શન = 50 સ્ટ્રીટલાઇટ મફત*</li>
            </ul>
            <div className={s.ctas}>
              <Link className={s.primary} href="/saurashtra-solar-abhiyan?type=village"><Users size={18} aria-hidden="true" /> ગામનો કેમ્પ રજીસ્ટર કરો</Link>
              <Link className={s.light} href="/saurashtra-solar-abhiyan?type=home"><Home size={18} aria-hidden="true" /> મારા ઘર માટે</Link>
              <a className={s.call} href={`tel:${ABHIYAN.phoneTel}`}><Phone size={16} aria-hidden="true" /> {ABHIYAN.phoneDisplay}</a>
            </div>
          </div>
          <div className={s.side}>
            <div className={s.price}>
              <div><span>2.18 kWp સિસ્ટમ</span><b>{inr(g.benchmark)}</b></div>
              <div><span>કેન્દ્ર સબસિડી</span><b className={s.minus}>− {inr(g.central)}</b></div>
              <div><span>ગુજરાત ટોપ-અપ</span><b className={s.minus}>− {inr(g.state)}</b></div>
              <div className={s.total}><span>તમે ભરો</span><b>{inr(g.householdPays)}</b></div>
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
