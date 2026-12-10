'use client'

import {useEffect,useMemo,useState} from 'react'
import {Calculator,Copy,MessageCircle,Sun} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {SURYA_GHAR_RULES,calcSuryaGharSubsidy,normalizeMobile,whatsappLink,type HouseholdCategory} from '../../../lib/surya-ghar-campaign'
import {DEFAULT_ABHIYAN_CONTENT,mergeAbhiyanContent} from '../../../lib/abhiyan-content'
import {SYSTEM_SIZES,parseKw} from '../../../lib/campaign-lead-entry'

const money=(n:number)=>`₹${Math.round(n).toLocaleString('en-IN')}`
const TABLE=[1,1.09,2,2.18,3,3.27,4,5,6,7,8,9,10]

/** Subsidy for any size, savings, vendor price difference, and a Gujarati WhatsApp message to send the household. */
export default function SubsidyCalcTab({flash,setErr}:{flash:(m:string)=>void;setErr:(m:string)=>void}){
 const [kwText,setKwText]=useState('2.18'),[cat,setCat]=useState<HouseholdCategory>('general'),[price,setPrice]=useState(''),[mobile,setMobile]=useState(''),[name,setName]=useState('')
 const [rate,setRate]=useState(DEFAULT_ABHIYAN_CONTENT.calculator.ratePerUnit),[units,setUnits]=useState(DEFAULT_ABHIYAN_CONTENT.calculator.unitsPerKwPerDay)
 useEffect(()=>{void (async()=>{const {data}=await supabase.from('cms_settings').select('value').eq('key','abhiyan').maybeSingle();const c=mergeAbhiyanContent(data?.value).calculator;setRate(c.ratePerUnit);setUnits(c.unitsPerKwPerDay)})()},[])
 const kw=parseKw(kwText)||0
 const s=useMemo(()=>calcSuryaGharSubsidy(kw,cat),[kw,cat])
 const vendor=Number(price)||0
 const extra=vendor>s.benchmark?vendor-s.benchmark:0
 const pays=s.householdPays+extra
 const monthlyUnits=Math.round(kw*units*30),monthlySaving=Math.round(monthlyUnits*rate),yearly=monthlySaving*12
 const payback=yearly?pays/yearly:0
 const message=`નમસ્તે ${name||''}🙏\nન્યૂ ઇન્ડિયા સોલાર – PM સૂર્ય ઘર + ગુજરાત સરકાર સબસિડી\n\n☀️ સિસ્ટમ: ${kw} kW\nકુલ કિંમત (બેંચમાર્ક): ${money(s.benchmark)}\nકેન્દ્ર સરકાર સબસિડી: ${money(s.central)}\n${s.stateEligible?`ગુજરાત સરકાર સબસિડી: ${money(s.state)}\n`:''}${extra?`વેન્ડર ભાવ વધારાનો: ${money(extra)}\n`:''}✅ તમારે ભરવાના: ${money(pays)}${cat!=='general'?' (SC/ST)':''}\n\nઅંદાજે દર મહિને ${monthlyUnits} યુનિટ ≈ ${money(monthlySaving)} બચત, વર્ષે ${money(yearly)}.\n\nવધુ માહિતી: +91 99099 77507`
 const wa=whatsappLink(mobile,message)
 async function copy(){try{await navigator.clipboard.writeText(message);flash('Message copied.')}catch{setErr('Could not copy.')}}

 return <section className="adminPanel campPanel"><h2><Calculator size={18}/>Subsidy calculator</h2>
  <div className="calcWrap">
   <div className="calcInputs">
    <div className="calcSizes" role="group" aria-label="Quick sizes">{SYSTEM_SIZES.map(k=><button key={k} type="button" className={Number(k)===kw?'on':''} onClick={()=>setKwText(k)}>{k} kW</button>)}</div>
    <div className="rfqFormGrid">
     <label><span>System size (kW DC)</span><input inputMode="decimal" value={kwText} onChange={e=>setKwText(e.target.value.replace(/[^\d.]/g,''))} aria-invalid={!kw||undefined}/>{!kw&&kwText&&<small className="campHint bad">0.5 to 10 kW</small>}</label>
     <label><span>Household category</span><select value={cat} onChange={e=>setCat(e.target.value as HouseholdCategory)}><option value="general">General (pays 10%)</option><option value="sc">SC (pays 5%)</option><option value="st">ST (pays 5%)</option></select></label>
     <label><span>Vendor price (₹, optional)</span><input type="number" min={0} value={price} onChange={e=>setPrice(e.target.value)} placeholder={`Benchmark ${money(s.benchmark)}`}/></label>
     <label><span>Electricity rate (₹/unit)</span><input type="number" min={1} step="0.1" value={rate} onChange={e=>setRate(Number(e.target.value)||0)}/></label>
     <label><span>Units per kW per day</span><input type="number" min={2} max={6} step="0.1" value={units} onChange={e=>setUnits(Number(e.target.value)||0)}/></label>
    </div>
   </div>
   <div className="campSubsidy">
    <div><span>Benchmark cost</span><b>{money(s.benchmark)}</b></div>
    <div><span>Central subsidy</span><b>{money(s.central)}</b></div>
    <div><span>Gujarat state subsidy</span><b>{s.stateEligible?money(s.state):'Not eligible'}</b>{!s.stateEligible&&kw>0&&<small>State top-up is only up to {SURYA_GHAR_RULES.stateLimitKw} kW</small>}</div>
    <div className="pay"><span>Household pays</span><b>{money(pays)}</b>{extra>0&&<small>includes {money(extra)} above benchmark</small>}</div>
    <div><span><Sun size={13}/> Saving / month</span><b>{money(monthlySaving)}</b><small>≈ {monthlyUnits} units</small></div>
    <div><span>Pays back in</span><b>{payback?`${payback<1?Math.max(1,Math.round(payback*12))+' months':payback.toFixed(1)+' years'}`:'—'}</b><small>{money(yearly)} saved per year</small></div>
   </div>
  </div>

  <div className="calcShare">
   <h3><MessageCircle size={16}/>Send this to the household</h3>
   <div className="rfqFormGrid"><label><span>Name</span><input value={name} onChange={e=>setName(e.target.value)} placeholder="Optional"/></label><label><span>WhatsApp number</span><input inputMode="numeric" maxLength={10} value={mobile} onChange={e=>setMobile(e.target.value.replace(/\D/g,'').slice(-10))} placeholder="10 digits"/></label></div>
   <pre className="calcMsg" lang="gu">{message}</pre>
   <div className="campToolbarActions"><button className="adminBtn ghost" onClick={copy}><Copy size={15}/>Copy message</button>{wa?<a className="adminBtn" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={15}/>Open WhatsApp</a>:<button className="adminBtn" disabled title={mobile&&!normalizeMobile(mobile)?'Enter a valid 10-digit number':'Enter a number first'}><MessageCircle size={15}/>Open WhatsApp</button>}</div>
  </div>

  <h3 className="calcTableHead">All sizes</h3>
  <div className="adminTableWrap"><table className="adminTable"><thead><tr><th>System</th><th className="num">Benchmark</th><th className="num">Central</th><th className="num">State (General)</th><th className="num">Pays (General)</th><th className="num">State (SC/ST)</th><th className="num">Pays (SC/ST)</th><th className="num">Saving / month</th></tr></thead><tbody>{TABLE.map(k=>{const g=calcSuryaGharSubsidy(k,'general'),x=calcSuryaGharSubsidy(k,'sc');return <tr key={k} className={k===kw?'calcRowOn':''} onClick={()=>setKwText(String(k))} style={{cursor:'pointer'}}><td><b>{k} kW</b></td><td className="num">{money(g.benchmark)}</td><td className="num">{money(g.central)}</td><td className="num">{g.stateEligible?money(g.state):'—'}</td><td className="num"><b>{money(g.householdPays)}</b></td><td className="num">{x.stateEligible?money(x.state):'—'}</td><td className="num"><b>{money(x.householdPays)}</b></td><td className="num">{money(k*units*30*rate)}</td></tr>})}</tbody></table></div>
  <p className="muted campFoot">Benchmark ₹{SURYA_GHAR_RULES.benchmarkFirst2Kw.toLocaleString('en-IN')}/kW for the first 2 kW and ₹{SURYA_GHAR_RULES.benchmarkAbove2Kw.toLocaleString('en-IN')}/kW above. Central subsidy is capped at {money(SURYA_GHAR_RULES.centralCap)}. Gujarat GR {SURYA_GHAR_RULES.grNumber}, 22-10-2026; systems commissioned on or after that date. Savings use the rate and units above (defaults from Website page → calculator). Final amounts are decided by PGVCL.</p>
 </section>
}
