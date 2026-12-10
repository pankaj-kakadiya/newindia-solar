'use client'

import {useMemo,useState} from 'react'
import * as XLSX from 'xlsx'
import {ArrowRight,CalendarCheck,CalendarClock,CheckSquare,ClipboardX,Copy,Download,Filter,MessageCircle,Phone,Plus,Search,Square,Tent,Trash2,UserX,Users,X} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {whatsappLink} from '../../../lib/surya-ghar-campaign'
import {chunk} from '../../../lib/web-registration-filters'
import {CAMP_STATUS,CHECKLIST,DEFAULT_CAMP_FILTERS,activeCampFilters,campCounts,campPrep,daysTo,filterCamps,relDay,type CampFilters,type CampLeadStats,type CampRow} from '../../../lib/campaign-camp-filters'
import s from './campaign-workspace.module.css'

type Can=(a:'create'|'edit'|'delete'|'export')=>boolean
type Staff={id:string;full_name:string|null;company_name?:string|null;admin_role?:string|null}
const day=(v:any)=>v?new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'2-digit'}):'—'
const sarpanchText=(c:CampRow)=>`નમસ્તે ${c.sarpanch_name||'સરપંચશ્રી'}, ન્યૂ ઇન્ડિયા સોલાર તરફથી. ${c.village} ગામમાં સોલાર કેમ્પ${c.camp_date?` (${day(c.camp_date)})`:''} અંગે વાત કરવી છે.`

type Props={camps:CampRow[];staff:Staff[];can:Can;me:string|null;plannerReady:boolean;stats:(id:string)=>CampLeadStats
 openCamp:(c:CampRow)=>void;newCamp:()=>void;openLeads:(campId:string)=>void;reload:()=>Promise<void>|void;setErr:(m:string)=>void;flash:(m:string)=>void}

