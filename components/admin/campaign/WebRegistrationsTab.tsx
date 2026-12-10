'use client'

import {useEffect,useMemo,useRef,useState} from 'react'
import * as XLSX from 'xlsx'
import {CheckSquare,Copy,Download,Eye,Filter,Globe2,Home,MessageCircle,Phone,RefreshCw,Search,Square,Trash2,UserPlus,Users,X,Zap} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {ROLES} from '../../../lib/saurashtra-abhiyan'
import {CAMPAIGN_DISTRICTS,whatsappLink} from '../../../lib/surya-ghar-campaign'
import {activeFilterCount,chunk,countBy,DEFAULT_REG_FILTERS,filterRegistrations,systemSize,type RegFilters,type WebRegistration} from '../../../lib/web-registration-filters'
import s from './web-registrations.module.css'

const STATUSES=[['new','New'],['contacted','Contacted'],['camp_planned','Camp planned'],['converted','Converted to lead'],['not_interested','Not interested'],['duplicate','Duplicate'],['spam','Spam']] as const
const statusLabel=(v:string)=>STATUSES.find(x=>x[0]===v)?.[1]||v
const pill:Record<string,string>={new:'status-new',contacted:'status-contacted',camp_planned:'status-processing',converted:'status-won',not_interested:'status-lost',duplicate:'status-cancelled',spam:'status-cancelled'}
const when=(v:string|null|undefined)=>v?new Date(v).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—'
const short=(v:string)=>new Date(v).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})
const roleLabel=(k:string)=>ROLES.find(r=>r.key===k)?.gu||k
const leadDistrict=(d:string)=>(CAMPAIGN_DISTRICTS as readonly string[]).includes(d)?d:'Other'
const waText=(r:WebRegistration)=>r.reg_type==='village'
 ?`નમસ્તે ${r.full_name}, ન્યૂ ઇન્ડિયા સોલાર તરફથી. ${r.village} ગામમાં મફત સોલાર કેમ્પ માટે તમારું રજીસ્ટ્રેશન મળ્યું છે. કેમ્પની તારીખ અને જગ્યા નક્કી કરવા વાત કરીએ – અનુકૂળ સમય જણાવશો?`
 :`નમસ્તે ${r.full_name}, ન્યૂ ઇન્ડિયા સોલાર તરફથી. તમારા ઘર માટે સોલાર રજીસ્ટ્રેશન મળ્યું છે. સિસ્ટમ, સબસિડી અને દસ્તાવેજ અંગે વાત કરીએ – અનુકૂળ સમય જણાવશો?`
const SIZE_LABEL={standard:'Up to 2.18 kW',big:'3 kW+',unknown:'Size unknown'} as const

type Can=(a:'create'|'edit'|'delete'|'export')=>boolean

