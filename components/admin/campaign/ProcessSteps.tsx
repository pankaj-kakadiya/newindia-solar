'use client'

import {useMemo,useState} from 'react'
import * as XLSX from 'xlsx'
import {AlertTriangle,ArrowRight,Check,CheckCircle2,CheckSquare,ClipboardList,Download,MessageCircle,Phone,Printer,Search,Square,Undo2,X} from 'lucide-react'
import {daysAtCurrentStep} from '../../../lib/campaign-analytics'
import {bulkStepDone} from './bulk-actions'
import ws from './campaign-workspace.module.css'
import {INSTALL_STEPS,processProgress,stepChecks,stepDone,type InstallStep} from '../../../lib/installation-process'

const today=()=>new Date(Date.now()+5.5*3600_000).toISOString().slice(0,10)
const day=(v:any)=>v?new Date(`${String(v).slice(0,10)}T00:00:00+05:30`).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):''

/** Progress chip for tables: "Step 4 of 9" or "All 9 done". */
export function ProcessChip({lead}:{lead:any}){
 const p=processProgress(lead)
 if(lead.stage==='lost')return <span className="procChip lost">Lost</span>
 return <span className={`procChip ${p.current>9?'done':''}`} title={p.current>9?'All 9 steps done':INSTALL_STEPS[p.current-1].title}><i style={{width:`${p.done/9*100}%`}}/>{p.current>9?'All 9 done':`Step ${p.current} of 9`}</span>
}

/**
 * The household's 9 steps. Ticking a checklist item or writing a note saves at once for a saved lead;
 * "Mark step done" saves the step, moves the stage and fills the matching date.
 */
export function LeadProcessPanel({lead,canEdit,onChecks,onNote,onDone}:{lead:any;canEdit:boolean;onChecks:(step:string,checks:Record<string,boolean>)=>void;onNote:(step:string,note:string)=>void;onDone:(step:string,date:string|null)=>void}){
 const p=processProgress(lead)
 const [open,setOpen]=useState<string>(()=>INSTALL_STEPS[Math.min(p.current,9)-1].key)
 const [dates,setDates]=useState<Record<string,string>>({})
 return <div className="procSteps">
  <div className="procHead"><b>{p.current>9?'All 9 steps done':`Step ${p.current} of 9: ${INSTALL_STEPS[p.current-1].title}`}</b><span>{p.done}/9 done</span></div>
  <div className="procBar"><i style={{width:`${p.done/9*100}%`}}/></div>
  <ol>
   {INSTALL_STEPS.map(s=>{
    const done=stepDone(lead,s),rec=lead.process?.[s.key]||{},checks=rec.checks||{},isOpen=open===s.key,isCurrent=s.n===p.current
    const ticked=stepChecks(lead,s)
    return <li key={s.key} className={`${done?'done':''} ${isCurrent?'current':''} ${isOpen?'open':''}`}>
     <button type="button" className="procStepHead" aria-expanded={isOpen} onClick={()=>setOpen(isOpen?'':s.key)}>
      <span className="procNum">{done?<Check size={14}/>:s.n}</span>
      <span className="procTitle"><b>{s.title}</b><small lang="gu">{s.gu}</small></span>
      <span className="procMeta">{done?(rec.done_at?day(rec.done_at):'Done'):`${ticked}/${s.checklist.length}`}</span>
     </button>
     {isOpen&&<div className="procBody">
      <p className="procSummary">{s.summary} <span className="muted">Owner: {s.owner}</span></p>
      <div className="procChecklist">{s.checklist.map(([k,label])=><label key={k} className="campCheck"><input type="checkbox" disabled={!canEdit} checked={Boolean(checks[k])} onChange={e=>onChecks(s.key,{...checks,[k]:e.target.checked})}/>{label}</label>)}</div>
      <label className="rfqWideLabel"><span>Step note</span><input disabled={!canEdit} defaultValue={rec.note||''} placeholder="Reference no., who to call, what is pending…" onBlur={e=>{if((rec.note||'')!==e.target.value)onNote(s.key,e.target.value)}}/></label>
      {canEdit&&<div className="procActions">{done?<><span className="campHint ok"><CheckCircle2 size={15}/>Done{rec.done_at?` on ${day(rec.done_at)}`:' (from the lead stage)'}</span><button type="button" className="adminBtn ghost" onClick={()=>onDone(s.key,null)}><Undo2 size={15}/>Mark not done</button></>:<>
       <label className="procDate"><span>Done on</span><input type="date" value={dates[s.key]||today()} max={today()} onChange={e=>setDates(d=>({...d,[s.key]:e.target.value}))}/></label>
       <button type="button" className="adminBtn" onClick={()=>{onDone(s.key,dates[s.key]||today());const next=INSTALL_STEPS[s.n];if(next)setOpen(next.key)}}><Check size={15}/>Mark step {s.n} done</button>
       {ticked<s.checklist.length&&<small className="muted">{s.checklist.length-ticked} checklist item{s.checklist.length-ticked===1?'':'s'} not ticked</small>}
      </>}</div>}
     </div>}
    </li>})}
  </ol>
 </div>
}

