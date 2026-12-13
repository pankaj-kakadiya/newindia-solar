'use client'
import Link from 'next/link'
import {ArrowRight,ExternalLink,Globe2,MapPin,Phone,ShieldCheck} from 'lucide-react'
import {useStoreTheme} from './ThemeProvider'
import {useSiteContent} from './SiteContentProvider'
import {COMPANY} from '../lib/company'
import {isRetiredHref} from '../lib/storefront-scope'

export default function StoreFooter({hideCta=false}:{hideCta?:boolean}={}){
 const {theme}=useStoreTheme(),{footer,navigation,footerPages}=useSiteContent();const b=theme.branding;const footerLogo=b.footerLogoUrl||b.logoUrl
 const normalizeHref=(href:string)=>href.replace(/\/$/,'').toLowerCase()
 const productHrefs=new Set(['/shop','/shop?q=acdb','/shop?q=dcdb','/shop?q=spd','/shop?q=solar%20cable','/categories/acdb','/categories/dcdb','/categories/spd','/categories/solar-cable'])
 const buyHrefs=new Set(['/combo','/customize','/bulk-order','/account','/login','/cart','/downloads'])
 const products=navigation.filter(n=>n.area==='footer_products'&&!isRetiredHref(n.href)&&!productHrefs.has(normalizeHref(n.href))).sort((a,b)=>a.sort_order-b.sort_order),buy=navigation.filter(n=>n.area==='footer_buy'&&!isRetiredHref(n.href)&&!buyHrefs.has(normalizeHref(n.href))).sort((a,b)=>a.sort_order-b.sort_order),company=navigation.filter(n=>n.area==='footer_company'&&!isRetiredHref(n.href)&&!['why new india','contact','contact us'].includes(n.label.toLowerCase().trim())).sort((a,b)=>a.sort_order-b.sort_order)
 const render=(n:any)=>{const label=String(n.label||'').toLowerCase().trim(),href=label==='why new india'?'/why-new-india':label==='contact'||label==='contact us'?'/contact':n.href;return n.is_external?<a key={n.id} href={href} target="_blank" rel="noreferrer">{n.label}<ExternalLink size={12}/></a>:<Link key={n.id} href={href}>{n.label}</Link>}
 return <footer className="nisFooter" id="contact"><div className="container">
  {!hideCta&&<div className="nisFooterCta"><div><span>{footer.cta_eyebrow}</span><h2>{footer.cta_title}</h2><p>{footer.cta_body}</p></div><Link className="nisPrimaryBtn" href={footer.cta_href||'/bulk-order'}>{footer.cta_label||'Request Project Pricing'} <ArrowRight size={18}/></Link></div>}
  <div className="nisFooterGrid nisFooterGridV3"><div className="nisFooterBrand"><Link href="/" className="nisFooterLogo"><img src={footerLogo} alt={b.logoAlt}/></Link><p>{footer.about}</p><div className="nisFooterTrust"><ShieldCheck size={18}/> {b.promise}</div><div className="nisCompanyCard"><b>{COMPANY.legalName}</b><span>GSTIN: {COMPANY.gstin}</span><span><MapPin size={15}/>{COMPANY.addressLine1}, {COMPANY.addressLine2}, {COMPANY.city}, {COMPANY.state} {COMPANY.postalCode}, {COMPANY.country}</span><a className="nisCompanyPhone" href={COMPANY.phoneHref}><Phone size={15}/>{COMPANY.phone}</a><span><Globe2 size={15}/>{COMPANY.website}</span></div></div>
   <div><h4>Shop</h4><Link href="/categories">All categories</Link><Link href="/categories/acdb">ACDB</Link><Link href="/categories/dcdb">DCDB</Link><Link href="/categories/acdb-dcdb-combo">ACDB + DCDB combo</Link>{products.map(render)}</div><div><h4>Buy</h4><Link href="/bulk-order">Project RFQ</Link><Link href="/account">Orders & account</Link><Link href="/downloads">Downloads</Link>{buy.map(render)}</div>
   <div><h4>Company & Support</h4><Link href="/warranty">Warranty &amp; service claim</Link><Link href="/account/support">Secure chat support</Link><Link href="/why-new-india">Why New India</Link><Link href="/contact">Contact us</Link><Link href="/policies/shipping">Shipping & delivery</Link><Link href="/policies/returns">Returns & cancellation</Link><Link href="/policies/warranty">Warranty & support</Link><Link href="/policies/privacy">Privacy policy</Link><Link href="/policies/terms">Terms of use & sale</Link>{company.map(render)}{footerPages.map(p=><Link key={p.id} href={`/pages/${p.slug}`}>{p.title}</Link>)}<p className="nisFooterSmall">{footer.small_note}</p></div>
  </div><div className="nisFooterBottom"><span>© {new Date().getFullYear()} {COMPANY.legalName}.</span><span>{b.tagline}</span></div>
 </div></footer>
}
