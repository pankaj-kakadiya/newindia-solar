import type {ReactNode} from 'react'
import {inr,longDate,quoteFigures,shortDate,type QuoteData,type QuoteLang,type QuoteRecord} from '../../../lib/quotations'

/**
 * A rooftop solar quotation as A4 pages, in English or Gujarati, drawn from its configuration.
 * The same component is the on-screen preview and what is printed / saved as PDF.
 */

export const COMPANY={
 name:'New India Solar Components Pvt Ltd',
 address:'3rd Floor, 315 KBC (Karunesh Business Center), Opp. KBC4, Yogi Chowk, Surat 395010',
 addressShort:'3rd Floor, 315 KBC, Opp. KBC4, Yogi Chowk, Surat 395010',
 phone:'+91 99099 77507',email:'support@newindiasolar.com',web:'newindiasolar.com',gstin:'24AALCN7372A1ZJ',
 bank:{account:'NewIndia Solar Components Pvt. Ltd.',bank:'Kotak Mahindra Bank, Sarthana Branch',number:'9099721888',ifsc:'KKBK0002862'},
}

type Ctx=ReturnType<typeof context>
function context(r:Pick<QuoteRecord,'quote_no'|'quote_date'|'valid_until'|'data'>,lang:QuoteLang){
 const d=r.data,f=quoteFigures(d),gu=lang==='gu'
 const L=(en:ReactNode,g:ReactNode)=>gu?g:en
 const t=d.template
 const cust=d.customer
 const name=(gu&&cust.nameGu?.trim())||cust.name.trim()
 const place=(gu&&cust.placeGu?.trim())||cust.place.trim()
 const discom=cust.discom?.trim()||'DGVCL'
 const genericDiscom=/\//.test(discom)
 const brands=d.system.brands.filter(Boolean)
 const wp=d.system.panelWpLabel?.trim()||String(d.system.panelWp)
 const validDays=Math.round((Date.parse(r.valid_until)-Date.parse(r.quote_date))/86400000)
 return {d,f,gu,L,t,name,place,discom,genericDiscom,brands,wp,
  no:r.quote_no,date:longDate(r.quote_date,lang),dateShort:shortDate(r.quote_date,lang),valid:longDate(r.valid_until,lang),validDays,
  K:f.kwpLabel,P:f.panelLabel,price:inr(f.price),sub:inr(f.subsidy),net:inr(f.net),central:inr(f.central),state:inr(f.state),bench:inr(f.benchmark),
  sign:{name:gu?(d.signatory.nameGu?`${d.signatory.nameGu} (${d.signatory.name})`:d.signatory.name):d.signatory.name,designation:gu?(d.signatory.designationGu||d.signatory.designation):d.signatory.designation},
  // the company the customer deals with, written in the customer's words
  ec:gu?(genericDiscom?'વીજ કંપની':discom):(genericDiscom?'the electricity company':discom),
  ecCap:gu?(genericDiscom?'વીજ કંપની':discom):(genericDiscom?'Electricity company':discom),
 }
}

const B=({children}:{children:ReactNode})=><b>{children}</b>

function Header({c}:{c:Ctx}){
 const sub=c.t==='village'?c.L('Village Solar Programme','ગામ સોલાર યોજના'):c.t==='society'?`${c.name||c.L('Society','સોસાયટી')}${c.place?`, ${c.place}`:''}`:c.L(`${c.d.customer.place||'Surat'} Residential`,`${c.place||'સુરત'} રહેણાંક`)
 return <div className="qHdr">
  <img className="qHdrLogo" src="/new-india-solar-full-logo.webp" alt="New India Solar Components"/>
  <div className="qHdrRef"><b>{c.L('Quotation','ભાવપત્રક')} {c.no}</b><span>{sub} · {c.dateShort}</span></div>
 </div>
}
function Footer({c,n,total,last}:{c:Ctx;n:number;total:number;last?:boolean}){
 return <div className="qFtr"><span><b>{COMPANY.name}</b> · {last?`${COMPANY.addressShort} · GSTIN ${COMPANY.gstin}`:`GSTIN ${COMPANY.gstin} · ${COMPANY.phone} · ${COMPANY.web}`}</span><span className="qPg">{n} / {total}</span></div>
}
function Page({c,n,total,children,last}:{c:Ctx;n:number;total:number;children:ReactNode;last?:boolean}){
 return <section className="qPage"><Header c={c}/><div className="qBody">{children}</div><Footer c={c} n={n} total={total} last={last}/></section>
}
function Sec({n,title,sub,children}:{n:number;title:ReactNode;sub?:ReactNode;children?:ReactNode}){
 return <div className="qSec"><h2><i>{n}</i>{title}</h2>{sub&&<p className="qSub">{sub}</p>}{children}</div>
}

function Panels(){
 return <svg className="qPanels" viewBox="0 0 260 170" aria-hidden="true">
  <defs><linearGradient id="qpg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2f5fb3"/><stop offset="1" stopColor="#13306b"/></linearGradient></defs>
  {[[18,12],[134,12],[4,84],[120,84]].map(([x,y],i)=><g key={i} transform={`translate(${x} ${y}) skewX(-12)`}>
   <rect width="108" height="64" rx="3" fill="url(#qpg)" stroke="#9db8e6" strokeWidth="1.4"/>
   {[27,54,81].map(v=><line key={v} x1={v} y1="0" x2={v} y2="64" stroke="#7fa0d8" strokeWidth=".7" opacity=".7"/>)}
   {[21,42].map(v=><line key={v} x1="0" y1={v} x2="108" y2={v} stroke="#7fa0d8" strokeWidth=".7" opacity=".7"/>)}
  </g>)}
  <path d="M30 160 L250 160" stroke="#1D9B54" strokeWidth="3"/>
  {[60,140,215].map(x=><line key={x} x1={x} y1="150" x2={x-6} y2="160" stroke="#9aa7b3" strokeWidth="3"/>)}
 </svg>
}

function Stamp(){
 return <svg className="qStamp" viewBox="0 0 200 200" aria-label="Company stamp">
  <defs><path id="qsTop" d="M30,100 a70,70 0 1,1 140,0"/><path id="qsBot" d="M24,100 a76,76 0 0,0 152,0"/></defs>
  <g fill="none" stroke="#2448a6" strokeWidth="3" opacity=".92"><circle cx="100" cy="100" r="92"/><circle cx="100" cy="100" r="58" strokeWidth="2"/></g>
  <g fill="#2448a6" opacity=".92" fontFamily="Poppins, Inter, sans-serif" fontWeight="700">
   <text fontSize="17" letterSpacing="2"><textPath href="#qsTop" startOffset="50%" textAnchor="middle">NEW INDIA SOLAR COMPONENTS</textPath></text>
   <text fontSize="17" letterSpacing="3"><textPath href="#qsBot" startOffset="50%" textAnchor="middle">★ SURAT · PVT LTD ★</textPath></text>
   <text x="100" y="94" fontSize="15" textAnchor="middle">NEW INDIA</text>
   <text x="100" y="112" fontSize="9.5" textAnchor="middle" fontWeight="600">AUTHORISED</text>
   <text x="100" y="124" fontSize="9.5" textAnchor="middle" fontWeight="600">SIGNATORY</text>
  </g>
 </svg>
}

function Bulb(){return <svg viewBox="0 0 48 48" className="qBulb" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="#0D1B2A"/><path d="M24 11a9 9 0 0 0-5 16.5V31h10v-3.5A9 9 0 0 0 24 11Z" fill="#FFB703"/><rect x="19.5" y="33" width="9" height="3" rx="1.5" fill="#FFB703"/></svg>}

/* ---------------- sections ---------------- */

