'use client'

import {useEffect,useMemo,useRef,useState} from 'react'
import * as XLSX from 'xlsx'
import {Download,RefreshCw} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {docsByLead} from '../../../lib/campaign-documents'
import {breakdown,dailySeries,funnel,groupLeads,inRange,partnerStats,pct,rangeFor,staffStats,stepStats,type Range} from '../../../lib/campaign-analytics'
import type {LeadFilters} from '../../../lib/campaign-lead-filters'
import s from './campaign-workspace.module.css'

const PROGRAM_GOAL=5000
const C_WEB='#1762A5',C_HH='#E8710A' // validated pair (CVD ΔE 25, contrast ≥ 3:1 on white)
const SOURCE:Record<string,string>={village_camp:'Village camp',website:'Website',excel_import:'Excel import',facebook:'Facebook / Instagram',instagram:'Instagram',google:'Google',youtube:'YouTube',share:'WhatsApp share',whatsapp:'WhatsApp',direct:'Direct / organic'}
const label=(k:string)=>SOURCE[k]||k
const n=(v:number)=>v.toLocaleString('en-IN')
const days=(v:number|null)=>v==null?'—':v<1?'<1 day':`${v.toFixed(v<10?1:0)} days`

type Staff={id:string;full_name:string|null;company_name?:string|null;admin_role?:string|null}
type Props={leads:any[];camps:any[];staff:Staff[];go:(tab:string,preset?:Partial<LeadFilters>)=>void;setErr:(m:string)=>void}