/** Board of where every household is in the 9 steps, with filters, days waiting, bulk "mark step done" and the printable guide. */
type Can=(a:'create'|'edit'|'delete'|'export')=>boolean
export function ProcessTab({leads,openLead,campCode,staff=[],me=null,can=()=>false,reload,setErr,flash,whatsapp}:{leads:any[];openLead:(l:any)=>void;campCode:(id:string)=>string;staff?:any[];me?:string|null;can?:Can;reload?:()=>Promise<void>|void;setErr?:(m:string)=>void;flash?:(m:string)=>void;whatsapp?:(l:any)=>void}){
 const [step,setStep]=useState<number|'all'>('all'),[showGuide,setShowGuide]=useState(false)
 const [q,setQ]=useState(''),[district,setDistrict]=useState('all'),[owner,setOwner]=useState('all'),[stuck,setStuck]=useState(false),[sort,setSort]=useState<'step'|'waiting'|'name'>('step')
 const [sel,setSel]=useState<Set<string>>(new Set()),[busy,setBusy]=useState(false),[date,setDate]=useState(today())
 const now=Date.now()
 const active=useMemo(()=>leads.filter(l=>l.stage!=='lost').map(l=>({l,p:processProgress(l),wait:daysAtCurrentStep(l,now)})),[leads])
 const counts=INSTALL_STEPS.map(s=>active.filter(x=>x.p.current===s.n).length)
 const stuckCounts=INSTALL_STEPS.map(s=>active.filter(x=>x.p.current===s.n&&(x.wait??0)>14).length)
 const finished=active.filter(x=>x.p.current>9).length
 const districts=[...new Set(active.map(x=>x.l.district).filter(Boolean))].sort()
 const staffName=(id?:string|null)=>id?(staff.find((x:any)=>x.id===id)?.full_name||'Staff'):''
 const list=active.filter(x=>(step==='all'||x.p.current===step)&&(district==='all'||x.l.district===district)&&(owner==='all'||(owner==='me'?x.l.assigned_to===me:owner==='none'?!x.l.assigned_to:x.l.assigned_to===owner))&&(!stuck||(x.p.current<=9&&(x.wait??0)>14))
  &&(()=>{const t=q.trim().toLowerCase();return !t||`${x.l.full_name} ${x.l.village||''} ${x.l.mobile||''} ${x.l.portal_application_no||''} ${x.l.consumer_number||''}`.toLowerCase().includes(t)})())
  .sort((a,b)=>sort==='waiting'?(b.wait??-1)-(a.wait??-1):sort==='name'?String(a.l.full_name).localeCompare(String(b.l.full_name)):a.p.current-b.p.current||(b.wait??0)-(a.wait??0))
 const ids=list.filter(x=>x.p.current<=9).map(x=>x.l.id),allSel=ids.length>0&&ids.every(i=>sel.has(i))
 const toggle=(i:string)=>setSel(x=>{const n=new Set(x);if(n.has(i))n.delete(i);else n.add(i);return n})
 const selRows=active.filter(x=>sel.has(x.l.id)&&x.p.current<=9)
 async function markCurrentDone(){
  if(!selRows.length)return
  const groups=new Map<number,any[]>();for(const x of selRows){const g=groups.get(x.p.current)||[];g.push(x.l);groups.set(x.p.current,g)}
  const desc=[...groups.entries()].map(([n,g])=>`step ${n} (${INSTALL_STEPS[n-1].title}): ${g.length}`).join('\n')
  if(!confirm(`Mark the current step done on ${date} for ${selRows.length} household${selRows.length===1?'':'s'}?\n\n${desc}`))return
  setBusy(true);let ok=0;const failed:string[]=[]
  for(const [n,g] of groups){const r=await bulkStepDone(g,INSTALL_STEPS[n-1].key,date,me);ok+=r.ok;failed.push(...r.failed)}
  setBusy(false);setSel(new Set());await reload?.()
  if(failed.length)setErr?.(`${ok} moved on, ${failed.length} not allowed: ${failed.slice(0,3).join('; ')}`);else flash?.(`${ok} household${ok===1?'':'s'} moved to the next step.`)
 }
 function exportRows(rows:typeof list){
  const sheet=XLSX.utils.json_to_sheet(rows.map(({l,p,wait})=>{const s=INSTALL_STEPS[p.current-1];return {Name:l.full_name,Mobile:l.mobile||'',Village:l.village||'',District:l.district||'',Camp:campCode(l.camp_id),'Current step':s?`${s.n}. ${s.title}`:'All 9 done','Step owner':s?.owner||'','Days at this step':wait??'','Checklist':s?`${stepChecks(l,s)}/${s.checklist.length}`:'',...Object.fromEntries(INSTALL_STEPS.map(x=>[`Step ${x.n} done`,String(l.process?.[x.key]?.done_at||'').slice(0,10)])),'Application no.':l.portal_application_no||'',Owner:staffName(l.assigned_to)}}))
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Installation process');XLSX.writeFile(book,`surya-ghar-installation-${today()}.xlsx`)
 }
 const nFilters=[district!=='all',owner!=='all',stuck,!!q.trim()].filter(Boolean).length
 return <>
  <section className="campToolbar procToolbar">
   <div className="rfqSearch"><Search size={17}/><input aria-label="Search households" placeholder="Search name, village, mobile, application no…" value={q} onChange={e=>setQ(e.target.value)}/></div>
   <select aria-label="District" value={district} onChange={e=>setDistrict(e.target.value)}><option value="all">All districts</option>{districts.map(d=><option key={d} value={d}>{d}</option>)}</select>
   <select aria-label="Owner" value={owner} onChange={e=>setOwner(e.target.value)}><option value="all">Any owner</option><option value="me">Mine</option><option value="none">Unassigned</option>{staff.filter((x:any)=>x.admin_role!=='registration_partner').map((x:any)=><option key={x.id} value={x.id}>{x.full_name||'Staff'}</option>)}</select>
   <select aria-label="Sort" value={sort} onChange={e=>setSort(e.target.value as any)}><option value="step">By step, longest waiting first</option><option value="waiting">Longest waiting first</option><option value="name">Name A–Z</option></select>
   <label className="campCheck"><input type="checkbox" checked={stuck} onChange={e=>setStuck(e.target.checked)}/>Only stuck (&gt;14 days at a step)</label>
   <div className="campToolbarActions">
    {nFilters>0&&<button className="adminBtn ghost" onClick={()=>{setQ('');setDistrict('all');setOwner('all');setStuck(false)}}><X size={15}/>Clear</button>}
    {can('export')&&<button className="adminBtn ghost" onClick={()=>exportRows(list)} disabled={!list.length}><Download size={16}/>Excel ({list.length})</button>}
    <button className="adminBtn ghost" onClick={()=>setShowGuide(g=>!g)}><ClipboardList size={16}/>{showGuide?'Hide step guide':'Step guide'}</button>{showGuide&&<button className="adminBtn ghost" onClick={()=>window.print()}><Printer size={16}/>Print guide</button>}
   </div>
  </section>

  {showGuide&&<section className="adminPanel campPanel procGuide"><h2><ClipboardList size={18}/>Installation process: 9 steps</h2><p className="muted">PM Surya Ghar + Gujarat state top-up (GR dated 22-10-2026), from the first visit to the subsidy credit.</p>
   <div className="procGuideGrid">{INSTALL_STEPS.map((s:InstallStep)=><article key={s.key}><header><span className="procNum">{s.n}</span><div><b>{s.title}</b><small lang="gu">{s.gu}</small></div></header><p>{s.summary}</p><small className="muted">Owner: {s.owner}</small><ul>{s.checklist.map(([k,label])=><li key={k}>{label}</li>)}</ul></article>)}</div>
  </section>}

  <section className="procBoard" aria-label="Households by step">
   <button className={step==='all'?'active':''} onClick={()=>setStep('all')}><span>All</span><b>{active.length}</b><small>active households</small></button>
   {INSTALL_STEPS.map((s,i)=><button key={s.key} className={step===s.n?'active':''} onClick={()=>setStep(x=>x===s.n?'all':s.n)}><span>Step {s.n}</span><b>{counts[i]}</b><small>{s.title}</small>{stuckCounts[i]>0&&<em className="procStuck"><AlertTriangle size={11}/>{stuckCounts[i]} stuck</em>}</button>)}
   <div className="procFinished"><span>All 9 done</span><b>{finished}</b><small>subsidy and handover complete</small></div>
  </section>

  {sel.size>0&&<div className={ws.bulkBar} role="region" aria-label="Bulk actions">
   <b>{sel.size} selected</b><button className="adminBtn ghost" onClick={()=>setSel(new Set())}><X size={14}/>Clear</button>
   {can('edit')&&<><label className={ws.bulkDate}>Done on<input type="date" value={date} max={today()} onChange={e=>setDate(e.target.value||today())}/></label><button className="adminBtn ghost" disabled={busy} onClick={markCurrentDone}><Check size={14}/>{busy?'Saving…':'Mark current step done'}</button></>}
   {can('export')&&<button className="adminBtn ghost" onClick={()=>exportRows(list.filter(x=>sel.has(x.l.id)))}><Download size={14}/>Export</button>}
  </div>}

  <section className="adminPanel rfqTablePanel"><div className="adminTableWrap"><table className="adminTable"><thead><tr>
   <th className={ws.checkCol}><button className={ws.check} onClick={()=>setSel(x=>{const n=new Set(x);ids.forEach(i=>allSel?n.delete(i):n.add(i));return n})} disabled={!ids.length} aria-label={allSel?'Unselect all shown':'Select all shown'}>{allSel?<CheckSquare size={17}/>:<Square size={17}/>}</button></th>
   <th>Household</th><th>Village</th><th>Now at</th><th className="num">Days at step</th><th>Progress</th><th>Checklist</th><th>Owner</th><th>Quick actions</th>
  </tr></thead><tbody>
   {list.length?list.slice(0,500).map(({l,p,wait})=>{const s=INSTALL_STEPS[p.current-1],on=sel.has(l.id);return <tr key={l.id} className={on?ws.selectedRow:undefined}>
    <td className={ws.checkCol}>{s&&<button className={ws.check} onClick={()=>toggle(l.id)} aria-pressed={on} aria-label={`${on?'Unselect':'Select'} ${l.full_name}`}>{on?<CheckSquare size={17}/>:<Square size={17}/>}</button>}</td>
    <td><button className="rfqOpportunity" onClick={()=>openLead(l)}><b>{l.full_name}</b><span>{l.mobile||'No mobile'}{l.portal_application_no?` · ${l.portal_application_no}`:''}</span></button></td>
    <td>{l.village||'—'}<span className="tableSub">{campCode(l.camp_id)} · {l.district}</span></td>
    <td>{s?<><b>{s.n}. {s.title}</b><span className="tableSub">{s.owner}</span></>:<b>All 9 done</b>}</td>
    <td className="num">{wait==null?'—':wait>14?<b className={ws.warnText}>{wait}</b>:wait}</td>
    <td><ProcessChip lead={l}/></td>
    <td>{s?`${stepChecks(l,s)}/${s.checklist.length}`:'—'}</td>
    <td>{staffName(l.assigned_to)||<span className="muted">—</span>}</td>
    <td className="campRowActions">{l.mobile&&<a className="iconBtn" href={`tel:+91${l.mobile}`} aria-label={`Call ${l.full_name}`} title="Call"><Phone size={16}/></a>}{l.mobile&&whatsapp&&<button className="iconBtn" onClick={()=>whatsapp(l)} aria-label={`WhatsApp ${l.full_name}`} title="WhatsApp"><MessageCircle size={16}/></button>}<button className="iconBtn" onClick={()=>openLead(l)} aria-label={`Open ${l.full_name}`} title="Open and tick checklist"><ArrowRight size={16}/></button></td>
   </tr>}):<tr><td colSpan={9} className="emptyCell">{active.length?'No households match.':'No households yet.'}</td></tr>}
  </tbody></table></div><p className={ws.footNote}>{list.length>500?`Showing 500 of ${list.length}. Narrow with the filters.`:`${list.length} of ${active.length} active households`}. “Days at step” counts from when the previous step was marked done.</p></section>
 </>
}