function Cover({c}:{c:Ctx}){
 const {L,t}=c
 const village=t==='village',society=t==='society'
 const title=village?L(<>Rooftop Solar for<br/>Your Home — Pay Just <em>{c.net}</em></>,<>તમારા ઘર માટે રૂફટોપ સોલાર<br/>ફક્ત <em>{c.net}</em> માં</>)
  :society?L(<>Rooftop Solar<br/>Proposal for <em>Every Flat</em></>,<>દરેક ફ્લેટ માટે<br/><em>રૂફટોપ સોલાર</em> ભાવપત્રક</>)
  :L(<>Rooftop Solar for<br/>Your Home in <em>{c.d.customer.place||'Surat'}</em></>,<>તમારા ઘર માટે<br/>રૂફટોપ સોલાર, <em>{c.place||'સુરત'}</em></>)
 const lead=village?L(`A complete ${c.K} kWp grid-connected solar system on your roof, connected to your own electricity meter. Pay ${c.net} today; the rest is paid from your government subsidy.`,`તમારા ધાબા પર સંપૂર્ણ ${c.K} kWp ગ્રિડ-કનેક્ટેડ સોલાર સિસ્ટમ, તમારા પોતાના વીજ મીટર સાથે જોડાણ. આજે ફક્ત ${c.net} ચૂકવો; બાકીની રકમ તમારી સરકારી સબસિડીમાંથી ચૂકવાય છે.`)
  :society?L(`A ${c.K} kWp grid-connected solar system for each flat, installed on a heavy elevated structure on the society terrace and connected to the flat's own ${c.discom} meter.`,`દરેક ફ્લેટ માટે ${c.K} kWp ગ્રિડ-કનેક્ટેડ સોલાર સિસ્ટમ, સોસાયટીના ધાબા પર મજબૂત હેવી એલિવેટેડ સ્ટ્રક્ચર સાથે, ફ્લેટના પોતાના ${c.discom} મીટર સાથે જોડાણ.`)
  :L(`A complete ${c.K} kWp grid-connected solar system on your roof, connected to your own ${c.discom} meter. Net cost only ${c.net} after the government subsidy, which is paid directly into your bank account.`,`તમારા ધાબા પર સંપૂર્ણ ${c.K} kWp ગ્રિડ-કનેક્ટેડ સોલાર સિસ્ટમ, તમારા પોતાના ${c.discom} મીટર સાથે જોડાણ. સરકારી સબસિડી સીધી તમારા બેંક ખાતામાં આવે છે, એટલે ચોખ્ખો ખર્ચ ફક્ત ${c.net}.`)
 const prepared=village?(c.name?L(<>{c.name}{c.place?` · ${c.place}`:''}</>,<>{c.name}{c.place?` · ${c.place}`:''}</>):c.place?L(`Homeowners of ${c.place} · Village Solar Programme`,`${c.place} ગામના ઘરમાલિકો માટે · ગામ સોલાર યોજના`):L('Homeowners of every village · Village Solar Programme','દરેક ગામના ઘરમાલિકો માટે · ગામ સોલાર યોજના'))
  :society?L(`The Committee & Members, ${c.name||'the Society'}${c.place?`, ${c.place}`:''}`,`કમિટી અને સભ્યશ્રીઓ, ${c.name||'સોસાયટી'}${c.place?`, ${c.place}`:''}`)
  :(c.name?`${c.name}${c.place?` · ${c.place}`:''}`:L(`Homeowners of ${c.d.customer.place||'Surat'} · ${c.discom} area`,`${c.place||'સુરત'}ના ઘરમાલિકો માટે · ${c.discom} વિસ્તાર`))
 const kpis=[
  [society?L('System per flat','ફ્લેટ દીઠ સિસ્ટમ'):L('System size','સિસ્ટમ સાઇઝ'),`${c.K} kWp`,L(`${c.P} DCR panels`,`${c.P} DCR પેનલ`)],
  [L('System price','સિસ્ટમની કિંમત'),c.price,t==='retail'?L('All inclusive, with GST','GST સહિત, બધું સામેલ'):L('Including GST','GST સહિત')],
  [L('Govt. subsidy','સરકારી સબસિડી'),c.sub,village?L('Paid by cheque when it arrives','સબસિડી આવે ત્યારે ચેકથી'):society?L('Central + Gujarat state','કેન્દ્ર + ગુજરાત સરકાર'):L('Direct to your bank account','સીધી તમારા બેંક ખાતામાં')],
  [village?L('You pay today','આજે તમે ચૂકવો'):L('Net cost to you','તમારો ચોખ્ખો ખર્ચ'),c.net,village?L('No other payment','બીજી કોઈ ચુકવણી નહીં'):L('After subsidy','સબસિડી બાદ')],
 ]
 const usps=[
  [society?L(`${c.genericDiscom?'DISCOM':c.discom}-area vendor`,`${c.genericDiscom?'વીજ કંપની':c.discom} વિસ્તારના વેન્ડર`):L('Registered vendor','રજિસ્ટર્ડ વેન્ડર'),
   village?L('PM Surya Ghar vendor for PGVCL & DGVCL areas','PGVCL અને DGVCL વિસ્તાર માટે PM સૂર્ય ઘર વેન્ડર'):society?L('Registered PM Surya Ghar vendor for south Gujarat','દક્ષિણ ગુજરાત માટે PM સૂર્ય ઘર રજિસ્ટર્ડ વેન્ડર'):L(`PM Surya Ghar vendor for ${c.discom} (${c.d.customer.place||'Surat'}) area`,`${c.discom} (${c.place||'સુરત'}) વિસ્તાર માટે PM સૂર્ય ઘર વેન્ડર`)],
  [L('Own ACDB & DCDB','પોતાના ACDB અને DCDB'),L('Protection boxes made by NewIndia, 5-year warranty','ન્યૂ ઇન્ડિયા બનાવટના બોક્સ, 5 વર્ષની વોરંટી')],
  [society?L('Heavy HDGI structure','હેવી HDGI સ્ટ્રક્ચર'):L('HDGI structure','HDGI સ્ટ્રક્ચર'),society?L('Elevated, wind-rated, terrace stays usable below','ઊંચું, પવન સામે મજબૂત, નીચે ધાબું વાપરી શકાય'):L('Hot-dip galvanised, wind-rated, rust-free','હોટ-ડિપ ગેલ્વેનાઇઝ્ડ, પવન સામે મજબૂત, કાટ વગરનું')],
  [L('5 years free service','5 વર્ષ ફ્રી સર્વિસ'),L('Check-up every 6 months and breakdown support','દર 6 મહિને ચેક-અપ અને બ્રેકડાઉન સપોર્ટ')],
 ]
 return <section className="qPage qCover">
  <div className="qCoverTop">
   <div className="qLogoCard"><img src="/new-india-solar-full-logo.webp" alt="New India Solar Components"/></div>
   <div className="qMeta">
    <div>{L('Quotation no.','ભાવપત્રક નં.')} <b>{c.no}</b></div>
    <div>{L('Date','તારીખ')} <b>{c.date}</b></div>
    <div>{L('Valid until','માન્ય તારીખ સુધી')} <b>{c.valid}</b></div>
   </div>
  </div>
  <div className="qHero">
   <span className="qPill">{L('PM Surya Ghar · Gujarat State Top-up','PM સૂર્ય ઘર · ગુજરાત રાજ્ય ટોપ-અપ સબસિડી')}</span>
   <h1>{title}</h1>
   <div className="qHeroRow">
    <div>
     <p className="qLead">{lead}</p>
     <p className="qPrep">{L('Prepared for','આ ભાવપત્રક')}<br/><b>{prepared}</b></p>
    </div>
    <Panels/>
   </div>
  </div>
  <div className="qKpis">{kpis.map(([a,b,s],i)=><div key={i} className={i===3?'qKpi hi':'qKpi'}><small>{a}</small><b>{b}</b><span>{s}</span></div>)}</div>
  <div className="qUsps">{usps.map(([a,b],i)=><div key={i}><b>{a}</b>{b}</div>)}</div>
  {village&&c.d.terms.villageOffer&&<div className="qOfferBanner"><Bulb/><div><b>{L(`Village offer: ${c.d.terms.offerHomes} connections = ${c.d.terms.offerLights} FREE street lights`,`ગામ માટે ખાસ ઓફર: ${c.d.terms.offerHomes} કનેક્શન = ${c.d.terms.offerLights} સ્ટ્રીટ લાઇટ મફત`)}</b><span>{L(`When ${c.d.terms.offerHomes} homes in one village go solar with NewIndia, we give that village ${c.d.terms.offerLights} street lights free of cost.`,`એક જ ગામમાં ${c.d.terms.offerHomes} ઘર ન્યૂ ઇન્ડિયા સાથે સોલાર લગાવે, તો તે ગામને ${c.d.terms.offerLights} સ્ટ્રીટ લાઇટ વિના મૂલ્યે.`)}</span></div></div>}
  <div className="qCoverFtr">
   <div><b>{COMPANY.name}</b><br/>{COMPANY.address}</div>
   <div className="r"><b>{COMPANY.phone}</b> · <br/>{COMPANY.email}<br/>{COMPANY.web} · GSTIN {COMPANY.gstin}</div>
  </div>
 </section>
}

function Letter({c}:{c:Ctx}){
 const {L,t}=c,cu=c.d.customer
 const rows:[ReactNode,ReactNode][]=t==='village'
  ?[[L('Customer name','ગ્રાહકનું નામ'),c.name],[L('Village','ગામ'),c.place],[L('Taluka / District','તાલુકો / જિલ્લો'),cu.taluka],[L('Mobile','મોબાઇલ'),cu.mobile],[L('Consumer no.','ગ્રાહક નંબર'),cu.consumerNo],[L('Electricity company','વીજ કંપની'),c.discom]]
  :t==='society'
  ?[[L('Customer','ગ્રાહક'),`${c.name}${c.place?`, ${c.place}`:''}`],[L('Electricity company','વીજ કંપની'),c.discom],[L('Connection','જોડાણ'),L("Each flat's own meter (net metering)",'દરેક ફ્લેટનું પોતાનું મીટર (નેટ મીટરિંગ)')],[L('Type of offer','ઓફરનો પ્રકાર'),L('Design, supply, installation, testing & commissioning','ડિઝાઇન, સપ્લાય, ઇન્સ્ટોલેશન, ટેસ્ટિંગ અને કમિશનિંગ')],[L('Valid until','માન્યતા'),L(`${c.valid} (${c.validDays} days)`,`${c.valid} સુધી (${c.validDays} દિવસ)`)],...(cu.flats?[[L('Flats','ફ્લેટ'),`${cu.flats}`] as [ReactNode,ReactNode]]:[])]
  :[[L('Customer name','ગ્રાહકનું નામ'),c.name],[L('Address / area','સરનામું / વિસ્તાર'),cu.address],[L('City','શહેર'),c.place],[L('Mobile','મોબાઇલ'),cu.mobile],[L('Consumer no.','ગ્રાહક નંબર'),cu.consumerNo],[L('Electricity company','વીજ કંપની'),c.discom]]
 const scheme=L(<><B>PM Surya Ghar: Muft Bijli Yojana</B> and the <B>Gujarat State Rooftop Top-up</B> (GR dated 22 Oct 2026)</>,<><B>PM સૂર્ય ઘર: મુફ્ત બિજલી યોજના</B> અને <B>ગુજરાત રાજ્ય રૂફટોપ ટોપ-અપ</B> (GR તા. 22 ઓક્ટો. 2026)</>)
 const body=t==='village'?<>
   <p>{L('Dear Homeowner,','આદરણીય ઘરમાલિકશ્રી,')}</p>
   <p>{L(<>Thank you for your interest in rooftop solar. Under {scheme}, a {c.K} kWp system costs your family only <B>{c.net}</B>.</>,<>રૂફટોપ સોલારમાં રસ લેવા બદલ આભાર. {scheme} હેઠળ {c.K} kWp સિસ્ટમ તમારા પરિવારને ફક્ત <B>{c.net}</B> માં પડે છે.</>)}</p>
   <p>{L(<>You pay {c.net} at registration. NewIndia installs the complete system. When the government subsidy reaches your bank account, the subsidy amount is paid to NewIndia by the cheques you give at installation. <B>There is no other payment.</B></>,<>રજિસ્ટ્રેશન વખતે તમે {c.net} ચૂકવો. ન્યૂ ઇન્ડિયા સંપૂર્ણ સિસ્ટમ લગાવે છે. સરકારી સબસિડી તમારા બેંક ખાતામાં આવે ત્યારે, ઇન્સ્ટોલેશન વખતે આપેલા ચેકથી સબસિડીની રકમ ન્યૂ ઇન્ડિયાને મળે છે. <B>બીજી કોઈ ચુકવણી નથી.</B></>)}</p>
  </>:t==='society'?<>
   <p>{L('Dear Committee Members,','આદરણીય કમિટી સભ્યશ્રીઓ,')}</p>
   <p>{L(<>Thank you for the opportunity to quote for rooftop solar at {c.name||'your society'}. We propose a separate {c.K} kWp system for each participating flat, on a shared heavy elevated structure on the terrace, under {scheme}.</>,<>{c.name||'આપની સોસાયટી'} માટે રૂફટોપ સોલારનો ભાવ આપવાની તક બદલ આભાર. અમે દરેક જોડાનાર ફ્લેટ માટે અલગ {c.K} kWp સિસ્ટમ, ધાબા પર સંયુક્ત હેવી એલિવેટેડ સ્ટ્રક્ચર પર, {scheme} હેઠળ આપવાની દરખાસ્ત કરીએ છીએ.</>)}</p>
   <p>{L(<>Each flat applies on the national portal against its own {c.discom} meter and receives the full subsidy in its own bank account. NewIndia handles the paperwork, {c.discom} approvals, installation and subsidy follow-up from start to finish.</>,<>દરેક ફ્લેટ પોતાના {c.discom} મીટર પર નેશનલ પોર્ટલમાં અરજી કરે છે અને પૂરી સબસિડી પોતાના બેંક ખાતામાં મેળવે છે. કાગળકામ, {c.discom} મંજૂરી, ઇન્સ્ટોલેશન અને સબસિડી ફોલો-અપ — બધું ન્યૂ ઇન્ડિયા સંભાળે છે.</>)}</p>
  </>:<>
   <p>{c.name?L(`Dear ${c.name},`,`આદરણીય ${c.name},`):L('Dear Homeowner,','આદરણીય ઘરમાલિકશ્રી,')}</p>
   <p>{L(<>Thank you for your interest in rooftop solar. Under {scheme}, your home gets <B>{c.sub}</B> in government subsidy on a {c.K} kWp system.</>,<>રૂફટોપ સોલારમાં રસ લેવા બદલ આભાર. {scheme} હેઠળ {c.K} kWp સિસ્ટમ પર તમારા ઘરને <B>{c.sub}</B> સરકારી સબસિડી મળે છે.</>)}</p>
   <p>{L(<>You pay the all-inclusive price of {c.price} at registration. NewIndia installs the complete system and handles {c.discom} and the subsidy paperwork. The subsidy is paid <B>directly into your own bank account</B>, so your net cost is only <B>{c.net}</B>.</>,<>રજિસ્ટ્રેશન વખતે તમે બધું સામેલ {c.price} ની કિંમત ચૂકવો. ન્યૂ ઇન્ડિયા સંપૂર્ણ સિસ્ટમ લગાવે છે અને {c.discom} તથા સબસિડીનું કાગળકામ સંભાળે છે. સબસિડી <B>સીધી તમારા પોતાના બેંક ખાતામાં</B> આવે છે, એટલે તમારો ચોખ્ખો ખર્ચ ફક્ત <B>{c.net}</B>.</>)}</p>
  </>
 return <div className="qLetterRow">
  <div className="qLetter">{body}</div>
  <table className="qCust"><tbody>{rows.map(([k,v],i)=><tr key={i}><th>{k}</th><td>{v||''}</td></tr>)}</tbody></table>
 </div>
}

