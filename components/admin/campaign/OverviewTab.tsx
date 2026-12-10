'use client'

import {useMemo} from 'react'
import {ArrowRight,CalendarClock,CheckCircle2,ClipboardCheck,Home,MapPin,MessageCircle,Phone,Target,Tent,Zap} from 'lucide-react'
import {CAMPAIGN_STAGES,metricActual,reachedStage,stageLabel} from '../../../lib/surya-ghar-campaign'
import {TARGET_STATUS,targetPace} from '../../../lib/campaign-targets'
import {CAMP_STATUS,daysTo,isUpcoming,relDay} from '../../../lib/campaign-camp-filters'
import s from './campaign-workspace.module.css'

const day=(v:any)=>v?new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'short'}):'—'
type Props={leads:any[];camps:any[];targets:any[];staffName:(id:string)=>string;go:(tab:any,preset?:any)=>void;openLead:(l:any)=>void;openCamp:(c:any)=>void;whatsapp:(l:any)=>void;campStats:(id:string)=>{leads:number;registered:number;commissioned:number}}

/** Campaign at a glance: headline numbers, targets with pace, pipeline, districts, follow-ups and camps. Everything clicks through. */
export default function OverviewTab({leads,camps,targets,staffName,go,openLead,openCamp,whatsapp,campStats}:Props){
 const now=Date.now()
 const open=(l:any)=>l.stage!=='lost'&&l.stage!=='subsidy_received'
 const reg=(l:any)=>l.portal_registered||reachedStage(l.stage,'registered')
 const k=useMemo(()=>({
  total:leads.filter(l=>l.stage!=='lost').length,
  registered:leads.filter(reg).length,
  installed:leads.filter(l=>reachedStage(l.stage,'installed')).length,
  commissioned:leads.filter(l=>reachedStage(l.stage,'commissioned')).length,
  overdue:leads.filter(l=>open(l)&&l.next_follow_up_at&&Date.parse(l.next_follow_up_at)<now).length,
  unassigned:leads.filter(l=>open(l)&&!l.assigned_to).length,
  week:camps.filter(c=>c.status!=='cancelled'&&(()=>{const n=daysTo(c);return n!=null&&n>=0&&n<=6})()).length,
 }),[leads,camps])
 const due=useMemo(()=>leads.filter(l=>open(l)&&l.next_follow_up_at&&Date.parse(l.next_follow_up_at)<now).sort((a,b)=>Date.parse(a.next_follow_up_at)-Date.parse(b.next_follow_up_at)),[leads])
 const districts=useMemo(()=>{const m=new Map<string,number>();for(const x of [...leads,...camps])if(x.district)m.set(x.district,(m.get(x.district)||0)+1);return [...m.entries()].sort((a,b)=>b[1]-a[1]).map(([d])=>d)},[leads,camps])
 const upcoming=useMemo(()=>camps.filter(c=>isUpcoming(c)).sort((a,b)=>String(a.camp_date||'9999').localeCompare(String(b.camp_date||'9999'))).slice(0,6),[camps])
 const recent=useMemo(()=>camps.filter(c=>c.status==='completed').sort((a,b)=>String(b.camp_date||'').localeCompare(String(a.camp_date||''))).slice(0,6),[camps])
 const paced=targets.map(t=>{const actual=metricActual(t.metric_key,leads,camps,t.district||null);return {t,actual,p:targetPace(t,actual)}})

 return <div className="campOverview">
  <div className={`${s.kpis} campWide`}>
   <button onClick={()=>go('leads')}><Home size={18}/><b>{k.total.toLocaleString('en-IN')}</b><span>Households (active)</span></button>
   <button onClick={()=>go('leads',{stage:'registered'})}><ClipboardCheck size={18}/><b>{k.registered.toLocaleString('en-IN')}</b><span>Registered on the portal</span></button>
   <button onClick={()=>go('leads',{stage:'installed'})}><Zap size={18}/><b>{k.installed.toLocaleString('en-IN')}</b><span>Installed · {k.commissioned} commissioned</span></button>
   <button onClick={()=>go('leads',{follow:'overdue'})}><CalendarClock size={18}/><b className={k.overdue?s.warnText:''}>{k.overdue}</b><span>Overdue follow-ups</span></button>
   <button onClick={()=>go('leads',{owner:'none'})}><Target size={18}/><b className={k.unassigned?s.warnText:''}>{k.unassigned}</b><span>Open households without an owner</span></button>
   <button onClick={()=>go('camps')}><Tent size={18}/><b>{k.week}</b><span>Camps in the next 7 days</span></button>
  </div>

  <section className="adminPanel campPanel"><h2><Target size={18}/>Targets <button className="linkBtn" style={{marginLeft:'auto',fontSize:13}} onClick={()=>go('targets')}>Manage</button></h2>{paced.length?<div className="campTargets">{paced.map(({t,actual,p})=><div key={t.id} className="campTarget"><div className="campTargetHead"><b>{t.label}{t.district?` · ${t.district}`:''}</b><span>{actual.toLocaleString('en-IN')} / {Number(t.target_value).toLocaleString('en-IN')}</span></div><div className="campBar ovBar" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100} aria-label={t.label}><i style={{width:`${p.pct}%`}}/>{p.expectedPct!=null&&p.status!=='done'&&<em style={{left:`${p.expectedPct}%`}}/>}</div><small><span className={`campBadge tgt-${p.status}`}>{TARGET_STATUS[p.status]}</span> {p.pct}%{p.daysLeft!=null&&p.daysLeft>0?` · ${p.daysLeft} days left · need ${p.perDay}/day`:p.status==='overdue'?` · due ${day(t.due_date)} passed`:''}</small></div>)}</div>:<p className="muted">No targets yet. <button className="linkBtn" onClick={()=>go('targets')}>Add them in Targets</button>.</p>}</section>

  <section className="adminPanel campPanel"><h2><ArrowRight size={18}/>Pipeline by stage</h2><div className="campFunnel">{CAMPAIGN_STAGES.map(st=>{const n=leads.filter(l=>l.stage===st.key).length;const w=leads.length?Math.max(n?4:0,Math.round(n/leads.length*100)):0;return <button key={st.key} className="campFunnelRow" onClick={()=>go('leads',{stage:st.key})}><span>{st.label}</span><div className={`campBar ${st.key==='lost'?'lost':''}`}><i style={{width:`${w}%`}}/></div><b>{n}</b></button>})}</div></section>

  <section className="adminPanel campPanel campWide"><h2><MapPin size={18}/>By district</h2><div className="adminTableWrap"><table className="adminTable"><thead><tr><th>District</th><th className="num">Camps held</th><th className="num">Households</th><th className="num">Registered</th><th className="num">Surveys</th><th className="num">Installed</th><th className="num">Commissioned</th><th className="num">Subsidy received</th></tr></thead><tbody>
   {districts.length?districts.map(d=><tr key={d}><td><button className="rfqOpportunity" onClick={()=>go('leads',{district:d})}><b>{d}</b><span>Open households</span></button></td>{['camps_held','leads','registrations','surveys','installed','commissioned','subsidy_received'].map(m=><td className="num" key={m}>{metricActual(m,leads.filter(l=>l.district===d),camps.filter(c=>c.district===d),null)}</td>)}</tr>):<tr><td colSpan={8} className="emptyCell">No households or camps yet.</td></tr>}
  </tbody></table></div></section>

  <section className="adminPanel campPanel campWide"><h2><CalendarClock size={18}/>Follow-ups overdue ({due.length}){due.length>10&&<button className="linkBtn" style={{marginLeft:'auto',fontSize:13}} onClick={()=>go('leads',{follow:'overdue'})}>See all {due.length}</button>}</h2>{due.length?<div className="adminTableWrap"><table className="adminTable"><thead><tr><th>Household</th><th>Village</th><th>Stage</th><th>Was due</th><th>Owner</th><th>Quick actions</th></tr></thead><tbody>{due.slice(0,10).map(l=><tr key={l.id}><td><button className="rfqOpportunity" onClick={()=>openLead(l)}><b>{l.full_name}</b><span>{l.mobile||'No mobile'}</span></button></td><td>{l.village||'—'}<span className="tableSub">{l.district}</span></td><td>{stageLabel(l.stage)}</td><td><span className="followDue">{day(l.next_follow_up_at)}</span></td><td>{staffName(l.assigned_to)||<span className="muted">Unassigned</span>}</td><td className="campRowActions">{l.mobile&&<a className="iconBtn" href={`tel:+91${l.mobile}`} aria-label={`Call ${l.full_name}`}><Phone size={16}/></a>}{l.mobile&&<button className="iconBtn" onClick={()=>whatsapp(l)} aria-label={`WhatsApp ${l.full_name}`}><MessageCircle size={16}/></button>}<button className="iconBtn" onClick={()=>openLead(l)} aria-label={`Open ${l.full_name}`}><ArrowRight size={16}/></button></td></tr>)}</tbody></table></div>:<p className="muted"><CheckCircle2 size={14}/> No overdue follow-ups.</p>}</section>

  <section className="adminPanel campPanel"><h2><Tent size={18}/>Upcoming camps<button className="linkBtn" style={{marginLeft:'auto',fontSize:13}} onClick={()=>go('camps')}>All camps</button></h2>{upcoming.length?<ul className={s.callList}>{upcoming.map(c=><li key={c.id}><button className={s.callMain} onClick={()=>openCamp(c)}><b>{c.camp_code} · {c.village}</b><span>{day(c.camp_date)} · {relDay(c)} · {CAMP_STATUS[c.status]}{c.venue?` · ${c.venue}`:''}</span></button></li>)}</ul>:<p className="muted">No upcoming camps. <button className="linkBtn" onClick={()=>go('places')}>Plan camps from Villages</button>.</p>}</section>

  <section className="adminPanel campPanel"><h2><CheckCircle2 size={18}/>Recent camp results</h2>{recent.length?<ul className={s.callList}>{recent.map(c=>{const st=campStats(c.id);return <li key={c.id}><button className={s.callMain} onClick={()=>openCamp(c)}><b>{c.camp_code} · {c.village}</b><span>{day(c.camp_date)} · {c.attendance??'—'} came · {st.leads} households · {st.registered} registered{c.attendance?` · ${Math.round(st.leads/c.attendance*100)}% signed up`:''}</span></button></li>})}</ul>:<p className="muted">No completed camps yet.</p>}</section>
 </div>
}
