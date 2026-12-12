import type {Metadata} from 'next'
import WarrantyPortal from '../../components/warranty/WarrantyPortal'
import {SITE_URL} from '../../lib/seo'

const title = 'Warranty & Service Claim | વોરંટી અને સર્વિસ – New India Solar'
const description = 'Claim warranty or service for solar panels, inverter, ACDB/DCDB, structure, wiring, net meter or a free service visit. Track your claim online. New India Solar handles the manufacturer for you.'

export const metadata: Metadata = {
  title: {absolute: title},
  description,
  alternates: {canonical: '/warranty'},
  openGraph: {title, description, type: 'website', locale: 'gu_IN', url: `${SITE_URL}/warranty`, siteName: 'New India Solar', images: [{url: `${SITE_URL}/new-india-solar-full-logo.webp`, alt: 'New India Solar'}]},
  keywords: ['solar warranty claim', 'solar panel warranty Gujarat', 'inverter warranty claim', 'solar service', 'સોલાર વોરંટી', 'સોલાર સર્વિસ'],
}

export default function Page() {
  return <WarrantyPortal />
}
