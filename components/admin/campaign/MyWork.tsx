'use client'

import {useEffect,useMemo,useState} from 'react'
import {AlarmClock,ArrowRight,CalendarClock,FileWarning,Globe2,Inbox,MessageCircle,Phone,Tent,UserCheck} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {stageLabel} from '../../../lib/surya-ghar-campaign'
import {docSummary,docLabel} from '../../../lib/campaign-documents'
import {followState,type LeadFilters} from '../../../lib/campaign-lead-filters'
import s from './campaign-workspace.module.css'

type Props={leads:any[];camps:any[];docs:Map<string,{lead_id:string;doc_type:string;status:string|null}[]>;me:string|null;myName:string;isPartner:boolean
 openLead:(l:any)=>void;whatsapp:(l:any)=>void;go:(tab:string,preset?:Partial<LeadFilters>)=>void}

/** The first screen for staff: what needs doing today, from their own households, camps and registrations. */
export default function MyWork({leads,camps,docs,me,myName,isPartner,openLead,whatsapp,go}:Props){
 const [web,setWeb]=useState<{mine:number;queue:number}|null>(null)
 useEffect(()=>{if(isPartner)return;(async()=>{
  const [m,qq]=await Promise.all([
   supabase.from('campaign_web_registrations').select('id',{count:'exact',head:true}).eq('assigned_to',me).in('status',['new','contacted','camp_planned']),
   supabase.from('campaign_web_registrations').select('id',{count:'exact',head:true}).is('assigned_to',null).eq('status','new'),
  ])
  setWeb({mine:m.count||0,queue:qq.count||0})
 })()},[me,isPartner])
 const now=new Date()
 const mine=useMemo(()=>isPartner?leads.filter(l=>l.partner_user_id===me):leads.filter(l=>l.assigned_to===me||l.created_by===me),[leads,me,isPartner])
 const open=mine.filter(l=>!['subsidy_received','lost'].includes(l.stage))
 const overdue=open.filter(l=>followState(l,now)==='overdue'),today=open.filter(l=>followState(l,now)==='today'),noDate=open.filter(l=>followState(l,now)==='none')
 const missingDocs=open.filter(l=>!docSummary(l,docs.get(l.id)||[]).complete)
 const readyToRegister=mine.filter(l=>l.stage==='lead'&&docSummary(l,docs.get(l.id)||[]).complete)
 const myCamps=camps.filter(c=>c.planner_id===me&&c.status!=='cancelled'&&c.status!=='completed').sort((a,b)=>String(a.camp_date||'9').localeCompare(String(b.camp_date||'9')))
 const callList=[...overdue,...today].sort((a,b)=>Date.parse(a.next_follow_up_at)-Date.parse(b.next_follow_up_at)).slice(0,12)
 const hour=Number(new Date().toLocaleString('en-IN',{hour:'numeric',hour12:false,timeZone:'Asia/Kolkata'}))

 return <div className={s.myWork}>
  <section className={`adminPanel ${s.myHello}`}><div><h2>{hour<12?'Good morning':hour<17?'Good afternoon':'Good evening'}{myName?`, ${myName.split(' ')[0]}`:''}</h2><p>{isPartner?'Households handed to you for PM Surya Ghar portal registration.':'Your households, camps and website registrations for today.'}</p></div></section>
  <div className={s.kpis}>
   <button onClick={()=>go('leads',{owner:isPartner?'all':'me',follow:'overdue'})}><AlarmClock size={18}/><b className={overdue.length?'followDue':''}>{overdue.length}</b><span>Follow-ups overdue</span></button>
   <button onClick={()=>go('leads',{owner:isPartner?'all':'me',follow:'today'})}><CalendarClock size={18}/><b>{today.length}</b><span>Due today</span></button>
   <button onClick={()=>go('leads',{owner:isPartner?'all':'me',docs:'partial'})}><FileWarning size={18}/><b>{missingDocs.length}</b><span>Documents missing</span></button>
   {isPartner?<button onClick={()=>go('leads',{stage:'lead',docs:'complete'})}><UserCheck size={18}/><b>{readyToRegister.length}</b><span>Ready to register on portal</span></button>
    :<button onClick={()=>go('web')}><Globe2 size={18}/><b>{web?web.mine:'…'}</b><span>Website registrations for you{web?` · ${web.queue} new in the queue`:''}</span></button>}
  </div>
  <div className={s.myCols}>
   <section className="adminPanel campPanel"><h2><Phone size={17}/>{isPartner?'Follow up':'Call list'} ({callList.length})</h2>
    {callList.length?<ul className={s.callList}>{callList.map(l=><li key={l.id}><button className={s.callMain} onClick={()=>openLead(l)}><b>{l.full_name}</b><span>{l.village||'—'} · {stageLabel(l.stage)} · <i className={followState(l,now)==='overdue'?'followDue':''}>{new Date(l.next_follow_up_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short'})}</i></span></button>{l.mobile&&<a className="iconBtn" href={`tel:+91${l.mobile}`} title="Call"><Phone size={16}/></a>}{l.mobile&&<button className="iconBtn" onClick={()=>whatsapp(l)} title="WhatsApp"><MessageCircle size={16}/></button>}</li>)}</ul>
     :<p className="muted">Nothing due. {noDate.length?`${noDate.length} of your open households have no follow-up date.`:''}</p>}
   </section>
   <section className="adminPanel campPanel"><h2><FileWarning size={17}/>Documents to collect ({missingDocs.length})</h2>
    {missingDocs.length?<ul className={s.callList}>{missingDocs.slice(0,10).map(l=>{const d=docSummary(l,docs.get(l.id)||[]);return <li key={l.id}><button className={s.callMain} onClick={()=>openLead(l)}><b>{l.full_name}</b><span>Missing: {d.missing.slice(0,3).map(docLabel).join(', ')}{d.missing.length>3?` +${d.missing.length-3}`:''}</span></button><ArrowRight size={16} aria-hidden="true"/></li>})}</ul>:<p className="muted">All your households have their registration documents.</p>}
   </section>
   {!isPartner&&<section className="adminPanel campPanel"><h2><Tent size={17}/>Your camps ({myCamps.length})</h2>
    {myCamps.length?<ul className={s.callList}>{myCamps.slice(0,8).map(c=><li key={c.id}><button className={s.callMain} onClick={()=>go('campday')}><b>{c.camp_code} · {c.village}</b><span>{c.camp_date?new Date(c.camp_date).toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short'}):'Date not set'} · {leads.filter(l=>l.camp_id===c.id).length} households</span></button><ArrowRight size={16} aria-hidden="true"/></li>)}</ul>:<p className="muted">No upcoming camps planned by you.</p>}
   </section>}
   {!isPartner&&<section className="adminPanel campPanel"><h2><Inbox size={17}/>Website queue</h2><p className="muted">{web?`${web.queue} new registrations nobody has taken yet.`:'Loading…'} Open Website registrations, select them and use “Assign to me”.</p><button className="adminBtn ghost" onClick={()=>go('web')}>Open website registrations</button></section>}
  </div>
 </div>
}