function PriceSection({c,n}:{c:Ctx;n:number}){
 const {L,t,f}=c,village=t==='village',society=t==='society'
 const sub=village?L(`The system price equals the government's benchmark cost for ${c.K} kWp, so your share is the lowest the scheme allows.`,`સિસ્ટમની કિંમત ${c.K} kWp માટે સરકારના બેન્ચમાર્ક ખર્ચ જેટલી જ છે, એટલે યોજનામાં શક્ય સૌથી ઓછો તમારો હિસ્સો.`)
  :society?L(`Same price for any of the ${c.brands.length===1?'':c.brands.length+' '}panel brands. Subsidy is calculated on ${c.K} kWp${c.d.system.panelWpLabel?'':` (${c.P})`}.`,`${c.brands.length>1?`બધી ${c.brands.length} પેનલ બ્રાન્ડ`:'પેનલ બ્રાન્ડ'} માટે એક જ કિંમત. સબસિડી ${c.K} kWp${c.d.system.panelWpLabel?'':` (${c.P})`} પર ગણવામાં આવે છે.`)
  :L(`All-inclusive price with GST, structure and installation. Subsidy is calculated on ${c.K} kWp (${c.P}).`,`GST, સ્ટ્રક્ચર અને ઇન્સ્ટોલેશન સહિત બધું સામેલ કિંમત. સબસિડી ${c.K} kWp (${c.P}) પર ગણવામાં આવે છે.`)
 const payback=f.paybackMonths?L(`≈ ${f.paybackMonths} months`,`≈ ${f.paybackMonths} મહિનામાં`):'—'
 return <Sec n={n} title={society?L('Price per flat','ફ્લેટ દીઠ કિંમત'):L('Price and subsidy','કિંમત અને સબસિડી')} sub={sub}>
  <div className="qPriceGrid">
   <div className="qPc">
    <div className="qPcHead"><b>{L(`${c.K} kWp on-grid system`,`${c.K} kWp ઓન-ગ્રિડ સિસ્ટમ`)}</b><span>{c.P} DCR</span></div>
    <div className="qRow sub2"><span>{L(`MNRE benchmark cost (${c.K} kWp)`,`MNRE બેન્ચમાર્ક ખર્ચ (${c.K} kWp)`)}</span><span className="v">{c.bench}</span></div>
    <div className="qRow total"><span>{L('Total system price (incl. GST)','સિસ્ટમની કુલ કિંમત (GST સહિત)')}</span><span className="v">{c.price}</span></div>
    <div className="qRow minus"><span>{L('Central subsidy (PM Surya Ghar)','કેન્દ્ર સરકારની સબસિડી (PM સૂર્ય ઘર)')}</span><span className="v">− {c.central}</span></div>
    <div className="qRow minus"><span>{L('Gujarat state top-up subsidy','ગુજરાત રાજ્ય ટોપ-અપ સબસિડી')}</span><span className="v">− {c.state}</span></div>
    <div className="qRow minus strong"><span>{L('Total subsidy','કુલ સબસિડી')}</span><span className="v">− {c.sub}</span></div>
    <div className="qRow net"><span>{village?L('You pay (only payment)','તમે ચૂકવો (એકમાત્ર ચુકવણી)'):L('Net cost to you after subsidy','સબસિડી બાદ તમારો ચોખ્ખો ખર્ચ')}</span><span className="v">{c.net}</span></div>
   </div>
   <div className="qPc">
    <div className="qPcHead"><b>{village?L(`Where ${c.price} comes from`,`${c.price} કોણ ચૂકવે છે`):L(`Where your ${c.price} goes`,`તમારા ${c.price} ની વહેંચણી`)}</b></div>
    <div className="qSplit"><div className="bar"><div className="s" style={{width:`${f.govtShare}%`}}/><div className="c" style={{width:`${f.youShare}%`}}/></div>
     <div className="qLegend"><span><i className="s"/>{village?L(`Govt. subsidy ${c.sub} (${f.govtShare}%)`,`સરકારી સબસિડી ${c.sub} (${f.govtShare}%)`):t==='retail'?L(`Govt. pays back ${c.sub} (${f.govtShare}%)`,`સરકાર પાછા આપે ${c.sub} (${f.govtShare}%)`):L(`Govt. pays ${c.sub} (${f.govtShare}%)`,`સરકાર ${c.sub} (${f.govtShare}%)`)}</span><span><i className="c"/>{L('You','તમે')} {c.net}</span></div></div>
    <div className="qRow"><span>{L('Monthly bill saving','માસિક બિલ બચત')}</span><span className="v">≈ {inr(f.saving.monthLo)}–{f.saving.monthHi.toLocaleString('en-IN')}</span></div>
    <div className="qRow"><span>{village?L(`${c.net} recovered in`,`${c.net} પાછા`):L('Net cost recovered in','ચોખ્ખો ખર્ચ પાછો')}</span><span className="v">{payback}</span></div>
    <div className="qRow"><span>{L('Panel life','પેનલનું આયુષ્ય')}</span><span className="v">{L('25+ years','25+ વર્ષ')}</span></div>
   </div>
  </div>
  {society?<div className="qNotes">
   <div className="qNote"><b>{L('Society total','સોસાયટીનો કુલ ખર્ચ')}</b>{f.society?L(`${c.price} × ${f.society.flats} flats = ${inr(f.society.total)}; net ${inr(f.society.net)} after subsidy. Each flat applies separately on the portal.`,`${c.price} × ${f.society.flats} ફ્લેટ = ${inr(f.society.total)}; સબસિડી બાદ ચોખ્ખો ${inr(f.society.net)}. દરેક ફ્લેટ પોર્ટલ પર અલગ અરજી કરે છે.`):L('Price per flat × number of flats that register. Each flat applies separately on the portal.','ફ્લેટ દીઠ કિંમત × રજિસ્ટર થનાર ફ્લેટની સંખ્યા. દરેક ફ્લેટ પોર્ટલ પર અલગ અરજી કરે છે.')}</div>
   <div className="qNote"><b>{L('Subsidy','સબસિડી')}</b>{L("Set by the government and paid to the flat owner's bank account after commissioning, subject to portal approval.",'સરકાર નક્કી કરે છે અને કમિશનિંગ પછી પોર્ટલ મંજૂરીને આધીન ફ્લેટ માલિકના બેંક ખાતામાં જમા થાય છે.')}</div>
   <div className="qNote"><b>{L('Gujarat top-up','ગુજરાત ટોપ-અપ')}</b>{L('For systems up to 2.18 kWp commissioned from 22 Oct 2026. No extra capacity can be added for 3 years.','22 ઓક્ટો. 2026 થી કમિશન થયેલી 2.18 kWp સુધીની સિસ્ટમ માટે. 3 વર્ષ સુધી વધારાની ક્ષમતા ઉમેરી શકાશે નહીં.')}</div>
  </div>
  :village?<div className="qHow">
   <div className="qHp today"><small>{L('Step 1 · At registration','પગલું 1 · રજિસ્ટ્રેશન વખતે')}</small><b>{c.net}</b><span>{L('Your only payment, by cash receipt, UPI or bank transfer','તમારી એકમાત્ર ચુકવણી — રસીદ સાથે રોકડ, UPI કે બેંક ટ્રાન્સફર')}</span></div>
   <div className="qHp"><small>{L('Step 2 · At installation','પગલું 2 · ઇન્સ્ટોલેશન વખતે')}</small><b>{L('2 cheques','2 ચેક')}</b><span>{L(`${c.central} (central) and ${c.state} (state), held safely by NewIndia`,`${c.central} (કેન્દ્ર) અને ${c.state} (રાજ્ય), ન્યૂ ઇન્ડિયા પાસે સુરક્ષિત`)}</span></div>
   <div className="qHp"><small>{L('Step 3 · When subsidy arrives','પગલું 3 · સબસિડી આવે ત્યારે')}</small><b>{c.sub}</b><span>{L('Cheques deposited only after the subsidy reaches your account','સબસિડી તમારા ખાતામાં આવે પછી જ ચેક જમા')}</span></div>
  </div>
  :<div className="qHow">
   <div className="qHp today"><small>{L('Step 1 · At registration','પગલું 1 · રજિસ્ટ્રેશન વખતે')}</small><b>{c.price}</b><span>{L('100% advance, by bank transfer, UPI or cheque','100% એડવાન્સ — બેંક ટ્રાન્સફર, UPI કે ચેકથી')}</span></div>
   <div className="qHp"><small>{L('Step 2 · Installation','પગલું 2 · ઇન્સ્ટોલેશન')}</small><b>{L(`${c.d.terms.installDays} days`,`${c.d.terms.installDays} દિવસ`)}</b><span>{L(`Within ${c.d.terms.installDays} working days of ${c.discom} feasibility approval`,`${c.discom} ફિઝિબિલિટી મંજૂરીના ${c.d.terms.installDays} કામકાજના દિવસમાં`)}</span></div>
   <div className="qHp"><small>{L('Step 3 · After commissioning','પગલું 3 · કમિશનિંગ પછી')}</small><b>{c.sub}</b><span>{L('Subsidy credited directly to your own bank account','સબસિડી સીધી તમારા પોતાના બેંક ખાતામાં જમા')}</span></div>
  </div>}
 </Sec>
}