function Trend({rows}:{rows:{day:string;web:number;households:number}[]}){
 const [hover,setHover]=useState<number|null>(null),[W,setW]=useState(760),box=useRef<HTMLDivElement>(null)
 // Draw at the real pixel width so text and lines keep their size on any screen.
 useEffect(()=>{const el=box.current;if(!el)return;const ro=new ResizeObserver(([e])=>setW(Math.max(280,Math.round(e.contentRect.width))));ro.observe(el);return()=>ro.disconnect()},[])
 const H=220,L=36,R=12,T=12,B=26
 const max=Math.max(4,...rows.map(r=>Math.max(r.web,r.households)))
 const step=Math.ceil(max/4),top=step*4
 const x=(i:number)=>L+(rows.length<2?0:(i*(W-L-R))/(rows.length-1)),y=(v:number)=>T+(H-T-B)*(1-v/top)
 const path=(k:'web'|'households')=>rows.map((r,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(r[k]).toFixed(1)}`).join('')
 const ticks=[0,1,2,3,4].map(i=>i*step)
 const every=Math.max(1,Math.ceil(rows.length/Math.max(3,Math.floor(W/90))))
 if(!rows.length)return <p className="muted">No days in this range.</p>
 return <div className={s.chartWrap} ref={box}>
  <div className={s.legend}><span><i style={{background:C_WEB}}/>Website registrations</span><span><i style={{background:C_HH}}/>Households added</span></div>
  <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Daily website registrations and households added, ${rows[0].day} to ${rows[rows.length-1].day}`}
   onMouseMove={e=>{const b=(e.currentTarget as SVGSVGElement).getBoundingClientRect();const px=(e.clientX-b.left)/b.width*W;const i=Math.round((px-L)/((W-L-R)/Math.max(1,rows.length-1)));setHover(Math.max(0,Math.min(rows.length-1,i)))}} onMouseLeave={()=>setHover(null)}>
   {ticks.map(t=><g key={t}><line x1={L} x2={W-R} y1={y(t)} y2={y(t)} stroke="#e9edf1" strokeWidth={1}/><text x={L-6} y={y(t)+4} fontSize={11} textAnchor="end" fill="#7a8794">{t}</text></g>)}
   {rows.map((r,i)=>i%every===0?<text key={r.day} x={x(i)} y={H-8} fontSize={11} textAnchor="middle" fill="#7a8794">{new Date(`${r.day}T00:00:00`).toLocaleDateString('en-IN',{day:'2-digit',month:'short'})}</text>:null)}
   {hover!=null&&<line x1={x(hover)} x2={x(hover)} y1={T} y2={H-B} stroke="#9fb3c6" strokeWidth={1}/>}
   <path d={path('web')} fill="none" stroke={C_WEB} strokeWidth={2} strokeLinejoin="round"/>
   <path d={path('households')} fill="none" stroke={C_HH} strokeWidth={2} strokeLinejoin="round"/>
   {hover!=null&&<><circle cx={x(hover)} cy={y(rows[hover].web)} r={4} fill={C_WEB} stroke="#fff" strokeWidth={2}/><circle cx={x(hover)} cy={y(rows[hover].households)} r={4} fill={C_HH} stroke="#fff" strokeWidth={2}/></>}
  </svg>
  {hover!=null&&<div className={s.tip} style={{left:`${x(hover)/W*100}%`,top:`${y(Math.max(rows[hover].web,rows[hover].households))/H*100}%`}}>{new Date(`${rows[hover].day}T00:00:00`).toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short'})} · {rows[hover].web} website · {rows[hover].households} households</div>}
 </div>
}

function HBars({rows,onPick}:{rows:{label:string;value:number;note?:string;key?:string}[];onPick?:(key:string)=>void}){
 const max=Math.max(1,...rows.map(r=>r.value))
 return <div>{rows.map(r=><div key={r.label} className={s.hbar} style={onPick?{cursor:'pointer'}:undefined} onClick={()=>onPick&&r.key&&onPick(r.key)} title={onPick?'Open these households':undefined}>
  <span>{r.label}</span><div><i style={{width:`${r.value?Math.max(2,r.value/max*100):0}%`}}/></div><b>{n(r.value)}{r.note?<small> · {r.note}</small>:null}</b>
 </div>)}</div>
}

/** Analytics for the whole Saurashtra Solar Abhiyan: sources, funnel, districts, steps, camps, staff, partner. */
export default function CampaignAnalytics({leads,camps,staff,go,setErr}:Props){
 const [preset,setPreset]=useState<'7d'|'30d'|'90d'|'all'|'custom'>('30d'),[from,setFrom]=useState(''),[to,setTo]=useState('')
 const [web,setWeb]=useState<any[]>([]),[acts,setActs]=useState<any[]>([]),[docRows,setDocRows]=useState<any[]>([]),[loading,setLoading]=useState(true),[group,setGroup]=useState<'district'|'taluka'|'category'|'size'|'source'>('district')
 const range:Range=useMemo(()=>rangeFor(preset,Date.now(),from,to),[preset,from,to])

 async function load(){
  setLoading(true)
  const page=async(table:string,select:string,since?:number)=>{const out:any[]=[];for(let f=0;f<100000;f+=1000){let q=supabase.from(table).select(select).order('created_at',{ascending:false}).range(f,f+999);if(since)q=q.gte('created_at',new Date(since).toISOString());const {data,error}=await q;if(error){if(!/does not exist|schema cache/i.test(error.message))setErr(error.message);break}out.push(...(data||[]));if(!data||data.length<1000)break}return out}
  const [w,a,d]=await Promise.all([
   page('campaign_web_registrations','id,created_at,status,source,utm,district,reg_type,system_kw,lead_id,assigned_to'),
   page('campaign_lead_activities','lead_id,activity_type,created_by,created_at',range.from||undefined),
   page('campaign_lead_documents','lead_id,doc_type,status,uploaded_by,created_at'),
  ])
  setWeb(w);setActs(a);setDocRows(d);setLoading(false)
 }
 useEffect(()=>{load()},[range.from])

 const docs=useMemo(()=>docsByLead(docRows),[docRows])
 const webR=useMemo(()=>web.filter(w=>inRange(w.created_at,range)),[web,range])
 const leadsR=useMemo(()=>leads.filter(l=>inRange(l.created_at,range)),[leads,range])
 const trend=useMemo(()=>dailySeries(web,leads,range),[web,leads,range])
 const fun=useMemo(()=>funnel(leads,docs),[leads,docs])
 const steps=useMemo(()=>stepStats(leads),[leads])
 const bySource=useMemo(()=>breakdown(webR,w=>w.source||'website'),[webR])
 const byAd=useMemo(()=>breakdown(webR,w=>w.utm?.utm_campaign||'(no campaign)'),[webR])
 const name=(id:string)=>staff.find(x=>x.id===id)?.full_name||staff.find(x=>x.id===id)?.company_name||'Staff'
 const groups=useMemo(()=>groupLeads(leads,docs,l=>group==='district'?(l.district||'—'):group==='taluka'?`${l.taluka||'—'} (${l.district})`:group==='category'?(l.category||'general').toUpperCase():group==='source'?label(l.lead_source||''):(Number(l.system_kw)>2.18?'3 kW+':Number(l.system_kw)>0?'Up to 2.18 kW':'Not decided')),[leads,docs,group])
 const staffRows=useMemo(()=>staffStats(staff.filter(x=>x.admin_role!=='registration_partner').map(x=>x.id),leads,acts,docRows,range),[staff,leads,acts,docRows,range])
 const partnerRows=useMemo(()=>partnerStats(staff.filter(x=>x.admin_role==='registration_partner').map(x=>x.id),leads,docs),[staff,leads,docs])
 const campRows=useMemo(()=>camps.map(c=>{const L=leads.filter(l=>l.camp_id===c.id);const g=groupLeads(L,docs,()=>'x')[0]||{households:0,docsComplete:0,registered:0,installed:0};return {c,...g,rate:c.attendance?g.households/c.attendance:null}}).sort((a,b)=>String(b.c.camp_date||'').localeCompare(String(a.c.camp_date||''))),[camps,leads,docs])
 const installed=fun.find(f=>f.key==='installed')!.n,registered=fun.find(f=>f.key==='registered')!.n
 const conv=webR.length?webR.filter(w=>w.lead_id||w.status==='converted').length/webR.length:0
 const big=leads.filter(l=>Number(l.system_kw)>2.18).length
 const stuckTotal=steps.reduce((a,b)=>a+b.stuck,0)

 function exportAll(){
  const book=XLSX.utils.book_new()
  const add=(name:string,rows:any[])=>XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(rows),name)
  add('Daily',trend.map(r=>({Date:r.day,'Website registrations':r.web,'Households added':r.households})))
  add('Funnel',fun.map(f=>({Stage:f.label,Households:f.n,'% of previous':pct(f.ofPrev),'% of added':pct(f.ofTotal)})))
  add('Sources',bySource.map(r=>({Source:label(r.key),Registrations:r.regs,Contacted:r.contacted,'Converted to household':r.converted,'Conversion':pct(r.rate),'Spam / duplicate':r.spam})))
  add('Ad campaigns',byAd.map(r=>({Campaign:r.key,Registrations:r.regs,Converted:r.converted,Conversion:pct(r.rate)})))
  add('Steps',steps.map(x=>({Step:`${x.n}. ${x.title}`,'Waiting now':x.waiting,'Stuck >14 days':x.stuck,'Avg days':x.avgDays?.toFixed(1)??'','Median days':x.medianDays?.toFixed(1)??'',Measured:x.measured})))
  add('Groups',groups.map(g=>({Group:g.key,Households:g.households,'Docs complete':g.docsComplete,Registered:g.registered,Installed:g.installed,Commissioned:g.commissioned,Lost:g.lost})))
  add('Camps',campRows.map(r=>({Camp:r.c.camp_code,Village:r.c.village,Date:r.c.camp_date||'',Attendance:r.c.attendance??'',Households:r.households,'Docs complete':r.docsComplete,Registered:r.registered,Installed:r.installed})))
  add('Staff',staffRows.map(r=>({Name:name(r.id),Assigned:r.assigned,'Added in range':r.added,Calls:r.calls,WhatsApp:r.whatsapp,Notes:r.notes,'Docs uploaded':r.docsUploaded,Registered:r.registered,Installed:r.installed,Overdue:r.overdue})))
  add('Partner',partnerRows.map(r=>({Partner:name(r.id),'Handed over':r.handed,'Ready to register':r.readyToRegister,'Waiting documents':r.waitingDocs,Registered:r.registered,'Feasibility approved':r.feasibility,'Avg days to register':r.avgDays?.toFixed(1)??''})))
  XLSX.writeFile(book,`surya-ghar-analytics-${new Date().toISOString().slice(0,10)}.xlsx`)
 }

 return <div className={s.an}>
  <div className={s.anBar}>
   <label>Period<select value={preset} onChange={e=>setPreset(e.target.value as any)}><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="all">All time</option><option value="custom">Custom…</option></select></label>
   {preset==='custom'&&<><label>From<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></>}
   <button className="adminBtn ghost" onClick={load} disabled={loading}><RefreshCw size={15}/>Refresh</button>
   <button className="adminBtn ghost" onClick={exportAll}><Download size={15}/>Excel report</button>
   <small>{loading?'Loading…':'Period figures: registrations, households added, staff work. Pipeline figures: all households.'}</small>
  </div>

  <div className={s.tiles}>
   <div className={s.tile}><span>Website registrations</span><b>{n(webR.length)}</b><small>{pct(conv)} became households</small></div>
   <div className={s.tile}><span>Households added</span><b>{n(leadsR.length)}</b><small>{n(leads.length)} in total</small></div>
   <div className={s.tile}><span>Documents complete</span><b>{pct(fun[1].ofTotal)}</b><small>{n(fun[1].n)} of {n(leads.length)} households</small></div>
   <div className={s.tile}><span>Portal registered</span><b>{n(registered)}</b><small>{pct(fun[2].ofTotal)} of households</small></div>
   <div className={s.tile}><span>Installed</span><b>{n(installed)}</b><small>{n(fun[6].n)} commissioned · {n(fun[7].n)} subsidy</small></div>
   <div className={s.tile}><span>3 kW+ households</span><b>{n(big)}</b><small>bigger systems</small></div>
  </div>

  <div className={s.anCard}><h3>Programme goal: {n(PROGRAM_GOAL)} installations</h3><div className={s.targetBar}><i style={{width:`${Math.min(100,installed/PROGRAM_GOAL*100)}%`}}/></div><p>{n(installed)} installed ({(installed/PROGRAM_GOAL*100).toFixed(1)}%) · {n(registered)} registered on the portal · {n(Math.max(0,PROGRAM_GOAL-installed))} to go.</p></div>

  <div className={s.anGrid}>
   <section className={`${s.anCard} ${s.anWide}`}><h3>Registrations per day</h3><p>Website form (ads, shares) and households added by staff (camps, imports, conversions){trend.length===120?' · last 120 days of the period':''}.</p><Trend rows={trend}/></section>

   <section className={s.anCard}><h3>Household funnel</h3><p>All households · click a stage to open them.</p>
    <HBars rows={fun.map(f=>({label:f.label,value:f.n,note:f.key==='added'?undefined:pct(f.ofPrev),key:f.key}))} onPick={k=>go('leads',k==='added'?{}:k==='docs'?{docs:'complete'}:{stage:k})}/>
   </section>

   <section className={s.anCard}><h3>Where website registrations come from</h3><p>In the period · conversion = became a household.</p>
    {bySource.length?<table className={s.numTable}><thead><tr><th>Source</th><th className="n">Registrations</th><th className="n">Contacted</th><th className="n">Households</th><th className="n">Conversion</th></tr></thead><tbody>{bySource.map(r=><tr key={r.key}><td>{label(r.key)}</td><td className="n">{n(r.regs)}</td><td className="n">{n(r.contacted)}</td><td className="n">{n(r.converted)}</td><td className="n">{pct(r.rate)}</td></tr>)}</tbody></table>:<p className="muted">No website registrations in this period.</p>}
    {byAd.length>1&&<><h3 style={{marginTop:14}}>By ad campaign</h3><table className={s.numTable}><thead><tr><th>Campaign</th><th className="n">Registrations</th><th className="n">Households</th><th className="n">Conversion</th></tr></thead><tbody>{byAd.slice(0,10).map(r=><tr key={r.key}><td>{r.key}</td><td className="n">{n(r.regs)}</td><td className="n">{n(r.converted)}</td><td className="n">{pct(r.rate)}</td></tr>)}</tbody></table></>}
   </section>

   <section className={`${s.anCard} ${s.anWide}`}><h3>Installation process: time per step</h3><p>Average days from the previous step (or the day the household was added) to this step · waiting = households at this step now · stuck = waiting more than 14 days{stuckTotal?` (${stuckTotal} in total)`:''}.</p>
    <table className={s.numTable}><thead><tr><th>Step</th><th>Owner</th><th className="n">Waiting now</th><th className="n">Stuck &gt;14 days</th><th className="n">Avg time</th><th className="n">Median</th><th className="n">Done</th></tr></thead><tbody>
     {steps.map(x=><tr key={x.key} className={x.waiting?s.click:undefined} onClick={()=>x.waiting&&go('leads',{step:String(x.n),stage:'open'})}><td>{x.n}. {x.title}</td><td>{x.owner}</td><td className="n">{n(x.waiting)}</td><td className="n">{x.stuck?<span className={s.warnText}>{n(x.stuck)}</span>:0}</td><td className="n">{days(x.avgDays)}</td><td className="n">{days(x.medianDays)}</td><td className="n">{n(x.done)}</td></tr>)}
    </tbody></table>
   </section>

   <section className={s.anCard}><h3>Households by {group}</h3><p><select value={group} onChange={e=>setGroup(e.target.value as any)} aria-label="Group by"><option value="district">District</option><option value="taluka">Taluka</option><option value="source">Source</option><option value="category">Category</option><option value="size">System size</option></select></p>
    <table className={s.numTable}><thead><tr><th>{group}</th><th className="n">Households</th><th className="n">Docs ✓</th><th className="n">Registered</th><th className="n">Installed</th><th className="n">Lost</th></tr></thead><tbody>{groups.slice(0,25).map(g=><tr key={g.key}><td>{g.key}</td><td className="n">{n(g.households)}</td><td className="n">{n(g.docsComplete)}</td><td className="n">{n(g.registered)}</td><td className="n">{n(g.installed)}</td><td className="n">{n(g.lost)}</td></tr>)}</tbody></table>
   </section>

   <section className={s.anCard}><h3>Camp results</h3><p>Households per camp; lead rate = households ÷ attendance.</p>
    {campRows.length?<table className={s.numTable}><thead><tr><th>Camp</th><th className="n">Attend.</th><th className="n">Households</th><th className="n">Docs ✓</th><th className="n">Registered</th><th className="n">Lead rate</th></tr></thead><tbody>{campRows.slice(0,20).map(r=><tr key={r.c.id} className={s.click} onClick={()=>go('leads',{camp:r.c.id})}><td>{r.c.camp_code} · {r.c.village}</td><td className="n">{r.c.attendance??'—'}</td><td className="n">{n(r.households)}</td><td className="n">{n(r.docsComplete)}</td><td className="n">{n(r.registered)}</td><td className="n">{r.rate==null?'—':pct(r.rate)}</td></tr>)}</tbody></table>:<p className="muted">No camps yet.</p>}
   </section>

   <section className={`${s.anCard} ${s.anWide}`}><h3>Staff performance</h3><p>Work logged in the period (calls, WhatsApp, notes, documents, households added) and each person's current households.</p>
    {staffRows.length?<div className="adminTableWrap"><table className={s.numTable}><thead><tr><th>Staff</th><th className="n">Assigned</th><th className="n">Added</th><th className="n">Calls</th><th className="n">WhatsApp</th><th className="n">Notes</th><th className="n">Docs uploaded</th><th className="n">Registered</th><th className="n">Installed</th><th className="n">Overdue</th></tr></thead><tbody>{staffRows.map(r=><tr key={r.id}><td>{name(r.id)}</td><td className="n">{n(r.assigned)}</td><td className="n">{n(r.added)}</td><td className="n">{n(r.calls)}</td><td className="n">{n(r.whatsapp)}</td><td className="n">{n(r.notes)}</td><td className="n">{n(r.docsUploaded)}</td><td className="n">{n(r.registered)}</td><td className="n">{n(r.installed)}</td><td className="n">{r.overdue?<span className={s.warnText}>{n(r.overdue)}</span>:0}</td></tr>)}</tbody></table></div>:<p className="muted">No staff activity in this period yet.</p>}
   </section>

   {partnerRows.length>0&&<section className={`${s.anCard} ${s.anWide}`}><h3>Registration partner</h3><p>Households handed over and how fast they reach portal registration.</p>
    <table className={s.numTable}><thead><tr><th>Partner</th><th className="n">Handed over</th><th className="n">Ready to register</th><th className="n">Waiting documents</th><th className="n">Registered</th><th className="n">Feasibility approved</th><th className="n">Avg days to register</th></tr></thead><tbody>{partnerRows.map(r=><tr key={r.id} className={s.click} onClick={()=>go('queue')}><td>{name(r.id)}</td><td className="n">{n(r.handed)}</td><td className="n">{n(r.readyToRegister)}</td><td className="n">{n(r.waitingDocs)}</td><td className="n">{n(r.registered)}</td><td className="n">{n(r.feasibility)}</td><td className="n">{days(r.avgDays)}</td></tr>)}</tbody></table>
   </section>}
  </div>
 </div>
}