/** Village camps: clickable summary, every filter, bulk selection and bulk edits, quick actions per row. */
export default function CampsTab(p:Props){
 const {camps,staff,can,me}=p
 const [f,setF]=useState<CampFilters>(DEFAULT_CAMP_FILTERS),[more,setMore]=useState(false)
 const [sel,setSel]=useState<Set<string>>(new Set()),[busy,setBusy]=useState(false)
 const set=<K extends keyof CampFilters>(k:K,v:CampFilters[K])=>setF(x=>({...x,[k]:v,...(k==='district'?{taluka:'all'}:{})}))
 const team=staff.filter(x=>x.admin_role!=='registration_partner')
 const staffName=(id?:string|null)=>id?(staff.find(x=>x.id===id)?.full_name||staff.find(x=>x.id===id)?.company_name||'Staff'):''
 const shown=useMemo(()=>filterCamps(camps,f,{me,stats:p.stats}),[camps,f,me,p.stats])
 const k=useMemo(()=>campCounts(camps,p.stats),[camps,p.stats])
 const opts=useMemo(()=>{const count=(pick:(c:CampRow)=>string|null|undefined,rows=camps)=>{const m=new Map<string,number>();for(const c of rows){const v=pick(c);if(v)m.set(v,(m.get(v)||0)+1)}return [...m.entries()].sort((a,b)=>b[1]-a[1])}
  return {districts:count(c=>c.district),talukas:count(c=>c.taluka,camps.filter(c=>f.district==='all'||c.district===f.district))}},[camps,f.district])
 const ids=shown.map(c=>c.id),allSel=ids.length>0&&ids.every(i=>sel.has(i)),selRows=camps.filter(c=>sel.has(c.id))
 const toggle=(i:string)=>setSel(x=>{const n=new Set(x);if(n.has(i))n.delete(i);else n.add(i);return n})
 const toggleAll=()=>setSel(x=>{const n=new Set(x);if(allSel)ids.forEach(i=>n.delete(i));else ids.forEach(i=>n.add(i));return n})
 const nFilters=activeCampFilters(f)
 const preset=(patch:Partial<CampFilters>)=>{setF({...DEFAULT_CAMP_FILTERS,q:f.q,...patch});setSel(new Set())}

 async function bulk(patch:Record<string,any>,label:string,list=[...sel]){
  if(!list.length)return
  setBusy(true);let done=0
  for(const part of chunk(list,200)){const {data,error}=await supabase.from('campaign_camps').update(patch).in('id',part).select('id');if(error){setBusy(false);p.setErr(error.message);return}done+=data?.length||0}
  setBusy(false);await p.reload();p.flash(`${done} camp${done===1?'':'s'}: ${label}.${done<list.length?` ${list.length-done} not allowed.`:''}`)
 }
 async function bulkChecklist(key:string,on:boolean){
  const item=CHECKLIST.find(([x])=>x===key);if(!item||!selRows.length)return
  setBusy(true);let done=0,failed=0
  for(const c of selRows){const {error}=await supabase.from('campaign_camps').update({checklist:{...(c.checklist||{}),[key]:on}}).eq('id',c.id);if(error)failed++;else done++}
  setBusy(false);await p.reload()
  if(failed)p.setErr(`${done} updated, ${failed} not allowed.`);else p.flash(`"${item[1]}" ${on?'ticked':'unticked'} for ${done} camp${done===1?'':'s'}.`)
 }
 function askText(field:'partner_vendor'|'bank_partner',label:string){
  const v=prompt(`${label} for ${sel.size} camp${sel.size===1?'':'s'} (leave empty to clear):`,'')
  if(v===null)return
  void bulk({[field]:v.trim()||null},v.trim()?`${label.toLowerCase()} → ${v.trim()}`:`${label.toLowerCase()} cleared`)
 }
 async function bulkDelete(){
  const list=[...sel];if(!list.length)return
  const withLeads=selRows.filter(c=>p.stats(c.id).leads>0).length
  if(!confirm(`Delete ${list.length} camp${list.length===1?'':'s'}?${withLeads?`\n\n${withLeads} of them have households: those stay, without a camp.`:''}\n\nThis cannot be undone.`))return
  setBusy(true);let done=0
  for(const part of chunk(list,200)){const {data,error}=await supabase.from('campaign_camps').delete().in('id',part).select('id');if(error){p.setErr(error.message);break}done+=data?.length||0}
  setBusy(false);setSel(new Set());await p.reload();p.flash(done?`${done} camp${done===1?'':'s'} deleted.`:'Nothing deleted: your role cannot delete camps.')
 }
 function exportRows(rows:CampRow[]){
  const sheet=XLSX.utils.json_to_sheet(rows.map(c=>{const st=p.stats(c.id),pr=campPrep(c)
   return {'Camp ID':c.camp_code,Date:c.camp_date?String(c.camp_date).slice(0,10):'',Status:CAMP_STATUS[c.status]||c.status,Village:c.village,Taluka:c.taluka||'',District:c.district,Venue:c.venue||'',Planner:staffName(c.planner_id),Sarpanch:c.sarpanch_name||'','Sarpanch phone':c.sarpanch_phone||'','Partner vendor':c.partner_vendor||'','Bank partner':c.bank_partner||'',Preparation:`${pr.done}/${pr.total}`,'Missing preparation':CHECKLIST.filter(([x])=>!c.checklist?.[x]).map(([,l])=>l).join('; '),Attendance:c.attendance??'',Households:st.leads,Registered:st.registered,Commissioned:st.commissioned,'Lead rate':c.attendance?`${Math.round(st.leads/c.attendance*100)}%`:'',Notes:c.notes||''}}))
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Village camps');XLSX.writeFile(book,`surya-ghar-camps-${new Date().toISOString().slice(0,10)}.xlsx`)
  void Promise.resolve(supabase.rpc('log_admin_activity',{p_event:'export',p_module:'campaigns',p_path:'/admin/campaigns',p_description:`Exported ${rows.length} camps`})).catch(()=>{})
 }
 async function copy(t:string){if(!t.trim()){p.setErr('No sarpanch numbers in the selected camps.');return}try{await navigator.clipboard.writeText(t);p.flash('Copied.')}catch{p.setErr('Could not copy.')}}
 const on=(patch:Partial<CampFilters>)=>Object.entries(patch).every(([key,v])=>(f as any)[key]===v)&&activeCampFilters(f)===Object.keys(patch).length

 return <>
  <div className={s.kpis}>
   <button onClick={()=>preset({when:'today'})} aria-pressed={on({when:'today'})}><Tent size={18}/><b>{k.today}</b><span>Camps today</span></button>
   <button onClick={()=>preset({when:'week'})} aria-pressed={on({when:'week'})}><CalendarClock size={18}/><b>{k.week}</b><span>Next 7 days</span></button>
   <button onClick={()=>preset({when:'upcoming',prep:'incomplete'})} aria-pressed={on({when:'upcoming',prep:'incomplete'})}><ClipboardX size={18}/><b>{k.prepMissing}</b><span>Upcoming, preparation not done</span></button>
   {p.plannerReady&&<button onClick={()=>preset({planner:'none',status:'active'})} aria-pressed={on({planner:'none',status:'active'})}><UserX size={18}/><b>{k.noPlanner}</b><span>No camp planner</span></button>}
   <button onClick={()=>preset({status:'completed'})} aria-pressed={on({status:'completed'})}><CalendarCheck size={18}/><b>{k.completed}</b><span>Completed · {k.leads} households, {k.registered} registered</span></button>
  </div>

  <section className="campToolbar">
   <div className="rfqSearch"><Search size={17}/><input aria-label="Search camps" placeholder="Search camp ID, village, venue, sarpanch, vendor…" value={f.q} onChange={e=>set('q',e.target.value)}/></div>
   <select aria-label="Status" value={f.status} onChange={e=>set('status',e.target.value)}><option value="all">All statuses</option><option value="active">Planned + announced</option>{Object.entries(CAMP_STATUS).map(([key,v])=><option key={key} value={key}>{v}</option>)}</select>
   <select aria-label="When" value={f.when} onChange={e=>set('when',e.target.value as CampFilters['when'])}><option value="all">Any date</option><option value="today">Today</option><option value="week">Next 7 days</option><option value="upcoming">Upcoming</option><option value="past">Past</option><option value="nodate">No date yet</option><option value="custom">Date range…</option></select>
   {p.plannerReady&&<select aria-label="Planner" value={f.planner} onChange={e=>set('planner',e.target.value)}><option value="all">Any planner</option><option value="me">My camps</option><option value="none">No planner</option>{team.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name||'Staff'}</option>)}</select>}
   <button className={`adminBtn ghost ${s.filterBtn}`} onClick={()=>setMore(v=>!v)} aria-expanded={more}><Filter size={15}/>More filters{nFilters?<span className={s.badge}>{nFilters}</span>:null}</button>
   <div className="campToolbarActions">
    {can('export')&&<button className="adminBtn ghost" onClick={()=>exportRows(shown)} disabled={!shown.length}><Download size={16}/>Excel ({shown.length})</button>}
    {can('create')&&<button className="adminBtn" onClick={p.newCamp}><Plus size={16}/>Add camp</button>}
   </div>
  </section>
  {(more||f.when==='custom')&&<div className={s.filterPanel}>
   <label>District<select value={f.district} onChange={e=>set('district',e.target.value)}><option value="all">All districts</option>{opts.districts.map(([key,n])=><option key={key} value={key}>{key} ({n})</option>)}</select></label>
   <label>Taluka<select value={f.taluka} onChange={e=>set('taluka',e.target.value)}><option value="all">All talukas</option>{opts.talukas.map(([key,n])=><option key={key} value={key}>{key} ({n})</option>)}</select></label>
   {f.when==='custom'&&<><label>From<input type="date" value={f.from} onChange={e=>set('from',e.target.value)}/></label><label>To<input type="date" value={f.to} onChange={e=>set('to',e.target.value)}/></label></>}
   <label>Preparation<select value={f.prep} onChange={e=>set('prep',e.target.value as CampFilters['prep'])}><option value="all">Any</option><option value="incomplete">Not complete</option><option value="complete">All {CHECKLIST.length} done</option></select></label>
   <label>Households<select value={f.leads} onChange={e=>set('leads',e.target.value as CampFilters['leads'])}><option value="all">Any</option><option value="with">With households</option><option value="none">No households yet</option></select></label>
   <label>Sort<select value={f.sort} onChange={e=>set('sort',e.target.value as CampFilters['sort'])}><option value="smart">Today, then upcoming, then past</option><option value="date_asc">Date (oldest first)</option><option value="date_desc">Date (newest first)</option><option value="leads">Most households</option><option value="code">Camp ID</option><option value="village">Village A–Z</option></select></label>
   <button className="adminBtn ghost" onClick={()=>setF({...DEFAULT_CAMP_FILTERS,q:f.q})} disabled={!nFilters&&f.sort==='smart'}><X size={15}/>Clear filters</button>
  </div>}

  {sel.size>0&&<div className={s.bulkBar} role="region" aria-label="Bulk actions">
   <b>{sel.size} selected</b>
   <button className="adminBtn ghost" onClick={()=>setSel(new Set())}><X size={14}/>Clear</button>
   {can('edit')&&<select value="" disabled={busy} onChange={e=>e.target.value&&bulk({status:e.target.value},`status → ${CAMP_STATUS[e.target.value]}`)} aria-label="Set status"><option value="">Set status…</option>{Object.entries(CAMP_STATUS).map(([key,v])=><option key={key} value={key}>{v}</option>)}</select>}
   {can('edit')&&<label className={s.bulkDate}>Move to date<input type="date" disabled={busy} onChange={e=>e.target.value&&bulk({camp_date:e.target.value},`date → ${day(e.target.value)}`)}/></label>}
   {can('edit')&&p.plannerReady&&<select value="" disabled={busy} onChange={e=>{const v=e.target.value;if(!v)return;const id=v==='none'?null:v==='me'?me:v;bulk({planner_id:id},id?`planner → ${staffName(id)}`:'planner removed')}} aria-label="Assign planner"><option value="">Assign planner…</option><option value="me">Me</option>{team.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name||'Staff'}</option>)}<option value="none">— Remove planner</option></select>}
   {can('edit')&&<select value="" disabled={busy} onChange={e=>{const v=e.target.value;if(!v)return;const [key,state]=v.split('|');bulkChecklist(key,state==='on')}} aria-label="Preparation checklist"><option value="">Tick preparation…</option><optgroup label="Mark done">{CHECKLIST.map(([key,l])=><option key={key} value={`${key}|on`}>✓ {l}</option>)}</optgroup><optgroup label="Mark not done">{CHECKLIST.map(([key,l])=><option key={key} value={`${key}|off`}>✗ {l}</option>)}</optgroup></select>}
   {can('edit')&&<button className="adminBtn ghost" disabled={busy} onClick={()=>askText('partner_vendor','Partner vendor')}>Partner vendor…</button>}
   {can('edit')&&<button className="adminBtn ghost" disabled={busy} onClick={()=>askText('bank_partner','Bank partner')}>Bank partner…</button>}
   {can('export')&&<button className="adminBtn ghost" onClick={()=>exportRows(selRows)}><Download size={14}/>Export</button>}
   <button className="adminBtn ghost" onClick={()=>copy(selRows.map(c=>c.sarpanch_phone).filter(Boolean).join('\n'))}><Copy size={14}/>Copy sarpanch numbers</button>
   {can('delete')&&<button className={`adminBtn ${s.danger}`} disabled={busy} onClick={bulkDelete}><Trash2 size={14}/>Delete</button>}
  </div>}

  <section className="adminPanel rfqTablePanel"><div className="adminTableWrap"><table className="adminTable"><thead><tr>
   <th className={s.checkCol}><button className={s.check} onClick={toggleAll} disabled={!shown.length} aria-label={allSel?'Unselect all shown':'Select all shown'}>{allSel?<CheckSquare size={17}/>:<Square size={17}/>}</button></th>
   <th>Camp</th><th>Date</th><th>Village</th><th>Status</th>{p.plannerReady&&<th>Planner</th>}<th>Preparation</th><th className="num">Attendance</th><th className="num">Households</th><th className="num">Registered</th><th>Quick actions</th>
  </tr></thead><tbody>
   {shown.length?shown.map(c=>{const st=p.stats(c.id),pr=campPrep(c),n=daysTo(c),picked=sel.has(c.id),wa=whatsappLink(c.sarpanch_phone,sarpanchText(c))
    return <tr key={c.id} className={picked?s.selectedRow:undefined}>
     <td className={s.checkCol}><button className={s.check} onClick={()=>toggle(c.id)} aria-pressed={picked} aria-label={`${picked?'Unselect':'Select'} ${c.camp_code}`}>{picked?<CheckSquare size={17}/>:<Square size={17}/>}</button></td>
     <td><button className="rfqOpportunity" onClick={()=>p.openCamp(c)}><b>{c.camp_code}</b><span>{c.venue||'Venue not set'}</span></button></td>
     <td>{day(c.camp_date)}<span className={`tableSub ${n===0&&c.status!=='cancelled'?s.today:''}`}>{c.status==='cancelled'?'Cancelled':relDay(c)}</span></td>
     <td>{c.village}<span className="tableSub">{[c.taluka,c.district].filter(Boolean).join(', ')}</span></td>
     <td>{can('edit')?<select className={`campBadge ${c.status} campBadgeSelect`} aria-label={`Status of ${c.camp_code}`} value={c.status} disabled={busy} onChange={e=>bulk({status:e.target.value},`status → ${CAMP_STATUS[e.target.value]}`,[c.id])}>{Object.entries(CAMP_STATUS).map(([key,v])=><option key={key} value={key}>{v}</option>)}</select>:<span className={`campBadge ${c.status}`}>{CAMP_STATUS[c.status]}</span>}</td>
     {p.plannerReady&&<td>{staffName(c.planner_id)||<span className="muted">—</span>}</td>}
     <td><div className={s.prep} title={CHECKLIST.filter(([x])=>!c.checklist?.[x]).map(([,l])=>`Missing: ${l}`).join('\n')||'All done'}><span style={{width:`${pr.done/pr.total*100}%`}} className={pr.complete?s.prepDone:''}/></div><span className="tableSub">{pr.done}/{pr.total}</span></td>
     <td className="num">{c.attendance??'—'}</td>
     <td className="num">{st.leads}{c.attendance?<span className="tableSub">{Math.round(st.leads/c.attendance*100)}%</span>:null}</td>
     <td className="num">{st.registered}</td>
     <td className="campRowActions">
      <button className="iconBtn" onClick={()=>p.openLeads(c.id)} aria-label={`Households from ${c.camp_code}`} title="Households"><Users size={16}/></button>
      {c.sarpanch_phone&&<a className="iconBtn" href={`tel:+91${String(c.sarpanch_phone).replace(/\D/g,'').slice(-10)}`} aria-label={`Call sarpanch of ${c.village}`} title="Call sarpanch"><Phone size={16}/></a>}
      {wa&&<a className="iconBtn" href={wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp sarpanch of ${c.village}`} title="WhatsApp sarpanch"><MessageCircle size={16}/></a>}
      <button className="iconBtn" onClick={()=>p.openCamp(c)} aria-label={`Open ${c.camp_code}`} title="Open"><ArrowRight size={16}/></button>
     </td>
    </tr>}):<tr><td colSpan={p.plannerReady?11:10} className="emptyCell">{camps.length?'No camps match these filters.':'No camps yet. Click Add camp to plan the first one.'}</td></tr>}
  </tbody></table></div><p className={s.footNote}>{shown.length} of {camps.length} camps</p></section>
 </>
}