function OfferSection({c,n}:{c:Ctx;n:number}){
 const {L}=c,h=c.d.terms.offerHomes,l=c.d.terms.offerLights
 return <Sec n={n} title={L('Special village offer','ગામ માટે ખાસ ઓફર')}>
  <div className="qOffer">
   <div className="qOfferTop"><Bulb/><div><h3>{L(<>{h} connections in your village =<br/>{l} street lights FREE</>,<>તમારા ગામમાં {h} કનેક્શન =<br/>{l} સ્ટ્રીટ લાઇટ મફત</>)}</h3><p>{L(`Bring your neighbours together. When ${h} homes in a single village go solar with NewIndia, the whole village benefits.`,`પડોશીઓને સાથે લાવો. એક જ ગામમાં ${h} ઘર ન્યૂ ઇન્ડિયા સાથે સોલાર લગાવે, તો આખા ગામને ફાયદો.`)}</p></div></div>
   <div className="qOfferNums">
    <div><b>{h}</b>{L('homes in one village install solar with NewIndia','એક જ ગામના ઘર ન્યૂ ઇન્ડિયા સાથે સોલાર લગાવે')}</div>
    <div><b>{l}</b>{L('street lights given to the village free of cost','સ્ટ્રીટ લાઇટ ગામને વિના મૂલ્યે')}</div>
    <div><b>₹0</b>{L('cost to the village or the gram panchayat','ગામ કે ગ્રામ પંચાયતને કોઈ ખર્ચ નહીં')}</div>
   </div>
   <ul>
    <li>{L(`Counted village by village: ${h} rooftop systems commissioned by NewIndia under this programme in the same village.`,`ગામ દીઠ ગણતરી: આ યોજના હેઠળ એક જ ગામમાં ન્યૂ ઇન્ડિયા દ્વારા ${h} રૂફટોપ સિસ્ટમ કમિશન થયેલી હોવી જોઈએ.`)}</li>
    <li>{L(`Street lights are installed at locations agreed with the sarpanch / gram panchayat after the ${h}th system is commissioned.`,`${h}મી સિસ્ટમ કમિશન થયા પછી સરપંચ / ગ્રામ પંચાયત સાથે નક્કી કરેલી જગ્યાએ સ્ટ્રીટ લાઇટ લગાવવામાં આવશે.`)}</li>
    <li>{L('The offer cannot be exchanged for cash or a discount on any individual system.','આ ઓફરના બદલે રોકડ કે કોઈ સિસ્ટમ પર ડિસ્કાઉન્ટ મળશે નહીં.')}</li>
   </ul>
  </div>
 </Sec>
}

function BrandsSection({c,n}:{c:Ctx;n:number}){
 const {L,t}=c,society=t==='society',letters='ABCDEFGH'
 return <Sec n={n} title={L('Choose your panel brand','તમારી પેનલ બ્રાન્ડ પસંદ કરો')} sub={society?L("Each flat picks one brand on the order form. All are Indian-made DCR panels on the government's ALMM list, as the subsidy requires.",'દરેક ફ્લેટ ઓર્ડર ફોર્મમાં એક બ્રાન્ડ પસંદ કરે છે. બધી ભારતીય બનાવટની DCR પેનલ છે, સરકારની ALMM યાદીમાં — સબસિડી માટે જરૂરી.'):L("Pick one brand on the order form. All are Indian-made DCR panels on the government's ALMM list, as the subsidy requires.",'ઓર્ડર ફોર્મમાં એક બ્રાન્ડ પસંદ કરો. બધી ભારતીય બનાવટની DCR પેનલ છે, સરકારની ALMM યાદીમાં — સબસિડી માટે જરૂરી.')}>
  <div className="qBrands" style={{gridTemplateColumns:`repeat(${Math.min(4,Math.max(1,c.brands.length))},1fr)`}}>
   {c.brands.map((b,i)=><div className="qBrand" key={b+i}><span className="tag">{L('Option','વિકલ્પ')} {letters[i]||i+1}</span><h3>{b}</h3><ul>
    <li>{society&&c.d.system.panelWpLabel?`${c.wp} Wp`:L(`${c.wp} Wp × ${c.d.system.panelCount} panels`,`${c.wp} Wp × ${c.d.system.panelCount} પેનલ`)}</li>
    <li>{L('DCR, ALMM-listed','DCR, ALMM યાદીમાં')}</li><li>{L('Warranty as per brand card','બ્રાન્ડ કાર્ડ મુજબ વોરંટી')}</li></ul></div>)}
  </div>
  <p className="qSmall">{c.d.system.panelWpLabel?L(`The exact wattage (${c.wp.replace(/[–-]/,' or ')} Wp) depends on the brand's stock at dispatch and is confirmed before installation. ${society?'Each flat receives':'You receive'} the panel serial numbers and the manufacturer's DCR certificate for ${society?'its':'your'} subsidy claim.`,`ચોક્કસ વોટેજ (${c.wp.replace(/[–-]/,' કે ')} Wp) ડિસ્પેચ સમયે બ્રાન્ડના સ્ટોક પર આધાર રાખે છે અને ઇન્સ્ટોલેશન પહેલાં નક્કી થાય છે. ${society?'દરેક ફ્લેટને':'તમને'} સબસિડી દાવા માટે પેનલના સીરીયલ નંબર અને ઉત્પાદકનું DCR પ્રમાણપત્ર મળે છે.`)
   :L(`${society?'Each flat receives':'You receive'} the panel serial numbers and the manufacturer's DCR certificate, both needed for ${society?'its':'your'} subsidy claim.`,`સબસિડી દાવા માટે જરૂરી પેનલના સીરીયલ નંબર અને ઉત્પાદકનું DCR પ્રમાણપત્ર ${society?'દરેક ફ્લેટને':'તમને'} મળશે.`)}</p>
 </Sec>
}

function SavingsSection({c,n}:{c:Ctx;n:number}){
 const {L,t,f}=c,u=f.units,rate=c.d.terms.unitRate,y=c.d.terms.yieldPerKw
 const where=t==='village'?L('Gujarat','ગુજરાત'):L(c.d.customer.place||'Surat',c.place||'સુરત')
 return <Sec n={n} title={t==='society'?L('Expected generation & savings (per flat)','અંદાજિત ઉત્પાદન અને બચત (ફ્લેટ દીઠ)'):L('Expected generation & savings','અંદાજિત ઉત્પાદન અને બચત')}>
  <div className="qStats">
   <div className="qStat"><small>{L('Per day','દૈનિક')}</small><b>≈ {u.day} {L('units','યુનિટ')}</b><span>{L('kWh generated','kWh ઉત્પાદન')}</span></div>
   <div className="qStat"><small>{L('Per month','માસિક')}</small><b>{u.monthLo}–{u.monthHi}</b><span>{L('units generated','યુનિટ ઉત્પાદન')}</span></div>
   <div className="qStat g"><small>{L('Saving / month','માસિક બચત')}</small><b>{inr(f.saving.month)}+</b><span>{L(`at ≈ ₹${rate} per unit`,`≈ ₹${rate} પ્રતિ યુનિટ`)}</span></div>
   <div className="qStat g"><small>{L('Saving / year','વાર્ષિક બચત')}</small><b>{inr(f.saving.year)}+</b><span>≈ {u.yearLo.toLocaleString('en-IN')}–{u.yearHi.toLocaleString('en-IN')} {L('units','યુનિટ')}</span></div>
  </div>
  <p className="qSmall">{L(`Estimates assume ≈ ${y} units per kWp per day in ${where}, a south-facing shadow-free ${t==='society'?'terrace':'roof'} and a residential rate of ≈ ₹${rate}/unit. Actual generation depends on weather, shading, cleaning and use. Unused units are settled under ${c.genericDiscom?"the electricity company's":c.discom} net-metering rules.`,`અંદાજ: ${where}માં ≈ ${y} યુનિટ પ્રતિ kWp પ્રતિ દિવસ, દક્ષિણ તરફ છાંયડા વગરનું ધાબું અને રહેણાંક દર ≈ ₹${rate}/યુનિટ. વાસ્તવિક ઉત્પાદન હવામાન, છાંયડો, સફાઈ અને વપરાશ પર આધારિત. ન વપરાયેલા યુનિટનો હિસાબ ${c.genericDiscom?'વીજ કંપનીના':c.discom} નેટ-મીટરિંગ નિયમો મુજબ.`)}</p>
 </Sec>
}