/** Registrations from newindiasolar.com/saurashtra-solar-abhiyan and the subsidy calculator (Meta / Google ads, WhatsApp shares). */
type Staff={id:string;full_name:string|null;company_name?:string|null;admin_role?:string|null}
export default function WebRegistrationsTab({can,flash,setErr,reloadLeads,me=null,staff=[],seesAll=true}:{can:Can;flash:(m:string)=>void;setErr:(m:string)=>void;reloadLeads:()=>void;me?:string|null;staff?:Staff[];seesAll?:boolean}){
 const team=staff.filter(x=>x.admin_role!=='registration_partner')
 const who=(id?:string|null)=>id?(staff.find(x=>x.id===id)?.full_name||staff.find(x=>x.id===id)?.company_name||'Staff'):''
 const [rows,setRows]=useState<WebRegistration[]>([]),[loading,setLoading]=useState(true),[ready,setReady]=useState(true),[busy,setBusy]=useState('')
 const [f,setF]=useState<RegFilters>(DEFAULT_REG_FILTERS),[showFilters,setShowFilters]=useState(false)
 const [selected,setSelected]=useState<Set<string>>(new Set()),[viewId,setViewId]=useState<string|null>(null)
 const set=<K extends keyof RegFilters>(k:K,v:RegFilters[K])=>setF(p=>({...p,[k]:v,...(k==='district'?{taluka:'all'}:{})}))

 async function load(){
  setLoading(true)
  const out:WebRegistration[]=[]
  for(let from=0;from<20000;from+=1000){
   const {data,error}=await supabase.from('campaign_web_registrations').select('*').order('created_at',{ascending:false}).range(from,from+999)
   if(error){const missing=/does not exist|schema cache/i.test(error.message);setReady(!missing);if(!missing)setErr(error.message);break}
   out.push(...((data||[]) as WebRegistration[]));if(!data||data.length<1000)break
  }
  setRows(out);setLoading(false)
  setSelected(prev=>new Set([...prev].filter(id=>out.some(r=>r.id===id))))
 }
 useEffect(()=>{load()},[])

 const shown=useMemo(()=>filterRegistrations(rows,f,new Date(),me),[rows,f,me])
 const options=useMemo(()=>({
  districts:countBy(rows,r=>r.district),
  talukas:countBy(rows.filter(r=>f.district==='all'||r.district===f.district),r=>r.taluka),
  sources:countBy(rows,r=>r.source||'website'),
  campaigns:countBy(rows,r=>r.utm?.utm_campaign),
 }),[rows,f.district])
 const counts=useMemo(()=>({total:rows.length,today:rows.filter(r=>Date.now()-Date.parse(r.created_at)<864e5).length,newOnes:rows.filter(r=>r.status==='new').length,villages:rows.filter(r=>r.reg_type==='village').length,homes:rows.filter(r=>r.reg_type==='home').length,big:rows.filter(r=>systemSize(r)==='big').length}),[rows])
 const filterCount=activeFilterCount(f)
 const shownIds=useMemo(()=>shown.map(r=>r.id),[shown])
 const allShownSelected=shownIds.length>0&&shownIds.every(id=>selected.has(id))
 const selectedRows=useMemo(()=>rows.filter(r=>selected.has(r.id)),[rows,selected])
 const viewing=viewId?rows.find(r=>r.id===viewId)||null:null

 function toggle(id:string){setSelected(prev=>{const n=new Set(prev);if(n.has(id))n.delete(id);else n.add(id);return n})}
 function toggleAll(){setSelected(prev=>{const n=new Set(prev);if(allShownSelected)shownIds.forEach(id=>n.delete(id));else shownIds.forEach(id=>n.add(id));return n})}
 const patchRows=(ids:string[],patch:Partial<WebRegistration>)=>setRows(prev=>prev.map(x=>ids.includes(x.id)?{...x,...patch}:x))

 async function setStatus(r:WebRegistration,status:string){
  setBusy(r.id)
  const patch:Partial<WebRegistration>={status};if(status==='contacted'&&!r.contacted_at)patch.contacted_at=new Date().toISOString()
  const {error}=await supabase.from('campaign_web_registrations').update(patch).eq('id',r.id)
  setBusy('')
  if(error){setErr(error.message);return}
  patchRows([r.id],patch)
 }

 async function bulkStatus(status:string){
  const ids=[...selected];if(!ids.length||!status)return
  setBusy('bulk')
  const now=new Date().toISOString()
  let done=0
  for(const part of chunk(ids,200)){
   const {data,error}=await supabase.from('campaign_web_registrations').update({status}).in('id',part).select('id')
   if(error){setBusy('');setErr(error.message);return}
   done+=data?.length||0
  }
  if(status==='contacted'){
   const fresh=selectedRows.filter(r=>!r.contacted_at).map(r=>r.id)
   for(const part of chunk(fresh,200))await supabase.from('campaign_web_registrations').update({contacted_at:now}).in('id',part)
   setRows(prev=>prev.map(x=>ids.includes(x.id)?{...x,status,contacted_at:x.contacted_at||now}:x))
  }else patchRows(ids,{status})
  setBusy('');flash(`${done} registration${done===1?'':'s'} marked “${statusLabel(status)}”.`)
 }

 async function assign(ids:string[],to:string|null){
  if(!ids.length)return
  setBusy(ids.length===1?ids[0]:'bulk')
  let done=0
  for(const part of chunk(ids,200)){
   const {data,error}=await supabase.from('campaign_web_registrations').update({assigned_to:to}).in('id',part).select('id')
   if(error){setBusy('');setErr(error.message);return}
   done+=data?.length||0
  }
  setBusy('');patchRows(ids,{assigned_to:to})
  flash(`${done} registration${done===1?'':'s'} ${to?`assigned to ${to===me?'you':who(to)}`:'put back in the queue'}.`)
 }

 async function remove(ids:string[]){
  if(!ids.length)return
  const label=ids.length===1?`this registration (${rows.find(r=>r.id===ids[0])?.full_name||''})`:`${ids.length} registrations`
  if(!confirm(`Permanently delete ${label}?\n\nThis cannot be undone. Household leads already created from them are kept.`))return
  setBusy(ids.length===1?ids[0]:'bulk')
  let deleted:string[]=[]
  for(const part of chunk(ids,200)){
   const {data,error}=await supabase.from('campaign_web_registrations').delete().in('id',part).select('id')
   if(error){setBusy('');setErr(error.message);break}
   deleted=deleted.concat((data||[]).map((d:{id:string})=>d.id))
  }
  setBusy('')
  if(!deleted.length){setErr('Nothing was deleted. Your role may not have delete permission for campaigns.');return}
  setRows(prev=>prev.filter(r=>!deleted.includes(r.id)))
  setSelected(prev=>{const n=new Set(prev);deleted.forEach(id=>n.delete(id));return n})
  if(viewId&&deleted.includes(viewId))setViewId(null)
  flash(deleted.length<ids.length?`${deleted.length} of ${ids.length} deleted (the rest were not allowed).`:`${deleted.length} registration${deleted.length===1?'':'s'} deleted.`)
 }

 async function createLead(r:WebRegistration){
  const notes=[`Website registration (${r.reg_type==='village'?'village camp request':'individual'}) ${short(r.created_at)}`,r.bill_band&&`Bill: ${r.bill_band}`,r.monthly_bill&&`Calculator bill: ₹${r.monthly_bill}`,r.district!==leadDistrict(r.district)&&`District: ${r.district}`,r.utm?.utm_campaign&&`Ad: ${r.utm.utm_campaign}`,r.notes&&`Notes: ${r.notes}`].filter(Boolean).join(' · ')
  const {data,error}=await supabase.from('campaign_leads').insert({full_name:r.full_name,mobile:r.mobile,village:r.village,taluka:r.taluka,district:leadDistrict(r.district),category:r.category||'general',system_kw:r.system_kw||2.18,stage:'lead',lead_source:'website',notes}).select('id').single()
  if(error)return error.message
  const {error:e2}=await supabase.from('campaign_web_registrations').update({status:'converted',lead_id:data.id}).eq('id',r.id)
  if(e2)return e2.message
  patchRows([r.id],{status:'converted',lead_id:data.id})
  return null
 }
 async function toLead(r:WebRegistration){
  if(!confirm(`Create a household lead for ${r.full_name} (${r.village})?`))return
  setBusy(r.id);const err=await createLead(r);setBusy('')
  if(err){setErr(err);return}
  flash('Household lead created. Find it in the Leads tab.');reloadLeads()
 }
 async function bulkLeads(){
  const todo=selectedRows.filter(r=>!r.lead_id)
  if(!todo.length){flash('All selected registrations already have a household lead.');return}
  if(!confirm(`Create ${todo.length} household lead${todo.length===1?'':'s'}? ${selectedRows.length-todo.length?`(${selectedRows.length-todo.length} already converted will be skipped.)`:''}`))return
  setBusy('bulk')
  let ok=0;const errors:string[]=[]
  for(const r of todo){const err=await createLead(r);if(err)errors.push(`${r.full_name}: ${err}`);else ok++}
  setBusy('')
  if(errors.length)setErr(`${ok} created, ${errors.length} failed. ${errors[0]}`);else flash(`${ok} household lead${ok===1?'':'s'} created. Find them in the Leads tab.`)
  reloadLeads()
 }

 async function saveNotes(r:WebRegistration,notes:string){
  setBusy(r.id)
  const {error}=await supabase.from('campaign_web_registrations').update({notes:notes.trim()||null}).eq('id',r.id)
  setBusy('')
  if(error){setErr(error.message);return}
  patchRows([r.id],{notes:notes.trim()||null});flash('Notes saved.')
 }

 function exportXlsx(list:WebRegistration[]){
  const sheet=XLSX.utils.json_to_sheet(list.map(r=>({Date:short(r.created_at),Type:r.reg_type==='village'?'Village camp':'Individual',Name:r.full_name,Mobile:r.mobile,Village:r.village,'Village (Gujarati)':r.village_gu||'','Village LGD code':r.village_code||'','Typed village':r.village_custom?'Yes':'',Taluka:r.taluka||'',District:r.district,Role:r.role?roleLabel(r.role):'',Homes:r.homes_estimate||'',Bill:r.bill_band||(r.monthly_bill?`₹${r.monthly_bill}`:''),'System kW':r.system_kw||'','Size group':SIZE_LABEL[systemSize(r)],Category:(r.category||'general').toUpperCase(),Source:r.source||'',Campaign:r.utm?.utm_campaign||'',Status:statusLabel(r.status),'Lead created':r.lead_id?'Yes':'',Notes:r.notes||''})))
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Website registrations');XLSX.writeFile(book,`website-registrations-${new Date().toISOString().slice(0,10)}.xlsx`)
 }

 async function copy(text:string){try{await navigator.clipboard.writeText(text);flash('Copied.')}catch{setErr('Could not copy. Select the number and copy it manually.')}}
 const quick=(key:Partial<RegFilters>)=>setF({...DEFAULT_REG_FILTERS,q:f.q,...key})

 if(!ready)return <section className="adminPanel campPanel"><p className="muted">Website registrations need the <b>campaign_web_registrations</b> database update. Run <code>supabase/migrations/20261210090000_campaign_web_registrations.sql</code> in the Supabase SQL Editor, then refresh.</p></section>

 return <>
  <div className="rfqStats">
   <button className={s.statBtn} onClick={()=>quick({status:'all'})}><span>Website registrations</span><b>{counts.total}</b><small>{counts.today} in the last 24 h</small></button>
   <button className={s.statBtn} onClick={()=>quick({status:'new'})}><span>New (not yet called)</span><b className={counts.newOnes?'followDue':''}>{counts.newOnes}</b><small>Call within the same day</small></button>
   <button className={s.statBtn} onClick={()=>quick({status:'all',type:'village'})}><span>Village camp requests</span><b>{counts.villages}</b><small>{counts.homes} individual homes</small></button>
   <button className={s.statBtn} onClick={()=>quick({status:'all',size:'big'})}><span>3 kW+ leads</span><b>{counts.big}</b><small>Calculator &gt; 2.18 kW or bill ₹1,500+</small></button>
  </div>

  <div className="campToolbar">
   <label className="adminSearch"><Search size={16}/><input value={f.q} onChange={e=>set('q',e.target.value)} placeholder="Search name, mobile, village, notes, campaign…"/></label>
   <select value={f.status} onChange={e=>set('status',e.target.value)} aria-label="Status"><option value="open">Open (new / contacted / camp planned)</option><option value="all">All statuses</option>{STATUSES.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
   <select value={f.type} onChange={e=>set('type',e.target.value as RegFilters['type'])} aria-label="Type"><option value="all">All types</option><option value="village">Village camp</option><option value="home">Individual</option></select>
   <select value={f.date} onChange={e=>set('date',e.target.value as RegFilters['date'])} aria-label="Date"><option value="all">Any date</option><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="custom">Custom range…</option></select>
   <button className={`adminBtn ghost ${s.filterBtn}`} onClick={()=>setShowFilters(v=>!v)} aria-expanded={showFilters}><Filter size={15}/>More filters{filterCount?<span className={s.badge}>{filterCount}</span>:null}</button>
   <select value={f.sort} onChange={e=>set('sort',e.target.value as RegFilters['sort'])} aria-label="Sort"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A–Z</option><option value="village">Village A–Z</option></select>
   <div className="campToolbarActions">
    <button className="adminBtn ghost" onClick={load} disabled={loading}><RefreshCw size={15}/>Refresh</button>
    {can('export')&&<button className="adminBtn ghost" onClick={()=>exportXlsx(shown)} disabled={!shown.length}><Download size={15}/>Excel ({shown.length})</button>}
   </div>
  </div>

  {(showFilters||f.date==='custom')&&<div className={s.filterPanel}>
   {f.date==='custom'&&<><label>From<input type="date" value={f.from} onChange={e=>set('from',e.target.value)}/></label><label>To<input type="date" value={f.to} onChange={e=>set('to',e.target.value)}/></label></>}
   {showFilters&&<>
    <label>District<select value={f.district} onChange={e=>set('district',e.target.value)}><option value="all">All districts</option>{options.districts.map(([d,n])=><option key={d} value={d}>{d} ({n})</option>)}</select></label>
    <label>Taluka<select value={f.taluka} onChange={e=>set('taluka',e.target.value)}><option value="all">All talukas</option>{options.talukas.map(([d,n])=><option key={d} value={d}>{d} ({n})</option>)}</select></label>
    <label>System size<select value={f.size} onChange={e=>set('size',e.target.value as RegFilters['size'])}><option value="all">All sizes</option><option value="standard">Up to 2.18 kW</option><option value="big">3 kW+ (bigger system)</option><option value="unknown">Not known</option></select></label>
    <label>Category<select value={f.category} onChange={e=>set('category',e.target.value)}><option value="all">All categories</option><option value="general">General</option><option value="sc">SC</option><option value="st">ST</option></select></label>
    <label>Source<select value={f.source} onChange={e=>set('source',e.target.value)}><option value="all">All sources</option>{options.sources.map(([d,n])=><option key={d} value={d}>{d} ({n})</option>)}</select></label>
    <label>Ad campaign<select value={f.campaign} onChange={e=>set('campaign',e.target.value)}><option value="all">All campaigns</option><option value="__none">No campaign (direct / organic)</option>{options.campaigns.map(([d,n])=><option key={d} value={d}>{d} ({n})</option>)}</select></label>
    <label>Household lead<select value={f.lead} onChange={e=>set('lead',e.target.value as RegFilters['lead'])}><option value="all">All</option><option value="not_converted">Not created yet</option><option value="converted">Created</option></select></label>
    <label>Village<select value={f.village} onChange={e=>set('village',e.target.value as RegFilters['village'])}><option value="all">All</option><option value="listed">From the village list</option><option value="typed">Typed by the person</option></select></label>
    <label>Assigned to<select value={f.assigned} onChange={e=>set('assigned',e.target.value)}><option value="all">Anyone / queue</option><option value="me">Me</option><option value="none">Nobody (queue)</option>{seesAll&&team.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name||'Staff'}</option>)}</select></label>
    <button className="adminBtn ghost" onClick={()=>setF({...DEFAULT_REG_FILTERS,q:f.q,sort:f.sort})} disabled={!filterCount}><X size={15}/>Clear filters</button>
   </>}
  </div>}

  {selected.size>0&&<div className={s.bulkBar} role="region" aria-label="Bulk actions">
   <b>{selected.size} selected</b>
   <button className="adminBtn ghost" onClick={()=>setSelected(new Set())}><X size={14}/>Clear</button>
   {can('edit')&&<select value="" disabled={busy==='bulk'} onChange={e=>void bulkStatus(e.target.value)} aria-label="Set status for selected"><option value="">Set status…</option>{STATUSES.filter(([k])=>k!=='converted').map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>}
   {can('edit')&&me&&<button className="adminBtn ghost" disabled={busy==='bulk'} onClick={()=>assign([...selected],me)}>Assign to me</button>}
   {can('edit')&&seesAll&&team.length>0&&<select value="" disabled={busy==='bulk'} onChange={e=>{const v=e.target.value;if(v)void assign([...selected],v==='none'?null:v)}} aria-label="Assign selected"><option value="">Assign to…</option>{team.map(x=><option key={x.id} value={x.id}>{x.full_name||x.company_name||'Staff'}</option>)}<option value="none">— Back to queue</option></select>}
   {can('create')&&<button className="adminBtn ghost" disabled={busy==='bulk'} onClick={bulkLeads}><UserPlus size={14}/>Create leads</button>}
   {can('export')&&<button className="adminBtn ghost" onClick={()=>exportXlsx(selectedRows)}><Download size={14}/>Export selected</button>}
   <button className="adminBtn ghost" onClick={()=>copy(selectedRows.map(r=>r.mobile).join('\n'))}><Copy size={14}/>Copy numbers</button>
   {can('delete')&&<button className={`adminBtn ${s.danger}`} disabled={busy==='bulk'} onClick={()=>remove([...selected])}><Trash2 size={14}/>Delete selected</button>}
  </div>}

  <section className="adminPanel rfqTablePanel"><div className="adminTableWrap"><table className="adminTable"><thead><tr>
   <th className={s.checkCol}><button className={s.check} onClick={toggleAll} disabled={!shown.length} aria-label={allShownSelected?'Unselect all shown':'Select all shown'}>{allShownSelected?<CheckSquare size={17}/>:<Square size={17}/>}</button></th>
   <th>Received</th><th>Person</th><th>Village</th><th>Details</th><th>Source</th><th>Status</th><th>Quick actions</th>
  </tr></thead><tbody>
   {loading?<tr><td colSpan={8} className="emptyCell">Loading registrations…</td></tr>:!shown.length?<tr><td colSpan={8} className="emptyCell">{rows.length?<>No registrations match these filters. <button className={s.linkBtn} onClick={()=>setF(DEFAULT_REG_FILTERS)}>Clear all filters</button></>:'No registrations yet. Share newindiasolar.com/camp in ads and village groups.'}</td></tr>:shown.map(r=>{const wa=whatsappLink(r.mobile,waText(r)),size=systemSize(r),isSel=selected.has(r.id);return <tr key={r.id} className={isSel?s.selectedRow:undefined}>
    <td className={s.checkCol}><button className={s.check} onClick={()=>toggle(r.id)} aria-label={`${isSel?'Unselect':'Select'} ${r.full_name}`} aria-pressed={isSel}>{isSel?<CheckSquare size={17}/>:<Square size={17}/>}</button></td>
    <td>{short(r.created_at)}<span className="tableSub">{r.reg_type==='village'?<><Users size={12}/> Village camp</>:<><Home size={12}/> Individual</>}</span></td>
    <td><button className={s.nameBtn} onClick={()=>setViewId(r.id)}>{r.full_name}</button><span className="tableSub">{r.mobile}</span></td>
    <td>{r.village_gu?`${r.village_gu} (${r.village})`:r.village}{r.village_custom&&<span className="statusPill status-pending" title="Typed by the person, not in the LGD list"> typed</span>}<span className="tableSub">{[r.taluka,r.district].filter(Boolean).join(', ')}</span></td>
    <td>{r.reg_type==='village'?<>{r.role?roleLabel(r.role):'—'}<span className="tableSub">{r.homes_estimate?`${r.homes_estimate} homes interested`:'Homes: not given'}</span></>:<>{r.bill_band||(r.monthly_bill?`₹${Number(r.monthly_bill).toLocaleString('en-IN')} bill`:'Bill: not given')}<span className="tableSub">{(r.category||'general').toUpperCase()}{r.system_kw?` · ${r.system_kw} kW`:''}</span></>}{size==='big'&&<span className={s.bigTag}><Zap size={11}/>3 kW+</span>}</td>
    <td><Globe2 size={12}/> {r.source}<span className="tableSub">{r.utm?.utm_campaign||r.page||''}</span></td>
    <td>{can('edit')?<select className="inlineSelect" value={r.status} disabled={busy===r.id} onChange={e=>setStatus(r,e.target.value)} aria-label={`Status of ${r.full_name}`}>{STATUSES.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>:<span className={`statusPill ${pill[r.status]||''}`}>{statusLabel(r.status)}</span>}{r.lead_id&&<span className="tableSub">Lead created</span>}{r.assigned_to?<span className="tableSub">{r.assigned_to===me?'Yours':who(r.assigned_to)}</span>:can('edit')&&me?<button className={s.takeBtn} disabled={busy===r.id} onClick={()=>assign([r.id],me)}>Take</button>:<span className="tableSub">In queue</span>}</td>
    <td className="campRowActions">
     <button className="iconBtn" title="Quick view" onClick={()=>setViewId(r.id)}><Eye size={15}/></button>
     <a className="iconBtn" href={`tel:+91${r.mobile}`} title="Call" onClick={()=>r.status==='new'&&can('edit')&&setStatus(r,'contacted')}><Phone size={15}/></a>
     {wa&&<a className="iconBtn" href={wa} target="_blank" rel="noopener noreferrer" title="WhatsApp" onClick={()=>r.status==='new'&&can('edit')&&setStatus(r,'contacted')}><MessageCircle size={15}/></a>}
     {can('create')&&!r.lead_id&&<button className="iconBtn" title="Create household lead" disabled={busy===r.id} onClick={()=>toLead(r)}><UserPlus size={15}/></button>}
     {can('delete')&&<button className={`iconBtn ${s.dangerIcon}`} title="Delete" disabled={busy===r.id} onClick={()=>remove([r.id])}><Trash2 size={15}/></button>}
    </td>
   </tr>})}
  </tbody></table></div>
  {!loading&&shown.length>0&&<p className={s.footNote}>Showing {shown.length} of {rows.length} registrations{selected.size?` · ${selected.size} selected`:''}</p>}
  </section>

  {viewing&&<QuickView r={viewing} can={can} busy={busy===viewing.id} onClose={()=>setViewId(null)} onStatus={st=>setStatus(viewing,st)} onLead={()=>toLead(viewing)} onDelete={()=>remove([viewing.id])} onNotes={n=>saveNotes(viewing,n)} onCopy={copy}/>}
 </>
}

function QuickView({r,can,busy,onClose,onStatus,onLead,onDelete,onNotes,onCopy}:{r:WebRegistration;can:Can;busy:boolean;onClose:()=>void;onStatus:(s:string)=>void;onLead:()=>void;onDelete:()=>void;onNotes:(n:string)=>void;onCopy:(t:string)=>void}){
 const [notes,setNotes]=useState(r.notes||'')
 const closeRef=useRef<HTMLButtonElement>(null)
 useEffect(()=>{setNotes(r.notes||'')},[r.id,r.notes])
 useEffect(()=>{closeRef.current?.focus();const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[onClose])
 const wa=whatsappLink(r.mobile,waText(r)),size=systemSize(r)
 const utm=Object.entries(r.utm||{}).filter(([,v])=>v)
 const row=(label:string,value:React.ReactNode)=><div className={s.dl}><span>{label}</span><b>{value||'—'}</b></div>
 return <div className={s.backdrop} onClick={onClose}>
  <aside className={s.drawer} role="dialog" aria-modal="true" aria-labelledby="regViewTitle" onClick={e=>e.stopPropagation()}>
   <header className={s.drawerHead}>
    <div><span>{r.reg_type==='village'?'Village camp request':'Individual home'} · {short(r.created_at)}</span><h2 id="regViewTitle">{r.full_name}</h2><p>{r.mobile} · {r.village_gu||r.village}, {r.district}</p></div>
    <button ref={closeRef} className="iconBtn" onClick={onClose} aria-label="Close"><X size={18}/></button>
   </header>

   <div className={s.quickRow}>
    <a className="adminBtn" href={`tel:+91${r.mobile}`} onClick={()=>r.status==='new'&&can('edit')&&onStatus('contacted')}><Phone size={15}/>Call</a>
    {wa&&<a className="adminBtn ghost" href={wa} target="_blank" rel="noopener noreferrer" onClick={()=>r.status==='new'&&can('edit')&&onStatus('contacted')}><MessageCircle size={15}/>WhatsApp</a>}
    <button className="adminBtn ghost" onClick={()=>onCopy(r.mobile)}><Copy size={15}/>Copy number</button>
    {can('create')&&!r.lead_id&&<button className="adminBtn ghost" disabled={busy} onClick={onLead}><UserPlus size={15}/>Create lead</button>}
   </div>

   {can('edit')&&<div className={s.statusRow} role="group" aria-label="Status">{STATUSES.filter(([k])=>k!=='converted'||r.status==='converted').map(([k,l])=><button key={k} className={r.status===k?s.statusOn:undefined} disabled={busy} onClick={()=>onStatus(k)} aria-pressed={r.status===k}>{l}</button>)}</div>}

   <div className={s.dlGrid}>
    <h3>Location</h3>
    {row('Village',<>{r.village_gu?`${r.village_gu} (${r.village})`:r.village}{r.village_custom?' — typed by the person':''}</>)}
    {row('Taluka / district',[r.taluka,r.district].filter(Boolean).join(', '))}
    {row('LGD village code',r.village_code)}
    <h3>{r.reg_type==='village'?'Camp request':'Home details'}</h3>
    {r.reg_type==='village'?<>{row('Role',r.role?roleLabel(r.role):null)}{row('Homes interested',r.homes_estimate)}</>:<>{row('Monthly bill',r.bill_band||(r.monthly_bill?`₹${Number(r.monthly_bill).toLocaleString('en-IN')}`:null))}{row('Suggested system',r.system_kw?`${r.system_kw} kW`:null)}{row('Category',(r.category||'general').toUpperCase())}</>}
    {row('Size group',SIZE_LABEL[size])}
    <h3>Where they came from</h3>
    {row('Source',r.source)}
    {row('Page',r.page)}
    {utm.length?utm.map(([k,v])=><div key={k}>{row(k.replace('utm_','').replace(/^./,c=>c.toUpperCase()),String(v))}</div>):row('Ad tracking','No ad parameters (direct / organic / share)')}
    <h3>Follow-up</h3>
    {row('Status',statusLabel(r.status))}
    {row('First contacted',when(r.contacted_at))}
    {row('Household lead',r.lead_id?'Created — see the Leads tab':'Not created yet')}
    {row('Last updated',when(r.updated_at))}
   </div>

   <label className={s.notes}>Notes (only staff see these)
    <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={4} placeholder="Call outcome, best time to call, documents pending…" disabled={!can('edit')}/>
   </label>
   <div className={s.drawerFoot}>
    {can('edit')&&<button className="adminBtn" disabled={busy||notes===(r.notes||'')} onClick={()=>onNotes(notes)}>Save notes</button>}
    {can('delete')&&<button className={`adminBtn ${s.danger}`} disabled={busy} onClick={onDelete}><Trash2 size={15}/>Delete</button>}
   </div>
  </aside>
 </div>
}
