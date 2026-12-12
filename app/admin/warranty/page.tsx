'use client'

import {useEffect,useMemo,useState} from 'react'
import * as XLSX from 'xlsx'
import {AlertTriangle,ArrowRight,BarChart3,CalendarClock,CheckCircle2,CheckSquare,Copy,Download,ExternalLink,Factory,Filter,Inbox,MessageCircle,Phone,Plus,RefreshCw,RotateCcw,Search,ShieldCheck,Square,Star,Timer,Trash2,X} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import Toasts from '../../../components/admin/campaign/Toasts'
import {canAdmin} from '../../../lib/adminAccess'
import {adminAccessRpc} from '../../../lib/admin-access-cache'
import {chunk} from '../../../lib/web-registration-filters'
import ClaimDrawer,{blankClaim} from '../../../components/admin/warranty/ClaimDrawer'
import {COVERAGE,DEFAULT_CLAIM_FILTERS,PRIORITIES,PRODUCTS,SOURCES,STATUSES,claimCounts,customerUpdateText,filterClaims,isOpen,isOverdue,issueLabel,product,slaText,statusOf,type ClaimFilters,type ClaimRow} from '../../../lib/warranty'
import s from '../../../components/admin/campaign/campaign-workspace.module.css'

const day=(v?:string|null)=>v?new Date(v).toLocaleDateString('en-IN',{day:'2-digit',month:'short'}):'—'
const dtm=(v?:string|null)=>v?new Date(v).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'—'
const ageText=(v:string)=>{const h=(Date.now()-Date.parse(v))/3600_000;return h<24?`${Math.max(1,Math.round(h))} h`:`${Math.round(h/24)} d`}
const VIEWS:[ClaimFilters['view'],string][]=[['open','Open'],['new','New'],['overdue','Late'],['today_visits','Visits today'],['manufacturer','With manufacturer'],['resolved','Resolved'],['unrated','Not rated'],['reopened','Reopened'],['all','All']]

