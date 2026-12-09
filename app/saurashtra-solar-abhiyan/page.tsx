import type {Metadata} from 'next'
import AbhiyanLanding from '../../components/abhiyan/AbhiyanLanding'
import {loadAbhiyanContent} from '../../lib/abhiyan-content-server'
import {abhiyanFiller} from '../../lib/abhiyan-content'
import {SITE_URL, jsonLdString} from '../../lib/seo'

// Content comes from Admin → Content → Solar Abhiyan; edits show within about a minute.
export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const c = await loadAbhiyanContent()
  const title = c.seo.pageTitle, description = c.seo.pageDescription
  return {
    title: {absolute: title},
    description,
    alternates: {canonical: '/saurashtra-solar-abhiyan'},
    openGraph: {title, description, type: 'website', locale: 'gu_IN', url: `${SITE_URL}/saurashtra-solar-abhiyan`, siteName: 'New India Solar', images: [{url: `${SITE_URL}/new-india-solar-full-logo.webp`, alt: 'New India Solar'}]},
    keywords: ['સૌરાષ્ટ્ર સોલાર અભિયાન', 'PM Surya Ghar Gujarat', 'Gujarat solar subsidy 2.18 kW', 'free solar camp', 'rooftop solar Saurashtra', 'ઘર ઘર સોલાર'],
  }
}

export default async function Page() {
  const c = await loadAbhiyanContent()
  const f = abhiyanFiller(c)
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: 'gu',
    mainEntity: c.faq.map(q => ({'@type': 'Question', name: f(q.title), acceptedAnswer: {'@type': 'Answer', text: f(q.body)}})),
  }
  return <>
    {c.sections.faq && c.faq.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{__html: jsonLdString(faqLd)}} />}
    <AbhiyanLanding content={c} />
  </>
}
