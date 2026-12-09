import type {Metadata} from 'next'
import AbhiyanLanding from '../../components/abhiyan/AbhiyanLanding'
import {FAQ_GU} from '../../lib/saurashtra-abhiyan'
import {SITE_URL, jsonLdString} from '../../lib/seo'

const title = 'સૌરાષ્ટ્ર સોલાર અભિયાન | મફત સોલાર કેમ્પ રજીસ્ટ્રેશન – ફક્ત ₹10,810 | New India Solar'
const description = 'PM સૂર્ય ઘર + ગુજરાત ટોપ-અપ: 2.18 kW રૂફટોપ સોલાર ફક્ત ₹10,810 (SC/ST ₹5,405). તમારા ગામમાં મફત સોલાર કેમ્પ માટે 1 મિનિટમાં રજીસ્ટર કરો. 50 કનેક્શન = 50 સ્ટ્રીટલાઇટ મફત.'

export const metadata: Metadata = {
  title: {absolute: title},
  description,
  alternates: {canonical: '/saurashtra-solar-abhiyan'},
  openGraph: {title, description, type: 'website', locale: 'gu_IN', url: `${SITE_URL}/saurashtra-solar-abhiyan`, siteName: 'New India Solar', images: [{url: `${SITE_URL}/new-india-solar-full-logo.webp`, alt: 'New India Solar'}]},
  keywords: ['સૌરાષ્ટ્ર સોલાર અભિયાન', 'PM Surya Ghar Gujarat', 'Gujarat solar subsidy 2.18 kW', 'free solar camp', 'rooftop solar Saurashtra', 'ઘર ઘર સોલાર'],
}

const faqLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  inLanguage: 'gu',
  mainEntity: FAQ_GU.map(f => ({'@type': 'Question', name: f.q, acceptedAnswer: {'@type': 'Answer', text: f.a}})),
}

export default function Page() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: jsonLdString(faqLd)}} />
    <AbhiyanLanding />
  </>
}
