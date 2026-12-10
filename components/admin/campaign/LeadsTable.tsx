'use client'

import {useEffect,useMemo,useState} from 'react'
import * as XLSX from 'xlsx'
import {ArrowRight,CheckSquare,Copy,Download,FileArchive,FileCheck2,FileWarning,Filter,MessageCircle,Phone,Plus,Search,Square,Trash2,Upload,X,Zap} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {CAMPAIGN_STAGES,calcSuryaGharSubsidy,stageLabel} from '../../../lib/surya-ghar-campaign'
import {INSTALL_STEPS} from '../../../lib/installation-process'
import {docSummary,docLabel} from '../../../lib/campaign-documents'
import {activeLeadFilters,currentStep,DEFAULT_LEAD_FILTERS,filterLeads,followState,leadSize,type LeadFilters,type LeadRow} from '../../../lib/campaign-lead-filters'
import {chunk} from '../../../lib/web-registration-filters'
import {ProcessChip} from './ProcessSteps'
import {bulkStepDone,downloadDocsZip} from './bulk-actions'
import s from './campaign-workspace.module.css'

type Can=(a:'create'|'edit'|'delete'|'export')=>boolean
type Staff={id:string;full_name:string|null;company_name?:string|null;admin_role?:string|null;role?:string}
type DocRow={lead_id:string;doc_type:string;status:string|null}
const money=(n:number)=>`₹${Math.round(n).toLocaleString('en-IN')}`
const day=(v:any)=>v?new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'short'}):'—'
const SOURCES:Record<string,string>={village_camp:'Village camp',website:'Website',excel_import:'Excel import',referral:'Referral',walk_in:'Walk-in'}

type Props={leads:LeadRow[];camps:any[];staff:Staff[];docs:Map<string,DocRow[]>;can:Can;seesAll:boolean;isPartner:boolean;me:string|null;processReady:boolean
 openLead:(l:any)=>void;newLead:()=>void;reload:()=>Promise<void>|void;setErr:(m:string)=>void;flash:(m:string)=>void;whatsapp:(l:any)=>void
 importSheet?:(e:React.ChangeEvent<HTMLInputElement>)=>void;importing?:boolean;preset?:Partial<LeadFilters>|null}