export default function WarrantyDesk(){
 const [rows,setRows]=useState<ClaimRow[]>([]),[staff,setStaff]=useState<{id:string;full_name:string|null}[]>([]),[access,setAccess]=useState<any>(null),[me,setMe]=useState<string|null>(null)
 const [loading,setLoading]=useState(true),[ready,setReady]=useState(true),[msg,setMsg]=useState(''),[err,setErr]=useState('')
 const [f,setF]=useState<ClaimFilters>(DEFAULT_CLAIM_FILTERS),[more,setMore]=useState(false),[sel,setSel]=useState<Set<string>>(new Set()),[busy,setBusy]=useState(false),[open,setOpen]=useState<any>(null),[insights,setInsights]=useState(false)
 const can=(a:'create'|'edit'|'delete'|'export')=>canAdmin(access,'warranty',a)

 async function load(){
  setLoading(true)
  const out:any[]=[];let e:any=null
  for(let from=0;from<20000;from+=1000){const {data,error}=await supabase.from('warranty_claims').select('*').order('created_at',{ascending:false}).range(from,from+999);if(error){e=error;break}out.push(...(data||[]));if(!data||data.length<1000)break}
  const [st,a,sess]=await Promise.all([supabase.from('profiles').select('id,full_name,role').in('role',['admin','staff']).order('full_name'),adminAccessRpc(),supabase.auth.getSession()])
  setMe(sess.data.session?.user?.id||null);setStaff((st.data||[]) as any);setAccess(a.data||null)
  if(e){setReady(!/does not exist|schema cache/i.test(e.message));if(/does not exist|schema cache/i.test(e.message))setErr('');else setErr(e.message)}else setReady(true)
  setRows(out);setLoading(false)
  return out
 }
 useEffect(()=>{void load()},[])
 useEffect(()=>{const q=new URLSearchParams(window.location.search).get('claim');if(q&&rows.length){const c=rows.find(r=>r.claim_no===q.toUpperCase());if(c)setOpen(c)}},[rows.length])// eslint-disable-line react-hooks/exhaustive-deps

 const set=<K extends keyof ClaimFilters>(k:K,v:ClaimFilters[K])=>{setF(x=>({...x,[k]:v}));setSel(new Set())}
 const shown=useMemo(()=>filterClaims(rows,f,me),[rows,f,me])
 const k=useMemo(()=>claimCounts(rows),[rows])
 const staffName=(id?:string|null)=>staff.find(x=>x.id===id)?.full_name||''
 const districts=useMemo(()=>[...new Set(rows.map(r=>r.district).filter(Boolean) as string[])].sort(),[rows])
 const nMore=(['status','product','priority','owner','district','coverage','source'] as const).filter(x=>f[x]!=='all').length
 const ids=shown.slice(0,500).map(r=>r.id),allSel=ids.length>0&&ids.every(i=>sel.has(i)),selRows=rows.filter(r=>sel.has(r.id))
 const toggle=(i:string)=>setSel(x=>{const n=new Set(x);if(n.has(i))n.delete(i);else n.add(i);return n})
 const viewCount=(v:ClaimFilters['view'])=>filterClaims(rows,{...DEFAULT_CLAIM_FILTERS,view:v},me).length

 const insight=useMemo(()=>{
  const by=(pick:(r:ClaimRow)=>string|null|undefined,list=rows)=>{const m=new Map<string,number>();for(const r of list){const v=pick(r);if(v)m.set(v,(m.get(v)||0)+1)}return [...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8)}
  return {product:by(r=>product(r.product_type).en),brand:by(r=>r.brand?.trim()),issue:by(r=>issueLabel(r.issue_category).en),district:by(r=>r.district),owner:by(r=>r.assigned_to?staffName(r.assigned_to)||'Staff':'Unassigned',rows.filter(r=>isOpen(r.status)))}
 },[rows,staff])// eslint-disable-line react-hooks/exhaustive-deps

 async function bulk(patch:Record<string,any>,label:string,list=[...sel]){
  if(!list.length)return
  setBusy(true);let done=0
  for(const part of chunk(list,200)){const {data,error}=await supabase.from('warranty_claims').update(patch).in('id',part).select('id');if(error){setBusy(false);setErr(error.message);return}done+=data?.length||0}
  setBusy(false);await load();setMsg(`${done} claim${done===1?'':'s'}: ${label}.`)
 }
 async function bulkDelete(){
  if(!sel.size||!confirm(`Delete ${sel.size} claim${sel.size===1?'':'s'} with their timeline and files? This cannot be undone.`))return
  setBusy(true)
  const {data:fl}=await supabase.from('warranty_claim_files').select('path').in('claim_id',[...sel])
  if(fl?.length)await supabase.storage.from('warranty-files').remove(fl.map((x:any)=>x.path))
  const {data,error}=await supabase.from('warranty_claims').delete().in('id',[...sel]).select('id')
  setBusy(false);if(error){setErr(error.message);return}
  setSel(new Set());await load();setMsg(data?.length?`${data.length} claim${data.length===1?'':'s'} deleted.`:'Nothing deleted: your role cannot delete claims.')
 }
 function exportRows(list:ClaimRow[]){
  const sheet=XLSX.utils.json_to_sheet(list.map((r:any)=>({Claim:r.claim_no,Created:r.created_at?.slice(0,16).replace('T',' '),Status:statusOf(r.status).en,Priority:r.priority,'Target (SLA)':r.sla_due?.slice(0,16).replace('T',' ')||'',Late:isOverdue(r)?'Yes':'',Customer:r.customer_name,Mobile:r.mobile,Village:r.village||'',Taluka:r.taluka||'',District:r.district||'',Product:product(r.product_type).en,Problem:issueLabel(r.issue_category).en,'Warranty type':r.warranty_type,Brand:r.brand||'',Model:r.model||'',Serial:r.serial_no||'','Installed on':r.installed_on||'',Description:r.description||'',Owner:staffName(r.assigned_to),Visit:r.visit_at?.slice(0,16).replace('T',' ')||'',Coverage:COVERAGE[r.coverage||'pending'],'Manufacturer ticket':r.manufacturer_ticket||'',Resolution:r.resolution||'','Charge ₹':r.customer_charge||0,'Resolved at':r.resolved_at?.slice(0,10)||'',Rating:r.rating||'',Feedback:r.feedback||'',Source:SOURCES[r.source||'website']||r.source,Reopened:r.reopen_count||0})))
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Warranty claims');XLSX.writeFile(book,`warranty-claims-${new Date().toISOString().slice(0,10)}.xlsx`)
  void Promise.resolve(supabase.rpc('log_admin_activity',{p_event:'export',p_module:'warranty',p_path:'/admin/warranty',p_description:`Exported ${list.length} warranty claims`})).catch(()=>{})
 }
 async function copy(t:string){try{await navigator.clipboard.writeText(t);setMsg('Copied.')}catch{setErr('Could not copy.')}}
 const wa=(r:ClaimRow)=>`https://wa.me/91${r.mobile}?text=${encodeURIComponent(customerUpdateText(r))}`
 const preset=(v:ClaimFilters['view'])=>{setF({...DEFAULT_CLAIM_FILTERS,q:f.q,view:v});setSel(new Set())}

 return <div className="rfqV2 campV1 wcDesk">
  <div className="rfqHero"><div><span className="adminEyebrow">AFTER-SALES · WARRANTY &amp; SERVICE</span><h1>Warranty &amp; Service</h1><p>Every customer claim in one place: panels, inverter, ACDB/DCDB, structure, wiring, earthing, net meter, battery, workmanship and free service visits. Customers raise and track claims at <a href="/warranty" target="_blank" rel="noreferrer">newindiasolar.com/warranty <ExternalLink size={12}/></a>.</p></div>
   <div className="rfqHeroActions"><button className="adminBtn ghost" onClick={()=>load()}><RefreshCw size={16}/>Refresh</button><button className="adminBtn ghost" onClick={()=>setInsights(v=>!v)}><BarChart3 size={16}/>{insights?'Hide insights':'Insights'}</button>{can('export')&&<button className="adminBtn ghost" onClick={()=>exportRows(shown)} disabled={!shown.length}><Download size={16}/>Excel ({shown.length})</button>}{can('create')&&<button className="adminBtn" onClick={()=>setOpen(blankClaim())}><Plus size={16}/>New claim</button>}</div></div>
  <Toasts msg={msg} err={err} onClear={x=>x==='msg'?setMsg(''):setErr('')}/>

  {!ready?<section className="adminPanel campPanel"><h2><ShieldCheck size={18}/>Set up the warranty tables</h2><p className="muted">Run the database update <code>supabase/migrations/20261213100000_warranty_service.sql</code> in the Supabase SQL Editor, then refresh this page.</p></section>:<>
  <div className={s.kpis}>
   <button onClick={()=>preset('open')} aria-pressed={f.view==='open'}><Inbox size={18}/><b>{k.open}</b><span>Open claims · {k.new} new</span></button>
   <button onClick={()=>preset('overdue')} aria-pressed={f.view==='overdue'}><AlertTriangle size={18}/><b className={k.overdue?s.warnText:''}>{k.overdue}</b><span>Past response / visit target</span></button>
   <button onClick={()=>preset('today_visits')} aria-pressed={f.view==='today_visits'}><CalendarClock size={18}/><b>{k.todayVisits}</b><span>Visits today</span></button>
   <button onClick={()=>preset('manufacturer')} aria-pressed={f.view==='manufacturer'}><Factory size={18}/><b>{k.manufacturer}</b><span>Waiting on manufacturer / part</span></button>
   <button onClick={()=>preset('resolved')} aria-pressed={f.view==='resolved'}><CheckCircle2 size={18}/><b>{k.resolvedThisMonth}</b><span>Resolved this month{k.medianResolveDays!=null?` · median ${k.medianResolveDays} days`:''}</span></button>
   <button onClick={()=>preset('unrated')} aria-pressed={f.view==='unrated'}><Star size={18}/><b>{k.avgRating??'—'}</b><span>Average rating ({k.rated}) · {k.unrated} not rated</span></button>
   <button onClick={()=>preset('open')}><Timer size={18}/><b>{k.onTimePct!=null?`${k.onTimePct}%`:'—'}</b><span>Responded within target</span></button>
   <button onClick={()=>preset('reopened')} aria-pressed={f.view==='reopened'}><RotateCcw size={18}/><b className={k.reopened?s.warnText:''}>{k.reopened}</b><span>Reopened by customer</span></button>
  </div>

  {insights&&<section className="adminPanel campPanel wcInsights"><h2><BarChart3 size={18}/>Where claims come from</h2><div>{([['By product',insight.product],['By brand',insight.brand],['By problem',insight.issue],['By district',insight.district],['Open claims per owner',insight.owner]] as [string,[string,number][]][]).map(([t,list])=><div key={t}><h3>{t}</h3>{list.length?<ul>{list.map(([n,c])=><li key={n}><span>{n}</span><i style={{width:`${Math.round(c/(list[0][1]||1)*100)}%`}}/><b>{c}</b></li>)}</ul>:<p className="muted">No data yet.</p>}</div>)}</div><p className="muted">A brand or problem that keeps coming back is worth raising with the supplier.</p></section>}

  <div className={s.segTabs} role="tablist" style={{flexWrap:'wrap'}}>{VIEWS.map(([v,l])=><button key={v} role="tab" aria-selected={f.view===v} className={f.view===v?s.segOn:''} onClick={()=>set('view',v)}>{l}<b>{viewCount(v)}</b></button>)}</div>

  <section className="campToolbar">
   <div className="rfqSearch"><Search size={17}/><input aria-label="Search claims" placeholder="Search claim no., name, mobile, village, brand, serial…" value={f.q} onChange={e=>set('q',e.target.value)}/></div>
   <select aria-label="Product" value={f.product} onChange={e=>set('product',e.target.value)}><option value="all">All products</option>{PRODUCTS.map(p=><option key={p.key} value={p.key}>{p.en}</option>)}</select>
   <select aria-label="Owner" value={f.owner} onChange={e=>set('owner',e.target.value)}><option value="all">Any owner</option><option value="me">Mine</option><option value="none">Unassigned</option>{staff.map(x=><option key={x.id} value={x.id}>{x.full_name||'Staff'}</option>)}</select>
   <select aria-label="Sort" value={f.sort} onChange={e=>set('sort',e.target.value as ClaimFilters['sort'])}><option value="sla">Most urgent first (target time)</option><option value="priority">Priority</option><option value="newest">Newest</option><option value="oldest">Oldest</option></select>
   <button className={`adminBtn ghost ${s.filterBtn}`} onClick={()=>setMore(v=>!v)} aria-expanded={more}><Filter size={15}/>More filters{nMore?<span className={s.badge}>{nMore}</span>:null}</button>
  </section>
  {more&&<div className={s.filterPanel}>
   <label>Status<select value={f.status} onChange={e=>set('status',e.target.value)}><option value="all">Any</option>{STATUSES.map(x=><option key={x.key} value={x.key}>{x.en}</option>)}</select></label>
   <label>Priority<select value={f.priority} onChange={e=>set('priority',e.target.value)}><option value="all">Any</option>{PRIORITIES.map(x=><option key={x.key} value={x.key}>{x.en}</option>)}</select></label>
   <label>District<select value={f.district} onChange={e=>set('district',e.target.value)}><option value="all">Any</option>{districts.map(d=><option key={d} value={d}>{d}</option>)}</select></label>
   <label>Coverage<select value={f.coverage} onChange={e=>set('coverage',e.target.value)}><option value="all">Any</option>{Object.entries(COVERAGE).map(([kk,v])=><option key={kk} value={kk}>{v}</option>)}</select></label>
   <label>Source<select value={f.source} onChange={e=>set('source',e.target.value)}><option value="all">Any</option>{Object.entries(SOURCES).map(([kk,v])=><option key={kk} value={kk}>{v}</option>)}</select></label>
   <button className="adminBtn ghost" onClick={()=>setF({...DEFAULT_CLAIM_FILTERS,q:f.q,view:f.view})} disabled={!nMore}><X size={15}/>Clear filters</button>
  </div>}

  {sel.size>0&&<div className={s.bulkBar} role="region" aria-label="Bulk actions">
   <b>{sel.size} selected</b><button className="adminBtn ghost" onClick={()=>setSel(new Set())}><X size={14}/>Clear</button>
   {can('edit')&&<select value="" disabled={busy} onChange={e=>e.target.value&&bulk({status:e.target.value},`status → ${statusOf(e.target.value).en}`)} aria-label="Set status"><option value="">Set status…</option>{STATUSES.map(x=><option key={x.key} value={x.key}>{x.en}</option>)}</select>}
   {can('edit')&&<select value="" disabled={busy} onChange={e=>{const v=e.target.value;if(!v)return;const id=v==='none'?null:v==='me'?me:v;bulk({assigned_to:id},id?`owner → ${staffName(id)||'me'}`:'owner removed')}} aria-label="Assign owner"><option value="">Assign owner…</option><option value="me">Me</option>{staff.map(x=><option key={x.id} value={x.id}>{x.full_name||'Staff'}</option>)}<option value="none">— Unassigned</option></select>}
   {can('edit')&&<select value="" disabled={busy} onChange={e=>e.target.value&&bulk({priority:e.target.value},`priority → ${e.target.value}`)} aria-label="Set priority"><option value="">Priority…</option>{PRIORITIES.map(x=><option key={x.key} value={x.key}>{x.en}</option>)}</select>}
   {can('export')&&<button className="adminBtn ghost" onClick={()=>exportRows(selRows)}><Download size={14}/>Export</button>}
   <button className="adminBtn ghost" onClick={()=>copy(selRows.map(r=>r.mobile).join('\n'))}><Copy size={14}/>Copy mobiles</button>
   {can('delete')&&<button className={`adminBtn ${s.danger}`} disabled={busy} onClick={bulkDelete}><Trash2 size={14}/>Delete</button>}
  </div>}

  <section className="adminPanel rfqTablePanel"><div className="adminTableWrap"><table className="adminTable wcTable"><thead><tr>
   <th className={s.checkCol}><button className={s.check} onClick={()=>setSel(x=>{const n=new Set(x);ids.forEach(i=>allSel?n.delete(i):n.add(i));return n})} disabled={!ids.length} aria-label={allSel?'Unselect all shown':'Select all shown'}>{allSel?<CheckSquare size={17}/>:<Square size={17}/>}</button></th>
   <th>Claim</th><th>Customer</th><th>Problem</th><th>Status</th><th>Target</th><th>Owner</th><th>Visit</th><th className="num">Age</th><th>Quick actions</th>
  </tr></thead><tbody>
   {loading?<tr><td colSpan={10} className="emptyCell">Loading claims…</td></tr>:shown.length?shown.slice(0,500).map(r=>{const on=sel.has(r.id),late=isOverdue(r);return <tr key={r.id} className={on?s.selectedRow:late?'wcLateRow':undefined}>
    <td className={s.checkCol}><button className={s.check} onClick={()=>toggle(r.id)} aria-pressed={on} aria-label={`${on?'Unselect':'Select'} ${r.claim_no}`}>{on?<CheckSquare size={17}/>:<Square size={17}/>}</button></td>
    <td><button className="rfqOpportunity" onClick={()=>setOpen(r)}><b>{r.claim_no}</b><span>{product(r.product_type).en}{r.brand?` · ${r.brand}`:''}</span></button></td>
    <td>{r.customer_name}<span className="tableSub">{r.mobile} · {[r.village,r.district].filter(Boolean).join(', ')||'—'}</span></td>
    <td><span className={`wcPrio p-${r.priority}`}>{r.priority}</span> {issueLabel(r.issue_category).en}{(r.reopen_count||0)>0&&<span className="wcReopen">Reopened</span>}<span className="tableSub">{String(r.description||'').slice(0,70)}</span></td>
    <td>{can('edit')?<select className={`wcStatus s-${r.status} wcStatusSelect`} aria-label={`Status of ${r.claim_no}`} value={r.status} disabled={busy} onChange={e=>bulk({status:e.target.value},`status → ${statusOf(e.target.value).en}`,[r.id])}>{STATUSES.map(x=><option key={x.key} value={x.key}>{x.en}</option>)}</select>:<span className={`wcStatus s-${r.status}`}>{statusOf(r.status).en}</span>}{r.rating?<span className="tableSub">{'★'.repeat(r.rating)}</span>:null}</td>
    <td>{isOpen(r.status)?<span className={late?'wcLate':''}>{slaText(r)}</span>:<span className="muted">{r.resolved_at?`Done ${day(r.resolved_at)}`:'—'}</span>}</td>
    <td>{staffName(r.assigned_to)||<span className="muted">—</span>}</td>
    <td>{r.visit_at?dtm(r.visit_at):<span className="muted">—</span>}</td>
    <td className="num">{ageText(r.created_at)}</td>
    <td className="campRowActions"><a className="iconBtn" href={`tel:+91${r.mobile}`} aria-label={`Call ${r.customer_name}`} title="Call"><Phone size={16}/></a><a className="iconBtn" href={wa(r)} target="_blank" rel="noreferrer" aria-label={`WhatsApp status to ${r.customer_name}`} title="WhatsApp status update"><MessageCircle size={16}/></a><button className="iconBtn" onClick={()=>setOpen(r)} aria-label={`Open ${r.claim_no}`} title="Open"><ArrowRight size={16}/></button></td>
   </tr>}):<tr><td colSpan={10} className="emptyCell">{rows.length?'No claims match these filters.':<>No claims yet. Share <b>newindiasolar.com/warranty</b> with customers, or click <b>New claim</b> for a phone or WhatsApp claim.</>}</td></tr>}
  </tbody></table></div><p className={s.footNote}>{shown.length>500?`Showing 500 of ${shown.length}. Narrow with filters.`:`${shown.length} of ${rows.length} claims`} · Targets: urgent 24 h, high 48 h, normal 72 h, low 5 days. Safety problems (no power, sparks, shock, loose structure) come in as urgent.</p></section>
  </>}

  {open&&<ClaimDrawer claim={open} staff={staff} me={me} can={can} onClose={()=>setOpen(null)} setErr={setErr} flash={setMsg} onSaved={async id=>{const list=await load();const c=id&&list.find((r:any)=>r.id===id);setOpen(c||null)}}/>}
 </div>
}
