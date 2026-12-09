import type {Metadata} from 'next'
import SubsidyCalculator from '../../components/abhiyan/SubsidyCalculator'
import {loadAbhiyanContent} from '../../lib/abhiyan-content-server'
import {SITE_URL} from '../../lib/seo'

export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const c = await loadAbhiyanContent()
  const title = c.seo.calcTitle, description = c.seo.calcDescription
  return {
    title: {absolute: title},
    description,
    alternates: {canonical: '/solar-subsidy-calculator'},
    openGraph: {title, description, type: 'website', locale: 'gu_IN', url: `${SITE_URL}/solar-subsidy-calculator`, siteName: 'New India Solar', images: [{url: `${SITE_URL}/new-india-solar-full-logo.webp`, alt: 'New India Solar'}]},
    keywords: ['solar subsidy calculator Gujarat', 'PM Surya Ghar calculator', 'light bill solar calculator', 'સોલાર સબસિડી કેલ્ક્યુલેટર'],
  }
}

export default async function Page() {
  const c = await loadAbhiyanContent()
  return <SubsidyCalculator content={c} />
}