/** Household table: every filter, bulk selection and bulk actions, quick actions per row. */
export default function LeadsTable(p:Props){
 const {leads,camps,staff,docs,can,seesAll,isPartner,me}=p
 const [f,setF]=useState<LeadFilters>({...DEFAULT_LEAD_FILTERS,...(p.preset||{})}),[more,setMore]=useState(false)
 const [sel,setSel]=useState<Set<string>>(new Set()),[busy,setBusy]=useState(false),[zip,setZip]=useState('')
 useEffect(()=>{if(p.preset)setF({...DEFAULT_LEAD_FILTERS,...p.preset})},[p.preset])
 const set=<K extends keyof LeadFilters>(k:K,v:LeadFilters[K])=>setF(x=>({...x,[k]:v,...(k==='district'?{taluka:'all'}:{})}))
 const staffName=(id?:string|null)=>id?(staff.find(x=>x.id===id)?.full_name||staff.find(x=>x.id===id)?.company_name||'Staff'):''
 const partners=staff.filter(x=>x.admin_role==='registration_partner')
 const team=staff.filter(x=>x.admin_role!=='registration_partner')
 const campById=useMemo(()=>Object.fromEntries(camps.map(c=>[c.id,c])),[camps])

 const shown=useMemo(()=>filterLeads(leads,f,{me,docs}),[leads,f,me,docs])
 const opts=useMemo(()=>{
  const count=(pick:(l:LeadRow)=>string|null|undefined,rows=leads)=>{const m=new Map<string,number>();for(const l of rows){const k=pick(l);if(k)m.set(k,(m.get(k)||0)+1)}return [...m.entries()].sort((a,b)=>b[1]-a[1])}
  return {districts:count(l=>l.district),talukas:count(l=>l.taluka,leads.filter(l=>f.district==='all'||l.district===f.district)),sources:count(l=>l.lead_source)}
 },[leads,f.district])
 const ids=shown.map(l=>l.id),allSel=ids.length>0&&ids.every(i=>sel.has(i)),selRows=leads.filter(l=>sel.has(l.id))
 const toggle=(i:string)=>setSel(x=>{const n=new Set(x);if(n.has(i))n.delete(i);else n.add(i);return n})
 const toggleAll=()=>setSel(x=>{const n=new Set(x);if(allSel)ids.forEach(i=>n.delete(i));else ids.forEach(i=>n.add(i));return n})
 const nFilters=activeLeadFilters(f)

 async function bulk(patch:Record<string,any>,label:string,activity?:string){
  const list=[...sel];if(!list.length)return
  setBusy(true);let done=0
  for(const part of chunk(list,200)){
   const {data,error}=await supabase.from('campaign_leads').update(patch).in('id',part).select('id')
   if(error){setBusy(false);p.setErr(error.message);return}
   done+=data?.length||0
   if(activity&&data?.length)await supabase.from('campaign_lead_activities').insert(data.map((d:any)=>({lead_id:d.id,activity_type:'assignment',message:activity,created_by:me})))
  }
  setBusy(false);await p.reload();p.flash(`${done} household${done===1?'':'s'}: ${label}.${done<list.length?` ${list.length-done} not allowed.`:''}`)
 }
 async function bulkDelete(){
  const list=[...sel];if(!list.length)return
  if(!confirm(`Permanently delete ${list.length} household${list.length===1?'':'s'} with their activity and documents?\n\nThis cannot be undone.`))return
  setBusy(true);let done=0
  for(const part of chunk(list,200)){const {data,error}=await supabase.from('campaign_leads').delete().in('id',part).select('id');if(error){p.setErr(error.message);break}done+=data?.length||0}
  setBusy(false);setSel(new Set());await p.reload();p.flash(done?`${done} household${done===1?'':'s'} deleted.`:'Nothing deleted: your role cannot delete households.')
 }
 function exportRows(rows:LeadRow[]){
  const sheet=XLSX.utils.json_to_sheet(rows.map(l=>{const d=docSummary(l,docs.get(l.id)||[]);const sub=l.system_kw?calcSuryaGharSubsidy(l.system_kw,l.category as any):null;const st=currentStep(l)
   return {Name:l.full_name,Mobile:l.mobile||'',Village:l.village||'',Taluka:l.taluka||'',District:l.district,Camp:campById[l.camp_id||'']?.camp_code||'','Consumer no.':l.consumer_number||'',Category:(l.category||'general').toUpperCase(),'System kW':l.system_kw||'','Household pays':sub?sub.householdPays:'',Stage:stageLabel(l.stage),Step:st>9?'All done':`${st}. ${INSTALL_STEPS[st-1].title}`,'Documents':`${d.have.length}/${d.required.length}`,'Missing documents':d.missing.map(docLabel).join(', '),'Application no.':l.portal_application_no||'',Owner:staffName(l.assigned_to),Partner:staffName(l.partner_user_id),'Next follow-up':l.next_follow_up_at?String(l.next_follow_up_at).slice(0,10):'',Source:SOURCES[l.lead_source||'']||l.lead_source||'',Added:String(l.created_at).slice(0,10)}}))
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Households');XLSX.writeFile(book,`surya-ghar-households-${new Date().toISOString().slice(0,10)}.xlsx`)
  void Promise.resolve(supabase.rpc('log_admin_activity',{p_event:'export',p_module:'campaigns',p_path:'/admin/campaigns',p_description:`Exported ${rows.length} households`})).catch(()=>{})
 }
 async function stepAll(key:string){
  const step=INSTALL_STEPS.find(x=>x.key===key);if(!step||!selRows.length)return
  const date=prompt(`Mark step ${step.n} "${step.title}" done for ${selRows.length} household${selRows.length===1?'':'s'}.\nDate (YYYY-MM-DD):`,new Date(Date.now()+5.5*3600_000).toISOString().slice(0,10))
  if(!date)return
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){p.setErr('Write the date as YYYY-MM-DD.');return}
  setBusy(true);const r=await bulkStepDone(selRows,key,date,me);setBusy(false);await p.reload()
  if(r.failed.length)p.setErr(`${r.ok} updated, ${r.failed.length} not allowed: ${r.failed.slice(0,3).join('; ')}`);else p.flash(`Step ${step.n} done for ${r.ok} household${r.ok===1?'':'s'}.`)
 }
 async function zipSelected(){
  setBusy(true);setZip('0')
  try{const r=await downloadDocsZip(selRows,me,(d,t)=>setZip(`${d}/${t}`));p.flash(`ZIP ready: ${r.files} files from ${r.households} households.`)}
  catch(e:any){p.setErr(e.message)}finally{setBusy(false);setZip('')}
 }
 async function copy(t:string){try{await navigator.clipboard.writeText(t);p.flash('Copied.')}catch{p.setErr('Could not copy.')}}

 return <>
  <section className="campToolbar">
   <div className="rfqSearch"><Search size={17}/><input aria-label="Search households" placeholder="Search name, mobile, village, consumer / application no…" value={f.q} onChange={e=>set('q',e.target.value)}/></div>
   <select aria-label="Stage" value={f.stage} onChange={e=>set('stage',e.target.value)}><option value="all">All stages</option><option value="open">Open (not closed / lost)</option>{CAMPAIGN_STAGES.map(x=><option key={x.key} value={x.key}>{x.label}</option>)}</select>
   <select aria-label="Step" value={f.step} onChange={e=>set('step',e.target.value)}><option value="all">Any step</option>{INSTALL_STEPS.map(x=><option key={x.key} value={String(x.n)}>Step {x.n}: {x.title}</option>)}<option value="done">All 9 steps done</option></select>
   {!isPartner&&<select aria-label="Owner" value={f.owner} onChange={e=>set('owner',e.target.value)}><option value="all">Any owner</option><option value="me">Mine</option><option value="none">Unassigned</option>{team.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name||'Staff'}</option>)}</select>}
   <select aria-label="Documents" value={f.docs} onChange={e=>set('docs',e.target.value as LeadFilters['docs'])}><option value="all">Any documents</option><option value="complete">Documents complete</option><option value="partial">Documents partly uploaded</option><option value="none">No documents yet</option></select>
   <button className={`adminBtn ghost ${s.filterBtn}`} onClick={()=>setMore(v=>!v)} aria-expanded={more}><Filter size={15}/>More filters{nFilters?<span className={s.badge}>{nFilters}</span>:null}</button>
   <div className="campToolbarActions">
    {!isPartner&&can('create')&&p.importSheet&&<label className="adminBtn ghost"><Upload size={16}/>{p.importing?'Importing…':'Import Excel'}<input hidden type="file" accept=".xlsx,.xls,.csv" onChange={p.importSheet} disabled={p.importing}/></label>}
    {can('export')&&<button className="adminBtn ghost" onClick={()=>exportRows(shown)} disabled={!shown.length}><Download size={16}/>Excel ({shown.length})</button>}
    {!isPartner&&can('create')&&<button className="adminBtn" onClick={p.newLead}><Plus size={16}/>Add household</button>}
   </div>
  </section>
  {(more||f.date==='custom')&&<div className={s.filterPanel}>
   <label>District<select value={f.district} onChange={e=>set('district',e.target.value)}><option value="all">All districts</option>{opts.districts.map(([k,n])=><option key={k} value={k}>{k} ({n})</option>)}</select></label>
   <label>Taluka<select value={f.taluka} onChange={e=>set('taluka',e.target.value)}><option value="all">All talukas</option>{opts.talukas.map(([k,n])=><option key={k} value={k}>{k} ({n})</option>)}</select></label>
   <label>Camp<select value={f.camp} onChange={e=>set('camp',e.target.value)}><option value="all">All camps</option><option value="none">No camp</option>{camps.map(c=><option key={c.id} value={c.id}>{c.camp_code} · {c.village}</option>)}</select></label>
   {!isPartner&&<label>Registration partner<select value={f.partner} onChange={e=>set('partner',e.target.value)}><option value="all">Any</option><option value="any">Handed to a partner</option><option value="none">Not handed over</option>{partners.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name}</option>)}</select></label>}
   <label>Follow-up<select value={f.follow} onChange={e=>set('follow',e.target.value as LeadFilters['follow'])}><option value="all">Any</option><option value="overdue">Overdue</option><option value="today">Due today</option><option value="upcoming">Upcoming</option><option value="none">No date set</option></select></label>
   <label>System size<select value={f.size} onChange={e=>set('size',e.target.value as LeadFilters['size'])}><option value="all">All sizes</option><option value="standard">Up to 2.18 kW</option><option value="big">3 kW+</option><option value="unknown">Not decided</option></select></label>
   <label>Category<select value={f.category} onChange={e=>set('category',e.target.value)}><option value="all">All</option><option value="general">General</option><option value="sc">SC</option><option value="st">ST</option></select></label>
   <label>Source<select value={f.source} onChange={e=>set('source',e.target.value)}><option value="all">All sources</option>{opts.sources.map(([k,n])=><option key={k} value={k}>{SOURCES[k]||k} ({n})</option>)}</select></label>
   <label>Added<select value={f.date} onChange={e=>set('date',e.target.value as LeadFilters['date'])}><option value="all">Any time</option><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="custom">Custom range…</option></select></label>
   {f.date==='custom'&&<><label>From<input type="date" value={f.from} onChange={e=>set('from',e.target.value)}/></label><label>To<input type="date" value={f.to} onChange={e=>set('to',e.target.value)}/></label></>}
   <label>Sort<select value={f.sort} onChange={e=>set('sort',e.target.value as LeadFilters['sort'])}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="follow">Follow-up date</option><option value="stage">Stage</option><option value="name">Name A–Z</option></select></label>
   <button className="adminBtn ghost" onClick={()=>setF({...DEFAULT_LEAD_FILTERS,q:f.q})} disabled={!nFilters}><X size={15}/>Clear filters</button>
  </div>}

  {sel.size>0&&<div className={s.bulkBar} role="region" aria-label="Bulk actions">
   <b>{sel.size} selected</b>
   <button className="adminBtn ghost" onClick={()=>setSel(new Set())}><X size={14}/>Clear</button>
   {can('edit')&&<select value="" disabled={busy} onChange={e=>e.target.value&&bulk({stage:e.target.value,...(e.target.value!=='lead'&&e.target.value!=='lost'?{portal_registered:true}:{})},`stage → ${stageLabel(e.target.value)}`)} aria-label="Set stage"><option value="">Set stage…</option>{CAMPAIGN_STAGES.map(x=><option key={x.key} value={x.key}>{x.label}</option>)}</select>}
   {can('edit')&&!isPartner&&<select value="" disabled={busy} onChange={e=>{const v=e.target.value;if(!v)return;const id=v==='none'?null:v==='me'?me:v;bulk({assigned_to:id},id?`owner → ${staffName(id)}`:'owner removed',id?`Assigned to ${staffName(id)}`:'Owner removed')}} aria-label="Assign owner"><option value="">Assign owner…</option><option value="me">Me</option>{team.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name||'Staff'}</option>)}<option value="none">— Remove owner</option></select>}
   {can('edit')&&!isPartner&&partners.length>0&&<select value="" disabled={busy} onChange={e=>{const v=e.target.value;if(!v)return;const id=v==='none'?null:v;bulk({partner_user_id:id},id?`handed to ${staffName(id)}`:'taken back from partner',id?`Handed over to ${staffName(id)} for portal registration`:'Taken back from registration partner')}} aria-label="Hand over to partner"><option value="">Hand to partner…</option>{partners.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name}</option>)}<option value="none">— Take back</option></select>}
   {can('edit')&&!isPartner&&<select value="" disabled={busy} onChange={e=>{const v=e.target.value;if(!v)return;bulk({camp_id:v==='none'?null:v},v==='none'?'camp removed':`camp → ${campById[v]?.camp_code}`)}} aria-label="Move to camp"><option value="">Move to camp…</option>{camps.map(c=><option key={c.id} value={c.id}>{c.camp_code} · {c.village}</option>)}<option value="none">— No camp</option></select>}
   {can('edit')&&<label className={s.bulkDate}>Follow-up<input type="date" disabled={busy} onChange={e=>e.target.value&&bulk({next_follow_up_at:`${e.target.value}T10:00:00+05:30`},`follow-up ${e.target.value}`)}/></label>}
   {can('edit')&&p.processReady&&<select value="" disabled={busy} onChange={e=>e.target.value&&stepAll(e.target.value)} aria-label="Mark step done"><option value="">Mark step done…</option>{INSTALL_STEPS.map(x=><option key={x.key} value={x.key}>Step {x.n}: {x.title}</option>)}</select>}
   <button className="adminBtn ghost" disabled={busy} onClick={zipSelected}><FileArchive size={14}/>{zip?`ZIP ${zip}…`:'Documents ZIP'}</button>
   {can('export')&&<button className="adminBtn ghost" onClick={()=>exportRows(selRows)}><Download size={14}/>Export</button>}
   <button className="adminBtn ghost" onClick={()=>copy(selRows.map(l=>l.mobile).filter(Boolean).join('\n'))}><Copy size={14}/>Copy numbers</button>
   {can('delete')&&seesAll&&<button className={`adminBtn ${s.danger}`} disabled={busy} onClick={bulkDelete}><Trash2 size={14}/>Delete</button>}
  </div>}

  <section className="adminPanel rfqTablePanel"><div className="adminTableWrap"><table className="adminTable"><thead><tr>
   <th className={s.checkCol}><button className={s.check} onClick={toggleAll} disabled={!shown.length} aria-label={allSel?'Unselect all shown':'Select all shown'}>{allSel?<CheckSquare size={17}/>:<Square size={17}/>}</button></th>
   <th>Household</th><th>Village / camp</th><th>System</th><th>Stage &amp; step</th><th>Documents</th><th>Owner</th><th>Follow-up</th><th>Quick actions</th>
  </tr></thead><tbody>
   {shown.length?shown.map(l=>{const sub=l.system_kw?calcSuryaGharSubsidy(l.system_kw,l.category as any):null;const d=docSummary(l,docs.get(l.id)||[]);const fs=followState(l,new Date());const on=sel.has(l.id)
    return <tr key={l.id} className={on?s.selectedRow:undefined}>
     <td className={s.checkCol}><button className={s.check} onClick={()=>toggle(l.id)} aria-pressed={on} aria-label={`${on?'Unselect':'Select'} ${l.full_name}`}>{on?<CheckSquare size={17}/>:<Square size={17}/>}</button></td>
     <td><button className="rfqOpportunity" onClick={()=>p.openLead(l)}><b>{l.full_name}</b><span>{l.mobile||'No mobile'}{l.consumer_number?` · ${l.consumer_number}`:''}</span></button></td>
     <td>{l.village||'—'}<span className="tableSub">{campById[l.camp_id||'']?.camp_code||'No camp'} · {l.district}</span></td>
     <td>{l.system_kw?`${l.system_kw} kW`:'—'}{leadSize(l)==='big'&&<span className={s.bigTag}><Zap size={11}/>3 kW+</span>}<span className="tableSub">{sub?`${money(sub.householdPays)} · ${(l.category||'general').toUpperCase()}`:(l.category||'general').toUpperCase()}</span></td>
     <td>{stageLabel(l.stage)}{p.processReady&&<ProcessChip lead={l}/>}{l.portal_application_no&&<span className="tableSub">App {l.portal_application_no}</span>}</td>
     <td>{d.state==='complete'?<span className={`${s.docPill} ${s.docOk}`}><FileCheck2 size={13}/>{d.have.length}/{d.required.length}</span>:<span className={`${s.docPill} ${d.state==='none'?s.docNone:s.docPart}`} title={`Missing: ${d.missing.map(docLabel).join(', ')}`}><FileWarning size={13}/>{d.have.length}/{d.required.length}</span>}{d.rejected.length>0&&<span className="tableSub">{d.rejected.length} rejected</span>}</td>
     <td>{staffName(l.assigned_to)||<span className="muted">Unassigned</span>}{l.partner_user_id&&<span className="tableSub">Partner: {staffName(l.partner_user_id)}</span>}</td>
     <td><span className={fs==='overdue'?'followDue':fs==='today'?s.today:''}>{fs==='closed'?'—':day(l.next_follow_up_at)}</span></td>
     <td className="campRowActions">{l.mobile&&<a className="iconBtn" href={`tel:+91${l.mobile}`} title="Call"><Phone size={16}/></a>}{l.mobile&&<button className="iconBtn" onClick={()=>p.whatsapp(l)} title="WhatsApp"><MessageCircle size={16}/></button>}<button className="iconBtn" onClick={()=>p.openLead(l)} title="Open (documents, steps, notes)"><ArrowRight size={16}/></button></td>
    </tr>}):<tr><td colSpan={9} className="emptyCell">{leads.length?<>No households match. <button className={s.linkBtn} onClick={()=>setF(DEFAULT_LEAD_FILTERS)}>Clear all filters</button></>:isPartner?'No households have been handed to you yet.':'No households yet. Add one, register at a camp, or import the Excel tracker.'}</td></tr>}
  </tbody></table></div>
  {shown.length>0&&<p className={s.footNote}>Showing {shown.length} of {leads.length}{sel.size?` · ${sel.size} selected`:''}{!seesAll?' · you see households assigned to you, added by you, or in your camps':''}</p>}
  </section>
 </>
}