function ScopeSection({c,n}:{c:Ctx;n:number}){
 const {L,t}=c,society=t==='society',m=c.d.terms.acCableM,ec=c.ec
 const inc=society?[
  L('Terrace site survey, shadow check and panel layout with space for each flat','ધાબાનો સાઇટ સર્વે, છાંયડાની તપાસ અને દરેક ફ્લેટ માટે જગ્યા સાથે પેનલ લેઆઉટ'),
  L('PM Surya Ghar portal registration, vendor selection and application for each flat','દરેક ફ્લેટ માટે PM સૂર્ય ઘર પોર્ટલ રજિસ્ટ્રેશન, વેન્ડર પસંદગી અને અરજી'),
  L(`${c.discom} feasibility, agreement, net-meter application and inspection follow-up`,`${c.discom} ફિઝિબિલિટી, એગ્રીમેન્ટ, નેટ-મીટર અરજી અને ઇન્સ્પેક્શન ફોલો-અપ`),
  L('Supply of all materials in the bill of materials, with transport to the society','સામાનની યાદી મુજબનો બધો સામાન, સોસાયટી સુધી ટ્રાન્સપોર્ટ સાથે'),
  L('Heavy elevated structure: fabrication, erection and anchoring','હેવી એલિવેટેડ સ્ટ્રક્ચર: ફેબ્રિકેશન, ઊભું કરવું અને એન્કરિંગ'),
  L(`Electrical work: panels, inverter, ACDB, DCDB, earthing, LA and cable to each meter (up to ${m} m)`,`ઇલેક્ટ્રિકલ કામ: પેનલ, ઇન્વર્ટર, ACDB, DCDB, અર્થિંગ, LA અને દરેક મીટર સુધી કેબલ (${m} મીટર સુધી)`),
  L("Testing, commissioning and monitoring app setup on the owner's phone",'ટેસ્ટિંગ, કમિશનિંગ અને માલિકના ફોનમાં મોનિટરિંગ એપ સેટઅપ'),
  L('Commissioning documents upload and subsidy claim follow-up','કમિશનિંગ દસ્તાવેજો અપલોડ અને સબસિડી દાવાનું ફોલો-અપ'),
  L(`${c.discom} application fees and stamp paper for the agreement`,`${c.discom} અરજી ફી અને એગ્રીમેન્ટ માટે સ્ટેમ્પ પેપર`),
 ]:[
  L('Roof survey, shadow check and panel layout','ધાબાનો સર્વે, છાંયડાની તપાસ અને પેનલ લેઆઉટ'),
  L('PM Surya Ghar portal registration, vendor selection and application','PM સૂર્ય ઘર પોર્ટલ રજિસ્ટ્રેશન, વેન્ડર પસંદગી અને અરજી'),
  L(`${c.genericDiscom?'Electricity company':c.discom} feasibility, agreement, net-meter application and inspection follow-up`,`${c.genericDiscom?'વીજ કંપનીની':c.discom} ફિઝિબિલિટી, એગ્રીમેન્ટ, નેટ-મીટર અરજી અને ઇન્સ્પેક્શન ફોલો-અપ`),
  L('Supply of all materials in the bill of materials, with transport to your home','સામાનની યાદી મુજબનો બધો સામાન, તમારા ઘર સુધી ટ્રાન્સપોર્ટ સાથે'),
  L('Structure fabrication, erection and anchoring','સ્ટ્રક્ચર ફેબ્રિકેશન, ઊભું કરવું અને એન્કરિંગ'),
  L(`Electrical work: panels, inverter, ACDB, DCDB, earthing, LA and cable to the meter (up to ${m} m)`,`ઇલેક્ટ્રિકલ કામ: પેનલ, ઇન્વર્ટર, ACDB, DCDB, અર્થિંગ, LA અને મીટર સુધી કેબલ (${m} મીટર સુધી)`),
  L('Testing, commissioning and monitoring app setup on your phone','ટેસ્ટિંગ, કમિશનિંગ અને તમારા ફોનમાં મોનિટરિંગ એપ સેટઅપ'),
  L('Commissioning documents upload and subsidy claim follow-up','કમિશનિંગ દસ્તાવેજો અપલોડ અને સબસિડી દાવાનું ફોલો-અપ'),
  L('Application fees and stamp paper for the agreement','અરજી ફી અને એગ્રીમેન્ટ માટે સ્ટેમ્પ પેપર'),
 ]
 const cus=society?[
  L('Committee NOC for terrace use and agreed space per flat','ધાબાના ઉપયોગ માટે કમિટીનું NOC અને ફ્લેટ દીઠ નક્કી જગ્યા'),
  L('Safe terrace access and material storage during installation','ઇન્સ્ટોલેશન દરમિયાન ધાબા સુધી સુરક્ષિત પહોંચ અને સામાન રાખવાની જગ્યા'),
  L(`RCCB/ELCB at the meter, if ${c.discom} asks at inspection`,`${c.discom} ઇન્સ્પેક્શનમાં માંગે તો મીટર પાસે RCCB/ELCB`),
  L('Wi-Fi at the flat for inverter monitoring','ઇન્વર્ટર મોનિટરિંગ માટે ફ્લેટમાં Wi-Fi'),
  L(`Meter shifting, meter-box change or extra wiring asked by ${c.discom}`,`${c.discom} માંગે તેવું મીટર શિફ્ટિંગ, મીટર-બોક્સ ફેરફાર કે વધારાનું વાયરિંગ`),
  L('Space for earthing pits; opening in paved ground','અર્થિંગ ખાડા માટે જગ્યા; પાકા ફ્લોરમાં ખોદાણની વ્યવસ્થા'),
 ]:[
  L('A shadow-free roof with safe access during installation','છાંયડા વગરનું ધાબું અને ઇન્સ્ટોલેશન દરમિયાન સુરક્ષિત પહોંચ'),
  L(`RCCB/ELCB at the meter, if ${ec} asks at inspection`,`ઇન્સ્પેક્શનમાં ${ec} માંગે તો મીટર પાસે RCCB/ELCB`),
  L('Wi-Fi or mobile hotspot for inverter monitoring','ઇન્વર્ટર મોનિટરિંગ માટે Wi-Fi અથવા મોબાઇલ હોટસ્પોટ'),
  L(`Meter shifting or extra wiring asked by ${ec}`,`${ec} માંગે તેવું મીટર શિફ્ટિંગ કે વધારાનું વાયરિંગ`),
  L('Space for earthing pits near the house','ઘર પાસે અર્થિંગ ખાડા માટે જગ્યા'),
 ]
 const ext=[
  L(`AC cable runs beyond ${m} m to the meter`,`મીટર સુધી ${m} મીટરથી વધુ AC કેબલ`),
  society?L('Structure taller than standard, terrace repair or waterproofing','સ્ટાન્ડર્ડથી ઊંચું સ્ટ્રક્ચર, ધાબાનું રિપેર કે વોટરપ્રૂફિંગ'):L('Structure taller than standard, or roof repair','સ્ટાન્ડર્ડથી ઊંચું સ્ટ્રક્ચર, કે ધાબાનું રિપેર'),
  society?L('Civil pedestals or beams if the slab cannot take anchors','સ્લેબ એન્કર ન લઈ શકે તો સિવિલ પેડેસ્ટલ કે બીમ'):L('Civil pedestals if the roof cannot take anchors','ધાબું એન્કર ન લઈ શકે તો સિવિલ પેડેસ્ટલ'),
 ]
 return <Sec n={n} title={L('Scope of work','કામનો વ્યાપ')}>
  <div className="qScope">
   <div className="qSbox inc"><h3><i>✓</i>{L('Included in the price (NewIndia scope)','કિંમતમાં સામેલ (ન્યૂ ઇન્ડિયાની જવાબદારી)')}</h3><ul>{inc.map((x,i)=><li key={i}>{x}</li>)}</ul></div>
   <div>
    <div className="qSbox cus"><h3><i>•</i>{society?L('Arranged by society / flat owner','સોસાયટી / ફ્લેટ માલિકની જવાબદારી'):L('Arranged by the homeowner','ઘરમાલિકની જવાબદારી')}</h3><ul>{cus.map((x,i)=><li key={i}>{x}</li>)}</ul></div>
    <div className="qSbox ext"><h3><i>+</i>{L('Extra only if needed (agreed in writing)','જરૂર પડે તો જ વધારાનો ચાર્જ (લેખિતમાં નક્કી)')}</h3><ul>{ext.map((x,i)=><li key={i}>{x}</li>)}</ul></div>
   </div>
  </div>
 </Sec>
}

function BomSection({c,n}:{c:Ctx;n:number}){
 const {L,t,d}=c,society=t==='society',s=d.system,m=d.terms.acCableM
 const nos=(k:number)=>L(`${k} ${k===1?'no.':'nos.'}`,`${k} નંગ`),asReq=L('As required','જરૂર મુજબ')
 const phase=s.phase==='three'?L('Three-phase','થ્રી-ફેઝ'):L('Single-phase','સિંગલ-ફેઝ'),phaseLower=s.phase==='three'?L('three-phase','થ્રી-ફેઝ'):L('single-phase','સિંગલ-ફેઝ')
 const where=t==='village'?L('Gujarat','ગુજરાતની'):L(d.customer.place||'Surat',`${c.place||'સુરત'}ની`)
 const newIndia=L('NewIndia (L&T / Havells components)','ન્યૂ ઇન્ડિયા (L&T / Havells કમ્પોનન્ટ)')
 const rows:[ReactNode,ReactNode,ReactNode,ReactNode][]=[
  [L('Solar PV panels','સોલાર PV પેનલ'),L(`${c.wp} Wp, DCR, ALMM-listed`,`${c.wp} Wp, DCR, ALMM યાદીમાં`),nos(s.panelCount),<>{c.brands.join(' / ')}{c.brands.length>1?L(" (customer's choice)",' (ગ્રાહકની પસંદગી)'):''}</>],
  [L('On-grid inverter','ઓન-ગ્રિડ ઇન્વર્ટર'),L(`${s.inverterKw} kW ${phaseLower} grid-tie, MPPT range matched to a ${s.panelCount}-panel string, Wi-Fi monitoring with mobile app`,`${s.inverterKw} kW ${phaseLower} ગ્રિડ-ટાઇ, ${s.panelCount}-પેનલ સ્ટ્રિંગ માટે યોગ્ય MPPT રેન્જ, મોબાઇલ એપ સાથે Wi-Fi મોનિટરિંગ`),nos(1),s.inverterMakes],
  [society?L('Heavy elevated structure','હેવી એલિવેટેડ સ્ટ્રક્ચર'):L('Mounting structure','માઉન્ટિંગ સ્ટ્રક્ચર'),society?L(`Hot-dip galvanised (HDGI, min. 80 micron zinc). Columns 80×40×2.5 mm, rafters 60×40×2 mm, purlins 40×40×2 mm. Base plates with anchor fasteners on the terrace slab. Designed for ${d.customer.place||'Surat'} wind speed (IS 875 Part 3)`,`હોટ-ડિપ ગેલ્વેનાઇઝ્ડ (HDGI, ઓછામાં ઓછું 80 માઇક્રોન ઝિંક). કોલમ 80×40×2.5 mm, રાફ્ટર 60×40×2 mm, પર્લિન 40×40×2 mm. ધાબાના સ્લેબ પર એન્કર ફાસ્ટનર સાથે બેઝ પ્લેટ. ${where} પવન ઝડપ માટે ડિઝાઇન (IS 875 ભાગ 3)`)
   :L(`Hot-dip galvanised (HDGI, min. 80 micron zinc). Columns 80×40×2.5 mm, rafters 60×40×2 mm, purlins 40×40×2 mm. Anchored to the roof slab. Designed for ${t==='village'?'Gujarat':d.customer.place||'Surat'} wind speed (IS 875 Part 3)`,`હોટ-ડિપ ગેલ્વેનાઇઝ્ડ (HDGI, ઓછામાં ઓછું 80 માઇક્રોન ઝિંક). કોલમ 80×40×2.5 mm, રાફ્ટર 60×40×2 mm, પર્લિન 40×40×2 mm. ધાબાના સ્લેબ પર એન્કર. ${where} પવન ઝડપ માટે ડિઝાઇન (IS 875 ભાગ 3)`),L('1 set','1 સેટ'),L('Apollo / Tata Structura / equivalent HDGI','Apollo / Tata Structura / સમકક્ષ HDGI')],
  [L('Structure fasteners','સ્ટ્રક્ચર ફાસ્ટનર'),L('SS 304 nuts, bolts, mid and end clamps','SS 304 નટ, બોલ્ટ, મિડ અને એન્ડ ક્લેમ્પ'),asReq,L('Standard SS 304','સ્ટાન્ડર્ડ SS 304')],
  ['DCDB',L('1-in-1-out, 1000 V DC, IP65 enclosure, DC SPD and fuse protection','1-ઇન-1-આઉટ, 1000 V DC, IP65 એન્ક્લોઝર, DC SPD અને ફ્યુઝ પ્રોટેક્શન'),nos(1),newIndia],
  ['ACDB',L(`${phase}, MCB + AC SPD, IP65 enclosure`,`${phase}, MCB + AC SPD, IP65 એન્ક્લોઝર`),nos(1),newIndia],
  [L('DC cable','DC કેબલ'),L('4 sq mm copper solar cable, UV-protected, EN 50618','4 sq mm કોપર સોલાર કેબલ, UV-પ્રોટેક્ટેડ, EN 50618'),asReq,'Polycab / KEI'],
  [L('AC cable','AC કેબલ'),society?L(`4 sq mm copper, inverter to the flat's ${c.discom} meter, up to ${m} m included`,`4 sq mm કોપર, ઇન્વર્ટરથી ફ્લેટના ${c.discom} મીટર સુધી, ${m} મીટર સુધી સામેલ`):L(`4 sq mm copper, inverter to the electricity meter, up to ${m} m included`,`4 sq mm કોપર, ઇન્વર્ટરથી વીજ મીટર સુધી, ${m} મીટર સુધી સામેલ`),asReq,'Polycab / RR Kabel / KEI'],
  [L('MC4 connectors','MC4 કનેક્ટર'),L('1000 V DC, IP67, male–female pairs','1000 V DC, IP67, મેલ–ફીમેલ જોડી'),asReq,L('Elmex / equivalent','Elmex / સમકક્ષ')],
  [L('Earthing','અર્થિંગ'),society?L('Copper-bonded rod 14 mm × 1.2 m with earthing compound and chamber, 2 sets per system (DC and AC)','કોપર-બોન્ડેડ રોડ 14 mm × 1.2 m, અર્થિંગ કમ્પાઉન્ડ અને ચેમ્બર સાથે, સિસ્ટમ દીઠ 2 સેટ (DC અને AC)'):L('Copper-bonded rod 14 mm × 1.2 m with earthing compound and chamber (DC, AC and LA)','કોપર-બોન્ડેડ રોડ 14 mm × 1.2 m, અર્થિંગ કમ્પાઉન્ડ અને ચેમ્બર સાથે (DC, AC અને LA)'),society?L('2 sets','2 સેટ'):L('3 sets','3 સેટ'),L('Standard ISI','સ્ટાન્ડર્ડ ISI')],
  [L('Earthing wire','અર્થિંગ વાયર'),L('6 sq mm copper, green','6 sq mm કોપર, લીલો'),asReq,'Polycab'],
  [L('Lightning arrester','લાઇટનિંગ એરેસ્ટર'),society?L('Copper LA with 16 sq mm aluminium down-conductor and its own earthing (shared per terrace section)','16 sq mm એલ્યુમિનિયમ ડાઉન-કંડક્ટર અને અલગ અર્થિંગ સાથે કોપર LA (ધાબાના વિભાગ દીઠ સંયુક્ત)'):L('Copper LA with 16 sq mm aluminium down-conductor','16 sq mm એલ્યુમિનિયમ ડાઉન-કંડક્ટર સાથે કોપર LA'),society?asReq:nos(1),L('Standard ISI','સ્ટાન્ડર્ડ ISI')],
  [L('Conduit & accessories','કન્ડ્યુટ અને એસેસરીઝ'),society?L('25 mm PVC/UV conduit, SS cable ties, cable trays and saddles','25 mm PVC/UV કન્ડ્યુટ, SS કેબલ ટાઇ, કેબલ ટ્રે અને સેડલ'):L('25 mm PVC/UV conduit, SS cable ties and saddles','25 mm PVC/UV કન્ડ્યુટ, SS કેબલ ટાઇ અને સેડલ'),asReq,L('Polycab / standard','Polycab / સ્ટાન્ડર્ડ')],
  [L('Net meter','નેટ મીટર'),c.genericDiscom?L('Bi-directional meter, supplied and tested through the electricity company','બાય-ડાયરેક્શનલ મીટર, વીજ કંપની મારફતે પૂરું પાડેલું અને ટેસ્ટ કરેલું'):L(`Bi-directional meter, supplied and tested through ${c.discom}`,`બાય-ડાયરેક્શનલ મીટર, ${c.discom} મારફતે પૂરું પાડેલું અને ટેસ્ટ કરેલું`),nos(1),L(`${c.discom}-approved`,`${c.discom} માન્ય`)],
 ]
 return <Sec n={n} title={society?L('Bill of materials (per flat)','સામાનની યાદી (ફ્લેટ દીઠ)'):L('Bill of materials','સામાનની યાદી')} sub={society?L('Reputed brands only. Every system is labelled with its flat number on the structure, inverter and both boxes.','ફક્ત જાણીતી બ્રાન્ડ. દરેક સિસ્ટમ પર સ્ટ્રક્ચર, ઇન્વર્ટર અને બંને બોક્સ પર ફ્લેટ નંબરનું લેબલ.'):L('Reputed brands only, all included in the price.','ફક્ત જાણીતી બ્રાન્ડ, બધું કિંમતમાં સામેલ.')}>
  <table className="qTable qBom"><thead><tr><th>#</th><th>{L('Item','વસ્તુ')}</th><th>{L('Specification','વિગત')}</th><th>{L('Qty','જથ્થો')}</th><th>{L('Make','બ્રાન્ડ')}</th></tr></thead>
   <tbody>{rows.map((r,i)=><tr key={i}><td>{i+1}</td><td><b>{r[0]}</b></td><td>{r[1]}</td><td>{r[2]}</td><td className="mk">{r[3]}</td></tr>)}</tbody></table>
 </Sec>
}

