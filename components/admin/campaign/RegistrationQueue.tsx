'use client'

import {useMemo,useState} from 'react'
import {ArrowRight,CheckSquare,ClipboardCheck,FileArchive,FileWarning,Loader2,Search,Square,X} from 'lucide-react'
import {docSummary,docLabel} from '../../../lib/campaign-documents'
import {INSTALL_STEPS,processProgress} from '../../../lib/installation-process'
import {bulkStepDone,downloadDocsZip,saveApplicationNo} from './bulk-actions'
import {chunk} from '../../../lib/web-registration-filters'
import {supabase} from '../../../lib/supabase'
import s from './campaign-workspace.module.css'

type Can=(a:'create'|'edit'|'delete'|'export')=>boolean
type Staff={id:string;full_name:string|null;company_name?:string|null;admin_role?:string|null}
type Bucket='ready'|'docs'|'registered'|'all'|'unassigned'
const REG_STEPS=['registration','application','feasibility']
const day=(v:any)=>v?new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'short'}):'—'

type Props={leads:any[];staff:Staff[];docs:Map<string,{lead_id:string;doc_type:string;status:string|null}[]>;can:Can;seesAll:boolean;isPartner:boolean;me:string|null
 openLead:(l:any)=>void;reload:()=>Promise<void>|void;setErr:(m:string)=>void;flash:(m:string)=>void}

/**
 * Portal registration work for Ananya Solar (or our back office): households with complete documents and
 * no application number first, then those waiting for documents, then registered ones moving through steps 3–4.
 */
