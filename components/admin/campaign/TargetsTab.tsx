'use client'

import {useEffect,useMemo,useState} from 'react'
import {AlertTriangle,CheckCircle2,CheckSquare,Clock,Plus,Save,Square,Target,Trash2,TrendingUp,X} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {CAMPAIGN_DISTRICTS,CAMPAIGN_METRICS,metricActual} from '../../../lib/surya-ghar-campaign'
import {TARGET_STATUS,targetPace,type TargetStatus} from '../../../lib/campaign-targets'
import s from './campaign-workspace.module.css'

type Can=(a:'create'|'edit'|'delete'|'export')=>boolean
const day=(v:any)=>v?new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'—'
const metricLabel=(k:string)=>CAMPAIGN_METRICS.find(m=>m.key===k)?.label||k
let tmp=0

/** Campaign targets: progress against the due date, daily pace needed, status, inline edit and bulk changes. */
export default function TargetsTab({targets,leads,camps,can,reload,setErr,flash}:{targets:any[];leads:any[];camps:any[];can:Can;reload:()=>Promise<void>|void;setErr:(m:string)=>void;flash:(m:string)=>void}){
 const [rows,setRows]=useState<any[]>([]),[dirty,setDirty]=useState<Set<string>>(new Set()),[sel,setSel]=useState<Set<string>>(new Set()),[busy,setBusy]=useState(false),[status,setStatus]=useState<'all'|TargetStatus>('all')
 useEffect(()=>{setRows(targets.map(t=>({...t,_k:t.id})));setDirty(new Set())},[targets])
 const districts=useMemo(()=>{const set=new Set<string>(CAMPAIGN_DISTRICTS.filter(d=>d!=='Other'));for(const r of [...leads,...camps])if(r.district&&r.district!=='Other')set.add(r.district);return [...set,'Other']},[leads,camps])
 const withPace=useMemo(()=>rows.map(t=>{const actual=metricActual(t.metric_key,leads,camps,t.district||null);return {t,actual,pace:targetPace(t,actual)}}),[rows,leads,camps])
 const shown=withPace.filter(x=>status==='all'||x.pace.status===status)
 const count=(st:TargetStatus)=>withPace.filter(x=>x.pace.status===st).length
 const ro=!can('edit')
 const edit=(k:string,field:string,v:any)=>{setRows(x=>x.map(t=>t._k===k?{...t,[field]:v}:t));setDirty(d=>new Set(d).add(k))}
 const ids=shown.map(x=>x.t._k),allSel=ids.length>0&&ids.every(i=>sel.has(i))
 const toggle=(i:string)=>setSel(x=>{const n=new Set(x);if(n.has(i))n.delete(i);else n.add(i);return n})

 const payload=(t:any)=>({metric_key:t.metric_key,label:String(t.label||'').trim()||metricLabel(t.metric_key),target_value:Number(t.target_value),due_date:t.due_date||null,district:t.district||null,sort_order:Number(t.sort_order||100)})
 async function saveRows(list:any[]){
  if(list.some(t=>!(Number(t.target_value)>0))){setErr('Every target must be more than zero.');return}
  setBusy(true);let failed=0
  for(const t of list){const {error}=t.id?await supabase.from('campaign_targets').update(payload(t)).eq('id',t.id):await supabase.from('campaign_targets').insert(payload(t));if(error){failed++;setErr(error.message)}}
  setBusy(false);if(!failed)flash(`${list.length} target${list.length===1?'':'s'} saved.`);await reload()
 }
 async function bulkPatch(patch:Record<string,any>,label:string){
  const list=rows.filter(t=>sel.has(t._k))
  const saved=list.filter(t=>t.id),fresh=list.filter(t=>!t.id)
  if(fresh.length){setRows(x=>x.map(t=>sel.has(t._k)&&!t.id?{...t,...patch}:t))}
  if(!saved.length){flash(`${fresh.length} unsaved target${fresh.length===1?'':'s'} changed: ${label}. Click Save all.`);return}
  setBusy(true);const {error}=await supabase.from('campaign_targets').update(patch).in('id',saved.map(t=>t.id));setBusy(false)
  if(error){setErr(error.message);return}flash(`${saved.length} target${saved.length===1?'':'s'}: ${label}.`);await reload()
 }
 async function bulkDelete(){
  const list=rows.filter(t=>sel.has(t._k));if(!list.length||!confirm(`Delete ${list.length} target${list.length===1?'':'s'}?`))return
  const saved=list.filter(t=>t.id).map(t=>t.id)
  setRows(x=>x.filter(t=>!(sel.has(t._k)&&!t.id)))
  if(saved.length){setBusy(true);const {error}=await supabase.from('campaign_targets').delete().in('id',saved);setBusy(false);if(error){setErr(error.message);return}}
  setSel(new Set());flash(`${list.length} target${list.length===1?'':'s'} deleted.`);await reload()
 }
 async function deleteOne(t:any){if(!t.id){setRows(x=>x.filter(y=>y._k!==t._k));return}if(!confirm(`Delete target "${t.label}"?`))return;const {error}=await supabase.from('campaign_targets').delete().eq('id',t.id);if(error){setErr(error.message);return}flash('Target deleted.');await reload()}
 function add(metric='registrations',district=''){const k=`new-${++tmp}`;setRows(x=>[...x,{_k:k,metric_key:metric,label:'',target_value:50,due_date:'2027-03-31',district,sort_order:100+x.length}]);setDirty(d=>new Set(d).add(k))}
 function perDistrict(){
  const list=rows.filter(t=>sel.has(t._k)&&!t.district);if(!list.length){setErr('Select targets for the whole campaign (District: All) to split them by district.');return}
  const ds=districts.filter(d=>d!=='Other')
  for(const t of list)for(const d of ds){const k=`new-${++tmp}`;setRows(x=>[...x,{_k:k,metric_key:t.metric_key,label:`${t.label||metricLabel(t.metric_key)} – ${d}`,target_value:Math.max(1,Math.round(Number(t.target_value)/ds.length)),due_date:t.due_date,district:d,sort_order:Number(t.sort_order||100)+1}]);setDirty(dd=>new Set(dd).add(k))}
  setSel(new Set());flash(`Added ${list.length*ds.length} district targets (target split evenly). Adjust and click Save all.`)
 }
 const pending=rows.filter(t=>dirty.has(t._k))
 const chip=(st:TargetStatus)=><span className={`campBadge tgt-${st}`}>{st==='done'?<CheckCircle2 size={12}/>:st==='behind'||st==='overdue'?<AlertTriangle size={12}/>:st==='on_track'?<TrendingUp size={12}/>:<Clock size={12}/>} {TARGET_STATUS[st]}</span>

 return <>
  <div className={s.kpis}>
   {(['on_track','behind','overdue','done'] as TargetStatus[]).map(st=><button key={st} onClick={()=>setStatus(x=>x===st?'all':st)} aria-pressed={status===st}>{st==='done'?<CheckCircle2 size={18}/>:st==='on_track'?<TrendingUp size={18}/>:<AlertTriangle size={18}/>}<b>{count(st)}</b><span>{TARGET_STATUS[st]}</span></button>)}
  </div>
  <section className="campToolbar">
   <p className="muted campToolbarNote">Actuals count automatically from households and camps. “On track” compares progress with the time used since the target was set. District “All” = whole campaign; “Other” = every district outside Gir Somnath / Amreli / Bhavnagar.</p>
   <div className="campToolbarActions">
    {status!=='all'&&<button className="adminBtn ghost" onClick={()=>setStatus('all')}><X size={15}/>Show all</button>}
    {!ro&&pending.length>0&&<button className="adminBtn" disabled={busy} onClick={()=>saveRows(pending)}><Save size={16}/>Save all ({pending.length})</button>}
    {can('edit')&&<button className="adminBtn ghost" onClick={()=>add()}><Plus size={16}/>Add target</button>}
   </div>
  </section>

  {sel.size>0&&<div className={s.bulkBar} role="region" aria-label="Bulk actions">
   <b>{sel.size} selected</b><button className="adminBtn ghost" onClick={()=>setSel(new Set())}><X size={14}/>Clear</button>
   {can('edit')&&<label className={s.bulkDate}>Due date<input type="date" disabled={busy} onChange={e=>e.target.value&&bulkPatch({due_date:e.target.value},`due ${day(e.target.value)}`)}/></label>}
   {can('edit')&&<select value="" disabled={busy} onChange={e=>{const v=e.target.value;if(!v)return;bulkPatch({district:v==='__all'?null:v},v==='__all'?'district → all':`district → ${v}`)}} aria-label="Set district"><option value="">Set district…</option><option value="__all">All (whole campaign)</option>{districts.map(d=><option key={d} value={d}>{d}</option>)}</select>}
   {can('edit')&&<button className="adminBtn ghost" disabled={busy} onClick={perDistrict}>Split by district</button>}
   {can('delete')&&<button className={`adminBtn ${s.danger}`} disabled={busy} onClick={bulkDelete}><Trash2 size={14}/>Delete</button>}
  </div>}

  <section className="adminPanel rfqTablePanel"><div className="adminTableWrap"><table className="adminTable campTargetTable"><thead><tr>
   <th className={s.checkCol}><button className={s.check} onClick={()=>setSel(x=>{const n=new Set(x);ids.forEach(i=>allSel?n.delete(i):n.add(i));return n})} disabled={!ids.length} aria-label={allSel?'Unselect all shown':'Select all shown'}>{allSel?<CheckSquare size={17}/>:<Square size={17}/>}</button></th>
   <th>Target</th><th>District</th><th className="num">Goal</th><th>Due date</th><th>Progress</th><th>Pace</th><th>Status</th><th></th>
  </tr></thead><tbody>
   {shown.length?shown.map(({t,actual,pace})=>{const on=sel.has(t._k),changed=dirty.has(t._k);return <tr key={t._k} className={on?s.selectedRow:undefined}>
    <td className={s.checkCol}><button className={s.check} onClick={()=>toggle(t._k)} aria-pressed={on} aria-label={`${on?'Unselect':'Select'} ${t.label||metricLabel(t.metric_key)}`}>{on?<CheckSquare size={17}/>:<Square size={17}/>}</button></td>
    <td><select aria-label="Metric" disabled={ro} value={t.metric_key} onChange={e=>edit(t._k,'metric_key',e.target.value)}>{CAMPAIGN_METRICS.map(m=><option key={m.key} value={m.key}>{m.label}</option>)}</select><input aria-label="Label" disabled={ro} value={t.label||''} placeholder={metricLabel(t.metric_key)} onChange={e=>edit(t._k,'label',e.target.value)} className="tgtLabel"/></td>
    <td><select aria-label="District" disabled={ro} value={t.district||''} onChange={e=>edit(t._k,'district',e.target.value)}><option value="">All</option>{districts.map(d=><option key={d} value={d}>{d}</option>)}{t.district&&!districts.includes(t.district)&&<option value={t.district}>{t.district}</option>}</select></td>
    <td className="num"><input aria-label="Goal" disabled={ro} type="number" min={1} value={t.target_value} onChange={e=>edit(t._k,'target_value',e.target.value)}/></td>
    <td><input aria-label="Due date" disabled={ro} type="date" value={t.due_date?String(t.due_date).slice(0,10):''} onChange={e=>edit(t._k,'due_date',e.target.value)}/>{pace.daysLeft!=null&&<span className="tableSub">{pace.daysLeft>0?`${pace.daysLeft} days left`:'Due date passed'}</span>}</td>
    <td><div className="campBar" role="progressbar" aria-valuenow={pace.pct} aria-valuemin={0} aria-valuemax={100} aria-label={t.label||metricLabel(t.metric_key)}><i style={{width:`${pace.pct}%`}}/>{pace.expectedPct!=null&&pace.status!=='done'&&<em style={{left:`${pace.expectedPct}%`}} title={`Expected by today: ${pace.expectedPct}%`}/>}</div><span className="tableSub"><b>{actual.toLocaleString('en-IN')}</b> of {Number(t.target_value||0).toLocaleString('en-IN')} · {pace.pct}%</span></td>
    <td>{pace.status==='done'?'—':pace.daysLeft!=null&&pace.daysLeft>0?<><b>{pace.perDay.toLocaleString('en-IN')}</b>/day<span className="tableSub">{pace.left.toLocaleString('en-IN')} to go</span></>:pace.status==='overdue'?<span className="tableSub">{pace.left.toLocaleString('en-IN')} short</span>:<span className="tableSub">Set a due date</span>}</td>
    <td>{chip(pace.status)}</td>
    <td className="campRowActions">{!ro&&changed&&<button className="iconBtn" disabled={busy} onClick={()=>saveRows([t])} aria-label="Save target" title="Save"><Save size={16}/></button>}{can('delete')&&<button className="iconBtn" onClick={()=>deleteOne(t)} aria-label="Delete target" title="Delete"><Trash2 size={16}/></button>}</td>
   </tr>}):<tr><td colSpan={9} className="emptyCell">{rows.length?'No targets with this status.':<>No targets yet. {can('edit')&&<button className="linkBtn" onClick={()=>{add('registrations');add('installed');add('commissioned')}}>Add registrations, installations and commissioning targets</button>}</>}</td></tr>}
  </tbody></table></div><p className={s.footNote}><Target size={12}/> The thin mark on each bar shows where progress should be today for the due date.</p></section>
 </>
}