function PaymentSection({c,n}:{c:Ctx;n:number}){
 const {L,t}=c
 if(t==='village')return <Sec n={n} title={L('Payment terms','ચુકવણીની શરતો')}>
  <div className="qPay"><div className="big"><small>{L('Your only payment','તમારી એકમાત્ર ચુકવણી')}</small>{c.net}</div><ul>
   <li>{L(`Pay ${c.net} at registration — this is your full share of the system price`,`રજિસ્ટ્રેશન વખતે ${c.net} ચૂકવો — સિસ્ટમની કિંમતમાં આ જ તમારો પૂરો હિસ્સો`)}</li>
   <li>{L('At installation, give 2 cheques for the subsidy amounts, made out to NewIndia','ઇન્સ્ટોલેશન વખતે સબસિડીની રકમના 2 ચેક ન્યૂ ઇન્ડિયાના નામે આપો')}</li>
   <li>{L('NewIndia deposits each cheque only after that subsidy reaches your bank account, and informs you first','સબસિડી તમારા બેંક ખાતામાં આવે પછી જ, તમને જાણ કરીને, ન્યૂ ઇન્ડિયા ચેક જમા કરશે')}</li>
   <li>{L(`Full refund of ${c.net} if ${c.ec} rejects technical feasibility`,`${c.ec} ટેકનિકલ ફિઝિબિલિટી નામંજૂર કરે તો ${c.net} પૂરા પરત`)}</li>
  </ul></div>
  <div className="qCheques">
   <div className="qHp"><small>{L('Cheque 1 · Central subsidy (PM Surya Ghar)','ચેક 1 · કેન્દ્ર સરકારની સબસિડી (PM સૂર્ય ઘર)')}</small><b>{c.central}</b><span>{L('Deposited after the central subsidy is credited to you','કેન્દ્રની સબસિડી તમારા ખાતામાં જમા થયા પછી')}</span></div>
   {c.f.state>0&&<div className="qHp"><small>{L('Cheque 2 · Gujarat state top-up','ચેક 2 · ગુજરાત રાજ્ય ટોપ-અપ')}</small><b>{c.state}</b><span>{L('Deposited after the state subsidy is credited to you','રાજ્યની સબસિડી તમારા ખાતામાં જમા થયા પછી')}</span></div>}
  </div>
  <p className="qSmall">{L("Pay only to NewIndia's company bank account, or to an authorised NewIndia person who gives a signed receipt. A cheque that bounces must be paid again by the customer, with any bank charges. If the government changes the subsidy before commissioning, NewIndia will inform you in writing before installation, and you may cancel with a full refund.",'ચુકવણી ફક્ત ન્યૂ ઇન્ડિયાના કંપની બેંક ખાતામાં, અથવા સહી કરેલી રસીદ આપનાર અધિકૃત વ્યક્તિને જ કરવી. ચેક બાઉન્સ થાય તો બેંક ચાર્જ સહિત રકમ ગ્રાહકે ફરી ચૂકવવાની રહેશે. કમિશનિંગ પહેલાં સરકાર સબસિડી બદલે તો ન્યૂ ઇન્ડિયા ઇન્સ્ટોલેશન પહેલાં લેખિતમાં જાણ કરશે, અને તમે પૂરા રિફંડ સાથે રદ કરી શકશો.')}</p>
 </Sec>
 const society=t==='society'
 return <Sec n={n} title={L('Payment terms','ચુકવણીની શરતો')}>
  <div className="qPay"><div className="big"><small>{L('100% advance at registration','રજિસ્ટ્રેશન સમયે 100% એડવાન્સ')}</small>{c.price}</div><ul>
   <li>{society?L('Full system price including GST, paid at registration, before installation','GST સહિત સિસ્ટમની પૂરી કિંમત, રજિસ્ટ્રેશન સમયે, ઇન્સ્ટોલેશન પહેલાં'):L('Full all-inclusive price with GST, paid at registration, before installation','GST સહિત બધું સામેલ પૂરી કિંમત, રજિસ્ટ્રેશન સમયે, ઇન્સ્ટોલેશન પહેલાં')}</li>
   <li>{society?L(`Government pays the ${c.sub} subsidy directly into the flat owner's bank account after commissioning — net cost ${c.net}`,`કમિશનિંગ પછી સરકાર ${c.sub} સબસિડી સીધી ફ્લેટ માલિકના બેંક ખાતામાં જમા કરે છે — ચોખ્ખો ખર્ચ ${c.net}`):L(`Government pays the ${c.sub} subsidy directly into your bank account after commissioning — net cost ${c.net}`,`કમિશનિંગ પછી સરકાર ${c.sub} સબસિડી સીધી તમારા બેંક ખાતામાં જમા કરે છે — ચોખ્ખો ખર્ચ ${c.net}`)}</li>
   {!society&&<li>{L('NewIndia files and follows up the subsidy claim for you','સબસિડી દાવો ન્યૂ ઇન્ડિયા તમારા વતી ફાઇલ કરે છે અને ફોલો-અપ કરે છે')}</li>}
   <li>{society?L(`Full refund if ${c.discom} rejects technical feasibility for the flat`,`${c.discom} ફ્લેટ માટે ટેકનિકલ ફિઝિબિલિટી નામંજૂર કરે તો પૂરી રકમ પરત`):L(`Full refund if ${c.discom} rejects technical feasibility`,`${c.discom} ટેકનિકલ ફિઝિબિલિટી નામંજૂર કરે તો પૂરી રકમ પરત`)}</li>
   {society&&<li>{L("Pay only to NewIndia's company bank account, or to an authorised person who gives a signed receipt",'ચુકવણી ફક્ત ન્યૂ ઇન્ડિયાના કંપની બેંક ખાતામાં, અથવા સહી કરેલી રસીદ આપનાર અધિકૃત વ્યક્તિને જ કરવી')}</li>}
  </ul></div>
  <p className="qSmall">{society?L('NewIndia files and follows up the subsidy claim. The subsidy is paid by the government; its timing depends on the portal and the bank.','સબસિડી દાવો ન્યૂ ઇન્ડિયા ફાઇલ કરે છે અને ફોલો-અપ કરે છે. સબસિડી સરકાર ચૂકવે છે; તેનો સમય પોર્ટલ અને બેંક પર આધાર રાખે છે.'):L("Pay only to NewIndia's company bank account, or to an authorised NewIndia person who gives a signed receipt. The subsidy is paid by the government; its timing depends on the portal and the bank.",'ચુકવણી ફક્ત ન્યૂ ઇન્ડિયાના કંપની બેંક ખાતામાં, અથવા સહી કરેલી રસીદ આપનાર અધિકૃત વ્યક્તિને જ કરવી. સબસિડી સરકાર ચૂકવે છે; તેનો સમય પોર્ટલ અને બેંક પર આધાર રાખે છે.')}</p>
 </Sec>
}

