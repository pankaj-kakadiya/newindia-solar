import Link from 'next/link'
import {Calculator, Phone} from 'lucide-react'
import {ABHIYAN} from '../../lib/saurashtra-abhiyan'
import s from './abhiyan.module.css'

// Slim header for ad landing pages: logo, calculator / camp link and a call button. No shop menus.
export default function AbhiyanHeader({calculator = false}: {calculator?: boolean}) {
  return (
    <header className={s.topbar}>
      <div className={s.wrap}>
        <Link href="/" className={s.logo} aria-label="New India Solar home">
          <img src="/new-india-solar-full-logo.webp" alt="New India Solar Components Pvt Ltd" width={115} height={50} />
        </Link>
        <nav className={s.topNav} aria-label="અભિયાન">
          {calculator
            ? <Link href="/saurashtra-solar-abhiyan" className={s.topLink}>મફત કેમ્પ</Link>
            : <Link href="/solar-subsidy-calculator" className={s.topLink}><Calculator size={16} aria-hidden="true" /> <span>સબસિડી કેલ્ક્યુલેટર</span></Link>}
          <a href={`tel:${ABHIYAN.phoneTel}`} className={s.callBtn}><Phone size={16} aria-hidden="true" /> {ABHIYAN.phoneDisplay}</a>
        </nav>
      </div>
    </header>
  )
}