export default function RegistrationQueue({leads,staff,docs,can,seesAll,isPartner,me,openLead,reload,setErr,flash}:Props){
 const partners=staff.filter(x=>x.admin_role==='registration_partner')
 const [partner,setPartner]=useState<string>(isPartner?(me||''):'all'),[bucket,setBucket]=useState<Bucket>('ready'),[q,setQ]=useState('')
 const [sel,setSel]=useState<Set<string>>(new Set()),[busy,setBusy]=useState(''),[apps,setApps]=useState<Record<string,string>>({}),[zip,setZip]=useState('')
 const name=(id?:string|null)=>id?(staff.find(x=>x.id===id)?.full_name||staff.find(x=>x.id===id)?.company_name||'Partner'):''

 const pool=useMemo(()=>leads.filter(l=>l.stage!=='lost'&&(isPartner?l.partner_user_id===me:partner==='all'?true:partner==='none'?!l.partner_user_id:l.partner_user_id===partner)),[leads,partner,isPartner,me])
 const classify=(l:any):Exclude<Bucket,'all'|'unassigned'>=>{const reg=Boolean(l.portal_application_no)||processProgress(l).current>2;if(reg)return 'registered';return docSummary(l,docs.get(l.id)||[]).complete?'ready':'docs'}
 const counts=useMemo(()=>{const c={ready:0,docs:0,registered:0};for(const l of pool)c[classify(l)]++;return c},[pool,docs])
 const unassignedReady=useMemo(()=>seesAll?leads.filter(l=>l.stage==='lead'&&!l.partner_user_id&&!l.portal_application_no&&docSummary(l,docs.get(l.id)||[]).complete):[],[leads,docs,seesAll])
 const shown=useMemo(()=>{const t=q.trim().toLowerCase();const base=bucket==='unassigned'?unassignedReady:pool.filter(l=>bucket==='all'||classify(l)===bucket);return base.filter(l=>!t||[l.full_name,l.mobile,l.village,l.consumer_number,l.portal_application_no].some(v=>String(v||'').toLowerCase().includes(t))).sort((a,b)=>String(a.partner_assigned_at||a.created_at).localeCompare(String(b.partner_assigned_at||b.created_at)))},[pool,bucket,q,unassignedReady,docs])
 const ids=shown.map(l=>l.id),allSel=ids.length>0&&ids.every(i=>sel.has(i)),selRows=leads.filter(l=>sel.has(l.id))
 const toggle=(i:string)=>setSel(x=>{const n=new Set(x);if(n.has(i))n.delete(i);else n.add(i);return n})

 async function saveApp(l:any){
  const v=(apps[l.id]??l.portal_application_no??'').trim()
  if(v===(l.portal_application_no||''))return
  setBusy(l.id)
  try{await saveApplicationNo(l,v,me);flash(v?`Application ${v} saved for ${l.full_name}.`:'Application number cleared.');await reload();setApps(a=>{const n={...a};delete n[l.id];return n})}
  catch(e:any){setErr(e.message)}finally{setBusy('')}
 }
 async function step(key:string){
  const st=INSTALL_STEPS.find(x=>x.key===key)!;if(!selRows.length)return
  const date=prompt(`Mark step ${st.n} "${st.title}" done for ${selRows.length} household${selRows.length===1?'':'s'}.\nDate (YYYY-MM-DD):`,new Date(Date.now()+5.5*3600_000).toISOString().slice(0,10))
  if(!date)return
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){setErr('Write the date as YYYY-MM-DD.');return}
  setBusy('bulk');const r=await bulkStepDone(selRows,key,date,me);setBusy('');await reload()
  if(r.failed.length)setErr(`${r.ok} updated, ${r.failed.length} failed: ${r.failed.slice(0,3).join('; ')}`);else flash(`Step ${st.n} done for ${r.ok} household${r.ok===1?'':'s'}.`)
 }
 async function zipNow(list:any[]){
  setBusy('bulk');setZip('0')
  try{const r=await downloadDocsZip(list,me,(d,t)=>setZip(`${d}/${t}`));flash(`ZIP ready: ${r.files} files from ${r.households} households.`)}
  catch(e:any){setErr(e.message)}finally{setBusy('');setZip('')}
 }
 async function handTo(to:string|null){
  const list=[...sel];if(!list.length)return
  setBusy('bulk');let done=0
  for(const part of chunk(list,200)){const {data,error}=await supabase.from('campaign_leads').update({partner_user_id:to}).in('id',part).select('id');if(error){setErr(error.message);break}done+=data?.length||0
   if(data?.length)await supabase.from('campaign_lead_activities').insert(data.map((d:any)=>({lead_id:d.id,activity_type:'assignment',message:to?`Handed over to ${name(to)} for portal registration`:'Taken back from registration partner',created_by:me})))}
  setBusy('');setSel(new Set());await reload();flash(`${done} household${done===1?'':'s'} ${to?`handed to ${name(to)}`:'taken back'}.`)
 }

 const tabs:[Bucket,string,number][]=[['ready','Ready to register',counts.ready],['docs','Waiting for documents',counts.docs],['registered','Registered · steps 3–4',counts.registered],['all','All',pool.length],...(seesAll?[['unassigned','Ready, not handed over',unassignedReady.length] as [Bucket,string,number]]:[])]

 return <>
  <section className={`adminPanel ${s.queueHead}`}>
   <div><h2><ClipboardCheck size={18}/>Portal registration queue</h2><p className="muted">{isPartner?'Households NewIndia handed to you. Download the documents, register on pmsuryaghar.gov.in, then type the application number here.':'Households handed to the registration partner, and those ready to hand over.'}</p></div>
   {!isPartner&&<label>Partner<select value={partner} onChange={e=>{setPartner(e.target.value);setSel(new Set())}}><option value="all">All households</option>{partners.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name}</option>)}<option value="none">Not handed over</option></select></label>}
  </section>
  <div className={s.segTabs} role="tablist">{tabs.map(([k,l,n])=><button key={k} role="tab" aria-selected={bucket===k} className={bucket===k?s.segOn:undefined} onClick={()=>{setBucket(k);setSel(new Set())}}>{l}<b>{n}</b></button>)}</div>
  <section className="campToolbar"><div className="rfqSearch"><Search size={17}/><input aria-label="Search" placeholder="Search name, mobile, village, consumer / application no…" value={q} onChange={e=>setQ(e.target.value)}/></div></section>

  {sel.size>0&&<div className={s.bulkBar} role="region" aria-label="Bulk actions">
   <b>{sel.size} selected</b>
   <button className="adminBtn ghost" onClick={()=>setSel(new Set())}><X size={14}/>Clear</button>
   <button className="adminBtn ghost" disabled={busy==='bulk'} onClick={()=>zipNow(selRows)}><FileArchive size={14}/>{zip?`ZIP ${zip}…`:'Download documents ZIP'}</button>
   {can('edit')&&<select value="" disabled={busy==='bulk'} onChange={e=>e.target.value&&step(e.target.value)} aria-label="Mark step done"><option value="">Mark step done…</option>{INSTALL_STEPS.filter(x=>REG_STEPS.includes(x.key)).map(x=><option key={x.key} value={x.key}>Step {x.n}: {x.title}</option>)}</select>}
   {seesAll&&can('edit')&&partners.length>0&&<select value="" disabled={busy==='bulk'} onChange={e=>{const v=e.target.value;if(v)void handTo(v==='none'?null:v)}} aria-label="Hand over"><option value="">Hand to partner…</option>{partners.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name}</option>)}<option value="none">— Take back</option></select>}
  </div>}

  <section className="adminPanel rfqTablePanel"><div className="adminTableWrap"><table className="adminTable"><thead><tr>
   <th className={s.checkCol}><button className={s.check} disabled={!shown.length} onClick={()=>setSel(x=>{const n=new Set(x);if(allSel)ids.forEach(i=>n.delete(i));else ids.forEach(i=>n.add(i));return n})} aria-label={allSel?'Unselect all':'Select all'}>{allSel?<CheckSquare size={17}/>:<Square size={17}/>}</button></th>
   <th>Household</th><th>Consumer no.</th><th>Documents</th><th>Application no.</th><th>Registration steps</th><th>{seesAll?'Partner':'Handed over'}</th><th></th>
  </tr></thead><tbody>
   {shown.length?shown.map(l=>{const d=docSummary(l,docs.get(l.id)||[]);const on=sel.has(l.id);const val=apps[l.id]??l.portal_application_no??''
    return <tr key={l.id} className={on?s.selectedRow:undefined}>
     <td className={s.checkCol}><button className={s.check} onClick={()=>toggle(l.id)} aria-pressed={on} aria-label={`${on?'Unselect':'Select'} ${l.full_name}`}>{on?<CheckSquare size={17}/>:<Square size={17}/>}</button></td>
     <td><button className="rfqOpportunity" onClick={()=>openLead(l)}><b>{l.full_name}</b><span>{l.mobile||'No mobile'} · {l.village||'—'}, {l.district}</span></button></td>
     <td>{l.consumer_number||<span className="muted">Missing</span>}<span className="tableSub">{(l.category||'general').toUpperCase()} · {l.system_kw||'—'} kW</span></td>
     <td>{d.complete?<span className={`${s.docPill} ${s.docOk}`}>{d.have.length}/{d.required.length} complete</span>:<span className={`${s.docPill} ${d.state==='none'?s.docNone:s.docPart}`} title={d.missing.map(docLabel).join(', ')}><FileWarning size={13}/>{d.have.length}/{d.required.length}</span>}{!d.complete&&<span className="tableSub">Missing: {d.missing.slice(0,2).map(docLabel).join(', ')}{d.missing.length>2?` +${d.missing.length-2}`:''}</span>}</td>
     <td>{can('edit')?<span className={s.appCell}><input value={val} placeholder="Application no." onChange={e=>setApps(a=>({...a,[l.id]:e.target.value}))} onKeyDown={e=>{if(e.key==='Enter')void saveApp(l)}} onBlur={()=>void saveApp(l)} aria-label={`Application number for ${l.full_name}`} disabled={busy===l.id}/>{busy===l.id&&<Loader2 size={14} className={s.spin}/>}</span>:(l.portal_application_no||'—')}</td>
     <td><span className={s.stepDots}>{INSTALL_STEPS.filter(x=>REG_STEPS.includes(x.key)).map(x=>{const done=Boolean(l.process?.[x.key]?.done_at)||processProgress(l).current>x.n;return <i key={x.key} className={done?s.stepOn:undefined} title={`Step ${x.n}: ${x.title}${done?' — done':''}`}>{x.n}</i>})}</span></td>
     <td>{seesAll?(name(l.partner_user_id)||<span className="muted">Not handed over</span>):day(l.partner_assigned_at)}{seesAll&&l.partner_assigned_at&&<span className="tableSub">{day(l.partner_assigned_at)}</span>}</td>
     <td className="campRowActions"><button className="iconBtn" title="Download this household's documents" disabled={busy==='bulk'} onClick={()=>zipNow([l])}><FileArchive size={16}/></button><button className="iconBtn" title="Open household" onClick={()=>openLead(l)}><ArrowRight size={16}/></button></td>
    </tr>}):<tr><td colSpan={8} className="emptyCell">{bucket==='ready'?'Nothing ready to register right now.':bucket==='docs'?'No household is waiting for documents.':bucket==='unassigned'?'Every household with complete documents has been handed over.':'No households here.'}</td></tr>}
  </tbody></table></div>
  {shown.length>0&&<p className={s.footNote}>{shown.length} household{shown.length===1?'':'s'} · oldest hand-over first{sel.size?` · ${sel.size} selected`:''}</p>}
  </section>
 </>
}