function ProcessSection({c,n}:{c:Ctx;n:number}){
 const {L,t}=c,society=t==='society',days=c.d.terms.installDays,dc=c.genericDiscom?null:c.discom
 const steps:[ReactNode,ReactNode][]=[
  [L('Eligibility & documents','પાત્રતા અને દસ્તાવેજ'),society?L('Collected at a society registration camp','સોસાયટી રજિસ્ટ્રેશન કેમ્પમાં એકત્ર'):t==='village'?L('Collected at the village solar camp','ગામના સોલાર કેમ્પમાં એકત્ર'):L('Collected at your home or our office','તમારા ઘરે અથવા અમારી ઓફિસમાં એકત્ર')],
  [L('Portal registration','પોર્ટલ રજિસ્ટ્રેશન'),society?L('PM Surya Ghar account for each flat','દરેક ફ્લેટ માટે PM સૂર્ય ઘર એકાઉન્ટ'):L('Your PM Surya Ghar account','તમારું PM સૂર્ય ઘર એકાઉન્ટ')],
  [L('Application & vendor','અરજી અને વેન્ડર'),L('NewIndia selected as vendor','ન્યૂ ઇન્ડિયા વેન્ડર તરીકે પસંદ')],
  [society&&dc?L(`${dc} feasibility`,`${dc} ફિઝિબિલિટી`):L('Feasibility','ફિઝિબિલિટી'),society?L('Technical approval for each meter','દરેક મીટર માટે ટેકનિકલ મંજૂરી'):L('Technical approval for your meter','તમારા મીટર માટે ટેકનિકલ મંજૂરી')],
  [L('Survey & agreement','સર્વે અને એગ્રીમેન્ટ'),society?L('Terrace layout final, agreements signed','ધાબાનું લેઆઉટ નક્કી, એગ્રીમેન્ટ સહી'):L('Roof layout final, agreement signed','ધાબાનું લેઆઉટ નક્કી, એગ્રીમેન્ટ સહી')],
  [L('Installation','ઇન્સ્ટોલેશન'),L(`Within ${days} working days of step 4`,`પગલું 4 પછી ${days} કામકાજના દિવસમાં`)],
  [L('Net-meter application','નેટ-મીટર અરજી'),society&&dc?L(`Filed with ${dc} after installation`,`ઇન્સ્ટોલેશન પછી ${dc} માં ફાઇલ`):L('Filed after installation','ઇન્સ્ટોલેશન પછી ફાઇલ')],
  [L('Inspection & commissioning','ઇન્સ્પેક્શન અને કમિશનિંગ'),society&&dc?L(`${dc} inspects and fits net meter`,`${dc} તપાસ કરી નેટ મીટર લગાવે`):L('Net meter fitted','નેટ મીટર લાગે')],
  [L('Subsidy & handover','સબસિડી અને હેન્ડઓવર'),L('Claim filed, app and warranty papers handed over','દાવો ફાઇલ, એપ અને વોરંટી કાગળો સોંપણી')],
 ]
 const ecApproval=c.genericDiscom?L("the electricity company's feasibility approval",'વીજ કંપનીની ફિઝિબિલિટી મંજૂરી'):L(`${c.discom} feasibility approval`,`${c.discom} ફિઝિબિલિટી મંજૂરી`)
 return <Sec n={n} title={L('Installation process & timeline','ઇન્સ્ટોલેશન પ્રક્રિયા અને સમયપત્રક')} sub={<>{L(<>Installation is complete within {days} working days of {ecApproval}.</>,<>{ecApproval}ના {days} કામકાજના દિવસમાં ઇન્સ્ટોલેશન પૂર્ણ.</>)}{society&&L(` Inspection, net metering and subsidy follow ${c.discom}'s and the government's timelines.`,` ઇન્સ્પેક્શન, નેટ મીટરિંગ અને સબસિડી ${c.discom} અને સરકારના સમય મુજબ.`)}</>}>
  <div className="qSteps">{steps.map(([a,b],i)=><div key={i} className={i===5||i===8?'qStep hi':'qStep'}><b>{a}</b>{b}</div>)}</div>
  {society&&<p className="qCallout">{L('NewIndia shares a weekly status update with the society committee until the last flat is commissioned.','છેલ્લા ફ્લેટનું કમિશનિંગ થાય ત્યાં સુધી ન્યૂ ઇન્ડિયા દર અઠવાડિયે સોસાયટી કમિટીને સ્ટેટસ અપડેટ આપશે.')}</p>}
 </Sec>
}

function WarrantySection({c,n}:{c:Ctx;n:number}){
 const {L,t}=c
 const rows:[ReactNode,ReactNode,ReactNode][]=[
  [L('Solar panels','સોલાર પેનલ'),L("Product and performance warranty as per the brand's warranty card",'બ્રાન્ડના વોરંટી કાર્ડ મુજબ પ્રોડક્ટ અને પર્ફોર્મન્સ વોરંટી'),c.brands.join(' / ')],
  [L('Inverter','ઇન્વર્ટર'),L('10 years (manufacturer warranty)','10 વર્ષ (ઉત્પાદકની વોરંટી)'),L('Inverter manufacturer','ઇન્વર્ટર ઉત્પાદક')],
  [L('NewIndia ACDB & DCDB','ન્યૂ ઇન્ડિયા ACDB અને DCDB'),L('5 years','5 વર્ષ'),L('NewIndia Solar','ન્યૂ ઇન્ડિયા સોલાર')],
  [L('Workmanship, structure & wiring','કારીગરી, સ્ટ્રક્ચર અને વાયરિંગ'),L('5 years','5 વર્ષ'),L('NewIndia Solar','ન્યૂ ઇન્ડિયા સોલાર')],
  [L('Free service','ફ્રી સર્વિસ'),L('5 years: a check-up visit every 6 months and breakdown support','5 વર્ષ: દર 6 મહિને ચેક-અપ વિઝિટ અને બ્રેકડાઉન સપોર્ટ'),L('NewIndia Solar','ન્યૂ ઇન્ડિયા સોલાર')],
 ]
 const start=t==='village'?L(`The warranty starts once ${c.net} is paid and both subsidy cheques are cleared.`,`${c.net} ચૂકવ્યા પછી અને બંને સબસિડી ચેક ક્લિયર થયા પછી વોરંટી શરૂ થાય છે.`):L(`The warranty starts once the full payment of ${c.price} has been received.`,`${c.price} ની પૂરી ચુકવણી મળ્યા પછી વોરંટી શરૂ થાય છે.`)
 return <Sec n={n} title={L('Warranty & service','વોરંટી અને સર્વિસ')}>
  <table className="qTable qWar"><thead><tr><th>{L('Item','વસ્તુ')}</th><th>{L('Warranty','વોરંટી')}</th><th>{L('Given by','કોના તરફથી')}</th></tr></thead>
   <tbody>{rows.map((r,i)=><tr key={i}><td><b>{r[0]}</b></td><td>{r[1]}</td><td className="mk">{r[2]}</td></tr>)}</tbody></table>
  <p className="qSmall">{t==='society'?L("NewIndia handles all warranty claims on the flat owner's behalf, including claims with the panel and inverter makers.",'પેનલ અને ઇન્વર્ટર ઉત્પાદક સાથેના દાવા સહિત બધા વોરંટી દાવા ન્યૂ ઇન્ડિયા ફ્લેટ માલિક વતી સંભાળે છે.'):L('NewIndia handles all warranty claims for you.','બધા વોરંટી દાવા ન્યૂ ઇન્ડિયા તમારા વતી સંભાળે છે.')} {L('Not covered: damage from not cleaning the panels, natural disasters, fire, theft, or changes or repairs by anyone other than NewIndia.','વોરંટીમાં સામેલ નથી: પેનલ સાફ ન કરવાથી નુકસાન, કુદરતી આફત, આગ, ચોરી, અથવા ન્યૂ ઇન્ડિયા સિવાય અન્ય કોઈ દ્વારા ફેરફાર કે રિપેર.')} {start}</p>
 </Sec>
}

function BankSection({c,n}:{c:Ctx;n:number}){
 const {L}=c,b=COMPANY.bank
 return <Sec n={n} title={L('Bank details','બેંક વિગત')}>
  <div className="qBank"><div className="bh">{L('Bank details for payment','ચુકવણી માટે બેંક વિગત')}</div>
   {[[L('Account name','ખાતાનું નામ'),b.account],[L('Bank & branch','બેંક અને શાખા'),b.bank],[L('Account number','ખાતા નંબર'),b.number],['IFSC',b.ifsc]].map(([k,v],i)=><div className="br" key={i}><span>{k}</span><b>{v}</b></div>)}
  </div>
 </Sec>
}

