import type {Metadata} from 'next'
import SubsidyCalculator from '../../components/abhiyan/SubsidyCalculator'
import {SITE_URL} from '../../lib/seo'

const title = 'સોલાર સબસિડી કેલ્ક્યુલેટર – લાઇટ બિલ પ્રમાણે સિસ્ટમ, કિંમત અને બચત | New India Solar'
const description = 'તમારું માસિક લાઇટ બિલ લખો અને જુઓ કેટલા kW સોલાર જોઈએ, PM સૂર્ય ઘર અને ગુજરાત ટોપ-અપ સબસિડી કેટલી મળે, તમારે કેટલા ભરવાના અને મહિને કેટલી બચત થાય.'

export const metadata: Metadata = {
  title: {absolute: title},
  description,
  alternates: {canonical: '/solar-subsidy-calculator'},
  openGraph: {title, description, type: 'website', locale: 'gu_IN', url: `${SITE_URL}/solar-subsidy-calculator`, siteName: 'New India Solar', images: [{url: `${SITE_URL}/new-india-solar-full-logo.webp`, alt: 'New India Solar'}]},
  keywords: ['solar subsidy calculator Gujarat', 'PM Surya Ghar calculator', 'light bill solar calculator', 'સોલાર સબસિડી કેલ્ક્યુલેટર'],
}

export default function Page() {
  return <SubsidyCalculator />
}