function DocsSection({c,n}:{c:Ctx;n:number}){
 const {L,t}=c,society=t==='society'
 const docs=[society&&!c.genericDiscom?L(`Latest ${c.discom} light bill`,`છેલ્લું ${c.discom} લાઇટ બિલ`):L('Latest electricity (light) bill','છેલ્લું લાઇટ બિલ'),L('Aadhaar card','આધાર કાર્ડ'),L('PAN card','PAN કાર્ડ'),L('Cancelled cheque or bank passbook photo','કેન્સલ ચેક અથવા બેંક પાસબુકનો ફોટો'),L('Property tax (vero) bill','મિલકત વેરા (વેરો) બિલ'),L('Passport-size photo','પાસપોર્ટ સાઇઝ ફોટો'),L('Mobile number and email ID','મોબાઇલ નંબર અને ઇમેઇલ ID')]
 const area=t==='village'?L('PGVCL & DGVCL areas','PGVCL અને DGVCL વિસ્તાર'):L(`${c.genericDiscom?'DGVCL':c.discom} area${society?'s':''}`,`${c.genericDiscom?'DGVCL':c.discom} વિસ્તાર`)
 const why=[L(`Registered PM Surya Ghar vendor for ${area}`,`${area} માટે PM સૂર્ય ઘર રજિસ્ટર્ડ વેન્ડર`),L('Own-make ACDB & DCDB protection boxes','પોતાની બનાવટના ACDB અને DCDB બોક્સ'),
  ...(t==='village'?[L(`You pay only ${c.net} — we wait for the subsidy`,`તમે ફક્ત ${c.net} ચૂકવો — સબસિડીની રાહ અમે જોઈએ`)]:t==='retail'?[L(`Full subsidy of ${c.sub} straight to your account`,`${c.sub} ની પૂરી સબસિડી સીધી તમારા ખાતામાં`)]:[]),
  L('Single point of contact from application to subsidy','અરજીથી સબસિડી સુધી એક જ સંપર્ક'),
  ...(t==='village'&&c.d.terms.villageOffer?[L(`${c.d.terms.offerLights} free street lights for every village with ${c.d.terms.offerHomes} connections`,`${c.d.terms.offerHomes} કનેક્શનવાળા દરેક ગામને ${c.d.terms.offerLights} સ્ટ્રીટ લાઇટ મફત`)]:[]),
  ...(t==='retail'?[L(`${c.d.customer.place||'Surat'}-based team for fast service`,`ઝડપી સર્વિસ માટે સુરત સ્થિત ટીમ`)]:[]),
 ]
 return <Sec n={n} title={L('Documents required','જરૂરી દસ્તાવેજો')}>
  <div className="qTwo">
   <div className="qDlist"><h3>{society?L('From each flat owner','દરેક ફ્લેટ માલિક પાસેથી'):L('From the homeowner','ઘરમાલિક પાસેથી')}</h3><ol>{docs.map((x,i)=><li key={i}>{x}</li>)}</ol><p className="hint">{L('The name on the light bill must match the bank account.','લાઇટ બિલ પરનું નામ બેંક ખાતા સાથે મેળ ખાતું હોવું જોઈએ.')}</p></div>
   <div>
    {society&&<div className="qDlist"><h3>{L('From the society','સોસાયટી પાસેથી')}</h3><ol><li>{L('Committee NOC or resolution allowing solar on the terrace','ધાબા પર સોલાર માટે કમિટીનું NOC અથવા ઠરાવ')}</li><li>{L('Agreed terrace layout, with space allocated to each flat','દરેક ફ્લેટની જગ્યા સાથે નક્કી કરેલ ધાબાનું લેઆઉટ')}</li></ol></div>}
    <div className="qDlist"><h3>{L('Why NewIndia','ન્યૂ ઇન્ડિયા શા માટે')}</h3><ol>{why.map((x,i)=><li key={i}>{x}</li>)}</ol></div>
   </div>
  </div>
 </Sec>
}

function AcceptanceSection({c,n}:{c:Ctx;n:number}){
 const {L,t}=c,society=t==='society',village=t==='village'
 const intro=village?L(`This quotation is valid until ${c.valid}. Prices may change after that date, if the government changes the scheme, or if the site survey finds different conditions.`,`આ ભાવપત્રક ${c.valid} સુધી માન્ય છે. ત્યાર પછી, સરકાર યોજનામાં ફેરફાર કરે, અથવા સાઇટ સર્વેમાં અલગ પરિસ્થિતિ જણાય તો કિંમત બદલાઈ શકે છે.`)
  :L(`This quotation is valid until ${c.valid}. Prices may change after that date, ${society?'or if the site survey finds conditions different from those assumed here':'if the government changes the scheme, or if the site survey finds different conditions'}.`,`આ ભાવપત્રક ${c.valid} સુધી માન્ય છે. ત્યાર પછી, ${society?'અથવા સાઇટ સર્વેમાં અલગ પરિસ્થિતિ જણાય તો,':'સરકાર યોજનામાં ફેરફાર કરે, અથવા સાઇટ સર્વેમાં અલગ પરિસ્થિતિ જણાય તો'} કિંમત બદલાઈ શકે છે.`)
 const sys=L(`${c.K} kWp on-grid rooftop solar system, complete as per bill of materials`,`${c.K} kWp ઓન-ગ્રિડ રૂફટોપ સોલાર સિસ્ટમ, સામાનની યાદી મુજબ સંપૂર્ણ`)
 const split=c.f.state>0?L(`central ${c.central} + Gujarat state ${c.state}`,`કેન્દ્ર ${c.central} + ગુજરાત ${c.state}`):L(`central ${c.central}`,`કેન્દ્ર ${c.central}`)
 const rows:[ReactNode,ReactNode,string?][]=village?[
  [sys,L(`${c.price} incl. GST`,`${c.price} GST સહિત`)],
  [L(`Paid from subsidy by cheque (${split})`,`સબસિડીમાંથી ચેકથી (${split})`),c.sub,'minus'],
  [L('Paid by the homeowner at registration — only payment','રજિસ્ટ્રેશન વખતે ઘરમાલિક ચૂકવે — એકમાત્ર ચુકવણી'),c.net,'strong'],
 ]:[
  [sys,L(`${c.price} incl. GST`,`${c.price} GST સહિત`)],
  [society?L(`Government subsidy (${split}), paid to the owner`,`સરકારી સબસિડી (${split}), માલિકને સીધી`):L(`Government subsidy (${split}), paid to you`,`સરકારી સબસિડી (${split}), તમને સીધી`),`− ${c.sub}`,'minus'],
  [society?L('Net cost to the flat owner after subsidy','સબસિડી બાદ ફ્લેટ માલિકનો ચોખ્ખો ખર્ચ'):L('Net cost to you after subsidy','સબસિડી બાદ તમારો ચોખ્ખો ખર્ચ'),c.net,'strong'],
  ...(society&&c.f.society?[[L(`Society total for ${c.f.society.flats} flats (net ${inr(c.f.society.net)} after subsidy)`,`${c.f.society.flats} ફ્લેટ માટે સોસાયટીનો કુલ ખર્ચ (સબસિડી બાદ ચોખ્ખો ${inr(c.f.society.net)})`),inr(c.f.society.total)] as [ReactNode,ReactNode]]:[]),
 ]
 const cust=c.d.customer
 return <Sec n={n} title={L('Acceptance','સ્વીકૃતિ')} sub={intro}>
  <table className="qTable qSum"><thead><tr><th>{society?L('Summary of offer (per flat)','ઓફરનો સારાંશ (ફ્લેટ દીઠ)'):L('Summary of offer','ઓફરનો સારાંશ')}</th><th>{L('Amount','રકમ')}</th></tr></thead>
   <tbody>{rows.map(([a,b,k],i)=><tr key={i} className={k}><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
  {c.d.notes?.trim()&&<p className="qCallout">{c.d.notes}</p>}
  <div className="qSign">
   <div className="qSbx"><h3>{L(`For ${COMPANY.name}`,`${COMPANY.name} વતી`)}</h3>
    <div className="ln"><span>{L('Name','નામ')}</span><i>{c.sign.name}</i></div>
    <div className="ln"><span>{L('Designation','હોદ્દો')}</span><i>{c.sign.designation}</i></div>
    <div className="ln"><span>{L('Date','તારીખ')}</span><i>{c.date}</i></div>
    <div className="qStampBox"><Stamp/></div>
   </div>
   <div className="qSbx"><h3>{society?L(`For ${c.name||'the Society'}`,`${c.name||'સોસાયટી'} વતી`):L('Homeowner','ઘરમાલિક')}</h3>
    <div className="ln"><span>{L('Name','નામ')}</span><i>{society?'':c.name}</i></div>
    <div className="ln"><span>{society?L('Designation (Chairman / Secretary)','હોદ્દો (પ્રમુખ / મંત્રી)'):village?L('Village','ગામ'):L('Address','સરનામું')}</span><i>{society?'':village?c.place:[cust.address,c.place].filter(Boolean).join(', ')}</i></div>
    <div className="ln"><span>{L('Date','તારીખ')}</span><i/></div>
    <div className="qSignBox">{society?L('Signature & society stamp','સહી અને સોસાયટીનો સિક્કો'):L('Customer signature','ગ્રાહકની સહી')}</div>
   </div>
  </div>
  <div className="qThanks"><div><b>{L('Thank you for choosing clean energy.','સ્વચ્છ ઊર્જા પસંદ કરવા બદલ આભાર.')}</b><span>{society?L('Questions about this quotation? Our team will visit the society and explain every detail.','આ ભાવપત્રક વિશે પ્રશ્ન છે? અમારી ટીમ સોસાયટીની મુલાકાત લઈને દરેક વિગત સમજાવશે.'):village?L('Questions? Call us or visit the NewIndia solar camp in your village.','પ્રશ્ન છે? અમને ફોન કરો અથવા તમારા ગામના ન્યૂ ઇન્ડિયા સોલાર કેમ્પની મુલાકાત લો.'):L('Questions? Call us and our team will visit your home.','પ્રશ્ન છે? અમને ફોન કરો, અમારી ટીમ તમારા ઘરે આવશે.')}</span></div>
   <div className="c"><b>{COMPANY.phone}</b><br/>{COMPANY.email}<br/>{COMPANY.web}</div></div>
 </Sec>
}

/* ---------------- page plan ---------------- */

type Part={key:string;el:(n:number)=>ReactNode}
export default function QuotationDocument({record,lang}:{record:Pick<QuoteRecord,'quote_no'|'quote_date'|'valid_until'|'data'>;lang:QuoteLang}){
 const c=context(record,lang),t=c.t
 let sec=0
 const S=(key:string,Comp:(p:{c:Ctx;n:number})=>ReactNode):Part=>({key,el:(n:number)=><Comp key={key} c={c} n={n}/>})
 const letter:Part={key:'letter',el:()=> <Letter key="letter" c={c}/>}
 const plan:Part[][]=t==='village'?[
  [letter,S('price',PriceSection)],
  [...(c.d.terms.villageOffer?[S('offer',OfferSection)]:[]),S('brands',BrandsSection),S('savings',SavingsSection)],
  [S('bom',BomSection)],
  [S('scope',ScopeSection),S('payment',PaymentSection)],
  [S('process',ProcessSection),S('warranty',WarrantySection),S('bank',BankSection)],
  [S('docs',DocsSection),S('accept',AcceptanceSection)],
 ]:t==='society'?[
  [letter,S('price',PriceSection),S('brands',BrandsSection)],
  [S('bom',BomSection)],
  [S('scope',ScopeSection),S('process',ProcessSection)],
  [S('payment',PaymentSection),S('savings',SavingsSection),S('warranty',WarrantySection),S('bank',BankSection)],
  [S('docs',DocsSection),S('accept',AcceptanceSection)],
 ]:[
  [letter,S('price',PriceSection)],
  [S('brands',BrandsSection),S('savings',SavingsSection),S('scope',ScopeSection)],
  [S('bom',BomSection)],
  [S('payment',PaymentSection),S('process',ProcessSection),S('warranty',WarrantySection)],
  [S('bank',BankSection),S('docs',DocsSection)],
  [S('accept',AcceptanceSection)],
 ]
 const total=plan.length+1
 return <div className={`nisQuote ${lang==='gu'?'gu':'en'} t-${t}`} lang={lang==='gu'?'gu':'en'}>
  <Cover c={c}/>
  {plan.map((parts,i)=><Page key={i} c={c} n={i+2} total={total} last={i===plan.length-1}>{parts.map(p=>p.key==='letter'?p.el(0):p.el(++sec))}</Page>)}
 </div>
}
