'use client'

import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/poppins/500.css'
import '@fontsource/poppins/600.css'
import '@fontsource/poppins/700.css'
import '@fontsource/noto-sans-gujarati/400.css'
import '@fontsource/noto-sans-gujarati/500.css'
import '@fontsource/noto-sans-gujarati/600.css'
import '@fontsource/noto-sans-gujarati/700.css'
import '../../../components/admin/quotation/quotation.css'
import '../../../components/admin/quotation/builder.css'

import {Suspense,useEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {useRouter,useSearchParams} from 'next/navigation'
import {ArrowLeft,Copy,Download,FilePlus2,FileText,Languages,Plus,RefreshCw,Save,Search,Send,Trash2,TriangleAlert,X} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {canAdmin} from '../../../lib/adminAccess'
import Toasts from '../../../components/admin/campaign/Toasts'
import QuotationDocument from '../../../components/admin/quotation/QuotationDocument'
import {DISCOMS,PANEL_BRANDS,QUOTE_PRESETS,QUOTE_STATUSES,QUOTE_TEMPLATES,addDays,benchmarkCost,centralSubsidy,defaultInverterKw,emptyQuote,inr,quoteFigures,quoteFileName,quoteRow,quoteWarnings,shortDate,systemKwp,todayIst,type QuoteData,type QuoteLang,type QuoteRecord,type QuoteStatus,type QuoteTemplate} from '../../../lib/quotations'
import {adminAccessRpc} from '../../../lib/admin-access-cache'

type Draft=Omit<QuoteRecord,'kwp'|'price'|'subsidy'|'net'|'customer_name'|'mobile'|'place'>
const TEMPLATE_LABEL=Object.fromEntries(QUOTE_TEMPLATES.map(t=>[t.key,t.label])) as Record<QuoteTemplate,string>
const STATUS_LABEL=Object.fromEntries(QUOTE_STATUSES.map(s=>[s.key,s.label])) as Record<QuoteStatus,string>

function newDraft(template:QuoteTemplate='village'):Draft{
 const data=emptyQuote(template),date=todayIst()
 return {quote_no:'',template,lang:'en',status:'draft',quote_date:date,valid_until:addDays(date,data.terms.validDays),data,lead_id:null}
}
const clone=<T,>(x:T):T=>JSON.parse(JSON.stringify(x))

export default function QuotationsPage(){return <Suspense fallback={<section className="adminPanel"><p className="emptyCell">Loading quotations…</p></section>}><Quotations/></Suspense>}

function Quotations(){
 const router=useRouter(),params=useSearchParams()
 const [access,setAccess]=useState<any>(null),[rows,setRows]=useState<QuoteRecord[]>([]),[loading,setLoading]=useState(true),[setupNeeded,setSetupNeeded]=useState(false)
 const [msg,setMsg]=useState(''),[err,setErr]=useState('')
 const [q,setQ]=useState(''),[fType,setFType]=useState<''|QuoteTemplate>(''),[fStatus,setFStatus]=useState<''|QuoteStatus>('')
 const [draft,setDraft]=useState<Draft|null>(null),[dirty,setDirty]=useState(false),[saving,setSaving]=useState(false)
 const [printLang,setPrintLang]=useState<QuoteLang|null>(null)
 const can=(a:'view'|'create'|'edit'|'delete')=>canAdmin(access,'campaigns',a)

 async function load(){
  setLoading(true)
  const [a,r]=await Promise.all([adminAccessRpc(),supabase.from('solar_quotations').select('*').order('quote_date',{ascending:false}).order('quote_no',{ascending:false}).limit(1000)])
  setAccess(a.data||null);setLoading(false)
  if(r.error){if(/does not exist|schema cache/i.test(r.error.message))setSetupNeeded(true);else setErr(r.error.message);return}
  setSetupNeeded(false);setRows((r.data||[]).map((x:any)=>({...x,kwp:Number(x.kwp),price:Number(x.price),subsidy:Number(x.subsidy),net:Number(x.net)})))
 }
 useEffect(()=>{load()},[])

 // Open ?id=… or start a new quotation from a campaign household (?lead=…).
 useEffect(()=>{
  const id=params.get('id'),lead=params.get('lead')
  if(id&&rows.length&&!draft){const r=rows.find(x=>x.id===id);if(r)openDraft(r)}
  if(lead&&!draft&&!loading)fromLead(lead)
 },[params,rows,loading])

 async function fromLead(leadId:string){
  const {data,error}=await supabase.from('campaign_leads').select('id,full_name,mobile,village,taluka,district,consumer_number,system_kw').eq('id',leadId).maybeSingle()
  if(error||!data){setErr(error?.message||'That household was not found.');return}
  const d=newDraft('village')
  d.lead_id=data.id
  Object.assign(d.data.customer,{name:data.full_name||'',mobile:data.mobile||'',place:data.village||'',taluka:[data.taluka,data.district!=='Other'?data.district:''].filter(Boolean).join(', '),consumerNo:data.consumer_number||''})
  setDraft(d);setDirty(true)
 }
 function openDraft(r:QuoteRecord){setDraft(clone({id:r.id,quote_no:r.quote_no,template:r.template,lang:r.lang,status:r.status,quote_date:r.quote_date,valid_until:r.valid_until,data:r.data,lead_id:r.lead_id||null,created_at:r.created_at,updated_at:r.updated_at}));setDirty(false)}
 function closeDraft(){if(dirty&&!confirm('Close without saving your changes?'))return;setDraft(null);setDirty(false);router.replace('/admin/quotations')}

 const shown=useMemo(()=>{
  const s=q.trim().toLowerCase()
  return rows.filter(r=>(!fType||r.template===fType)&&(!fStatus||r.status===fStatus)&&(!s||[r.quote_no,r.customer_name,r.mobile,r.place].some(v=>String(v||'').toLowerCase().includes(s))))
 },[rows,q,fType,fStatus])
 const totals=useMemo(()=>({count:rows.length,sent:rows.filter(r=>r.status==='sent').length,accepted:rows.filter(r=>r.status==='accepted').length,value:rows.filter(r=>r.status==='accepted').reduce((a,r)=>a+r.price,0)}),[rows])

 /** Saves the quotation (taking a new number for a new one) and returns the saved row. */
 async function save(next?:Partial<Draft>):Promise<QuoteRecord|null>{
  if(!draft)return null
  const d={...draft,...next}
  if(!d.id&&!can('create')){setErr('You do not have permission to create quotations.');return null}
  if(d.id&&!can('edit')){setErr('You do not have permission to edit quotations.');return null}
  setSaving(true)
  try{
   let quote_no=d.quote_no
   if(!d.id){const n=await supabase.rpc('next_solar_quotation_no',{p_date:d.quote_date});if(n.error)throw n.error;quote_no=n.data as string}
   const row=quoteRow({...d,quote_no})
   const {id,created_at,updated_at,...payload}=row as any
   const res=d.id?await supabase.from('solar_quotations').update(payload).eq('id',d.id).select('*').single():await supabase.from('solar_quotations').insert(payload).select('*').single()
   if(res.error)throw res.error
   const saved={...res.data,kwp:Number(res.data.kwp),price:Number(res.data.price),subsidy:Number(res.data.subsidy),net:Number(res.data.net)} as QuoteRecord
   // Keep the campaign household's quoted price in step.
   if(saved.lead_id)await Promise.resolve(supabase.from('campaign_leads').update({quoted_price:saved.price,system_kw:Math.min(10,saved.kwp)||null}).eq('id',saved.lead_id)).catch(()=>{})
   setRows(rs=>[saved,...rs.filter(x=>x.id!==saved.id)].sort((a,b)=>b.quote_date.localeCompare(a.quote_date)||b.quote_no.localeCompare(a.quote_no)))
   openDraft(saved);setMsg(`Quotation ${saved.quote_no} saved.`)
   if(!d.id)router.replace(`/admin/quotations?id=${saved.id}`)
   return saved
  }catch(e:any){setErr(e?.message||'Could not save the quotation.');return null}
  finally{setSaving(false)}
 }

 async function download(lang:QuoteLang){
  if(!draft)return
  let rec:any=draft
  if(!draft.id||dirty){const s=await save();if(!s)return;rec=s}
  const f=quoteFigures(rec.data)
  const title=document.title
  document.title=quoteFileName({quote_no:rec.quote_no,customer_name:rec.data.customer.name,template:rec.template},lang,f.kwpLabel)
  setPrintLang(lang)
  const restore=()=>{document.title=title;setPrintLang(null);window.removeEventListener('afterprint',restore)}
  window.addEventListener('afterprint',restore)
  // let the print copy render and its fonts load before opening the print dialog
  setTimeout(async()=>{try{await (document as any).fonts?.ready}catch{};window.print();setTimeout(()=>{if(document.title!==title)restore()},1500)},350)
 }

 async function duplicate(r:QuoteRecord|Draft){
  const d=newDraft(r.template)
  d.data=clone(r.data);d.lang=r.lang;d.valid_until=addDays(d.quote_date,r.data.terms.validDays)
  setDraft(d);setDirty(true);router.replace('/admin/quotations');setMsg('Copied. Change the customer and save to get a new quotation number.')
 }
 async function remove(r:QuoteRecord){
  if(!can('delete'))return
  if(!confirm(`Delete quotation ${r.quote_no}${r.customer_name?` for ${r.customer_name}`:''}? This cannot be undone.`))return
  const {error}=await supabase.from('solar_quotations').delete().eq('id',r.id!)
  if(error){setErr(error.message);return}
  setRows(rs=>rs.filter(x=>x.id!==r.id));if(draft?.id===r.id){setDraft(null);setDirty(false)};setMsg(`Quotation ${r.quote_no} deleted.`)
 }
 async function setStatus(r:QuoteRecord,status:QuoteStatus){
  const {data,error}=await supabase.from('solar_quotations').update({status}).eq('id',r.id!).select('*').single()
  if(error){setErr(error.message);return}
  setRows(rs=>rs.map(x=>x.id===r.id?{...x,status:data.status}:x))
 }

 const toasts=<Toasts msg={msg} err={err} onClear={k=>k==='msg'?setMsg(''):setErr('')}/>
 if(loading&&!rows.length)return <section className="adminPanel"><p className="emptyCell">Loading quotations…</p></section>
 if(setupNeeded)return <section className="adminPanel qbSetup"><h2><FileText size={18}/>Quotation builder</h2><p>The quotations table is not set up yet. Run the <b>solar_quotations</b> database update in Supabase (SQL Editor), then refresh this page.</p><button className="adminBtn" onClick={load}><RefreshCw size={16}/>Refresh</button></section>
 if(access&&!can('view'))return <section className="adminPanel"><h2>Quotations</h2><p className="muted">You need Surya Ghar campaign access to see quotations.</p></section>

 if(draft)return <>
  {toasts}
  <Editor draft={draft} setDraft={(d:Draft)=>{setDraft(d);setDirty(true)}} dirty={dirty} saving={saving} canEdit={draft.id?can('edit'):can('create')} canDelete={can('delete')}
   onSave={()=>save()} onClose={closeDraft} onDownload={download} onDuplicate={()=>duplicate(draft)} onDelete={()=>{const r=rows.find(x=>x.id===draft.id);if(r)remove(r)}}/>
  {printLang&&typeof document!=='undefined'&&createPortal(<div id="nisQuotePrint"><QuotationDocument record={{...draft,quote_no:draft.quote_no||'NIS/RTS/—'}} lang={printLang}/></div>,document.body)}
 </>

 return <>
  {toasts}
  <section className="adminPanel qbHead">
   <div><p className="adminEyebrow">PM Surya Ghar</p><h1>Solar quotations</h1><p className="muted">Build a quotation in English or Gujarati for a home, a village household or a society, then download it as a PDF.</p></div>
   {can('create')&&<div className="qbNew">
    <button className="adminBtn" onClick={()=>{setDraft(newDraft('village'));setDirty(true)}}><FilePlus2 size={16}/>Village quotation</button>
    <button className="adminBtn ghost" onClick={()=>{setDraft(newDraft('retail'));setDirty(true)}}><Plus size={16}/>Home</button>
    <button className="adminBtn ghost" onClick={()=>{setDraft(newDraft('society'));setDirty(true)}}><Plus size={16}/>Society</button>
   </div>}
  </section>
  <section className="qbStats">
   <div><small>Quotations</small><b>{totals.count}</b></div>
   <div><small>Sent</small><b>{totals.sent}</b></div>
   <div><small>Accepted</small><b>{totals.accepted}</b></div>
   <div><small>Accepted value</small><b>{inr(totals.value)}</b></div>
  </section>
  <section className="adminPanel">
   <div className="qbFilters">
    <label className="qbSearch"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search number, customer, mobile or place"/>{q&&<button className="iconBtn" onClick={()=>setQ('')} aria-label="Clear search"><X size={14}/></button>}</label>
    <select value={fType} onChange={e=>setFType(e.target.value as any)} aria-label="Type"><option value="">All types</option>{QUOTE_TEMPLATES.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</select>
    <select value={fStatus} onChange={e=>setFStatus(e.target.value as any)} aria-label="Status"><option value="">All statuses</option>{QUOTE_STATUSES.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>
   </div>
   <div className="adminTableWrap"><table className="adminTable qbTable"><thead><tr><th>Quotation</th><th>Customer</th><th>Type</th><th className="num">kWp</th><th className="num">Price</th><th className="num">Customer pays</th><th>Status</th><th></th></tr></thead><tbody>
    {shown.map(r=><tr key={r.id} onClick={()=>{openDraft(r);router.replace(`/admin/quotations?id=${r.id}`)}}>
     <td><b>{r.quote_no}</b><span className="tableSub">{shortDate(r.quote_date)} · {r.lang==='gu'?'Gujarati':'English'}</span></td>
     <td>{r.customer_name||<span className="muted">—</span>}<span className="tableSub">{[r.place,r.mobile].filter(Boolean).join(' · ')}</span></td>
     <td>{TEMPLATE_LABEL[r.template]}</td>
     <td className="num">{r.kwp}</td><td className="num">{inr(r.price)}</td><td className="num"><b>{inr(r.net)}</b></td>
     <td onClick={e=>e.stopPropagation()}>{can('edit')?<select className={`qbStatus s-${r.status}`} value={r.status} onChange={e=>setStatus(r,e.target.value as QuoteStatus)} aria-label={`Status of ${r.quote_no}`}>{QUOTE_STATUSES.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>:<span className={`qbStatus s-${r.status}`}>{STATUS_LABEL[r.status]}</span>}</td>
     <td onClick={e=>e.stopPropagation()} className="qbRowActions">
      {can('create')&&<button className="iconBtn" title="Duplicate" aria-label={`Duplicate ${r.quote_no}`} onClick={()=>duplicate(r)}><Copy size={15}/></button>}
      {can('delete')&&<button className="iconBtn danger" title="Delete" aria-label={`Delete ${r.quote_no}`} onClick={()=>remove(r)}><Trash2 size={15}/></button>}
     </td>
    </tr>)}
    {!shown.length&&<tr><td colSpan={8} className="emptyCell">{rows.length?'No quotation matches these filters.':'No quotations yet. Start one with the buttons above.'}</td></tr>}
   </tbody></table></div>
  </section>
 </>
}

/* ---------------- editor ---------------- */

function Editor({draft,setDraft,dirty,saving,canEdit,canDelete,onSave,onClose,onDownload,onDuplicate,onDelete}:{draft:Draft;setDraft:(d:Draft)=>void;dirty:boolean;saving:boolean;canEdit:boolean;canDelete:boolean;onSave:()=>void;onClose:()=>void;onDownload:(l:QuoteLang)=>void;onDuplicate:()=>void;onDelete:()=>void}){
 const [lang,setLang]=useState<QuoteLang>(draft.lang||'en')
 const d=draft.data,f=useMemo(()=>quoteFigures(d),[d]),warnings=useMemo(()=>quoteWarnings(d,f),[d,f])
 const [newBrand,setNewBrand]=useState(''),[advanced,setAdvanced]=useState(Boolean(d.pricing.benchmark!=null||d.pricing.central!=null||d.pricing.state!=null))
 const [leads,setLeads]=useState<any[]>([]),[leadQ,setLeadQ]=useState('')

 const set=(fn:(x:Draft)=>void)=>{const x=clone(draft);fn(x);setDraft(x)}
 const setData=(fn:(x:QuoteData)=>void)=>set(x=>fn(x.data))
 /** Panels changed: keep a village price on the benchmark, and the inverter sized to the system. */
 const setPanels=(patch:Partial<QuoteData['system']>)=>setData(x=>{
  const before=systemKwp(x.system.panelWp,x.system.panelCount)
  const wasBench=x.pricing.price===benchmarkCost(before)
  const wasInv=x.system.inverterKw===defaultInverterKw(before)
  Object.assign(x.system,patch)
  const after=systemKwp(x.system.panelWp,x.system.panelCount)
  if(x.template==='village'&&wasBench)x.pricing.price=benchmarkCost(after)
  if(wasInv)x.system.inverterKw=defaultInverterKw(after)
 })
 function applyPreset(key:string){
  const p=QUOTE_PRESETS.find(x=>x.key===key);if(!p)return
  set(x=>{const keep=x.data.customer;x.data=clone(p.data);x.data.customer={...x.data.customer,...Object.fromEntries(Object.entries(keep).filter(([,v])=>v!==''&&v!=null))};x.template=p.data.template;x.valid_until=addDays(x.quote_date,p.data.terms.validDays)})
 }
 function setTemplate(t:QuoteTemplate){
  if(t===draft.template)return
  const p=QUOTE_PRESETS.find(x=>x.data.template===t)!
  set(x=>{x.template=t;x.data.template=t;x.data.terms={...p.data.terms};x.data.system.brands=[...p.data.system.brands];x.data.pricing={price:t==='village'?benchmarkCost(systemKwp(x.data.system.panelWp,x.data.system.panelCount)):p.data.pricing.price};if(t==='village'&&/^(DGVCL)$/.test(x.data.customer.discom))x.data.customer.discom='PGVCL / DGVCL';if(t!=='village'&&x.data.customer.discom.includes('/'))x.data.customer.discom='DGVCL';x.valid_until=addDays(x.quote_date,p.data.terms.validDays)})
 }
 async function findLeads(text:string){
  setLeadQ(text)
  if(text.trim().length<2){setLeads([]);return}
  const s=text.trim().replace(/[%,()]/g,' ')
  const {data}=await supabase.from('campaign_leads').select('id,full_name,mobile,village,taluka,district,consumer_number').or(`full_name.ilike.%${s}%,mobile.ilike.%${s}%,village.ilike.%${s}%`).limit(8)
  setLeads(data||[])
 }
 function useLead(l:any){
  set(x=>{x.lead_id=l.id;Object.assign(x.data.customer,{name:l.full_name||'',mobile:l.mobile||'',place:l.village||x.data.customer.place,taluka:[l.taluka,l.district!=='Other'?l.district:''].filter(Boolean).join(', '),consumerNo:l.consumer_number||''})})
  setLeads([]);setLeadQ('')
 }

 const c=d.customer,s=d.system,p=d.pricing,t=d.terms,village=draft.template==='village',society=draft.template==='society'
 const num=(v:string)=>v===''?0:Number(v)
 const optNum=(v:string)=>v.trim()===''?null:Number(v)
 const validDays=Math.round((Date.parse(draft.valid_until)-Date.parse(draft.quote_date))/86400000)

 return <div className="qb">
  <div className="qbBar">
   <button className="adminBtn ghost" onClick={onClose}><ArrowLeft size={16}/>All quotations</button>
   <div className="qbTitle"><b>{draft.quote_no||'New quotation'}</b><span>{TEMPLATE_LABEL[draft.template]}{dirty?' · unsaved changes':''}</span></div>
   <div className="qbActions">
    {canEdit&&<button className="adminBtn" disabled={saving||!dirty} onClick={onSave}><Save size={16}/>{saving?'Saving…':draft.id?'Save':'Save & number'}</button>}
    <button className="adminBtn ghost" disabled={saving} onClick={()=>onDownload('en')}><Download size={16}/>PDF English</button>
    <button className="adminBtn ghost" disabled={saving} onClick={()=>onDownload('gu')}><Download size={16}/>PDF ગુજરાતી</button>
    {draft.id&&<button className="adminBtn ghost" onClick={onDuplicate}><Copy size={16}/>Duplicate</button>}
    {draft.id&&canDelete&&<button className="iconBtn danger" onClick={onDelete} aria-label="Delete quotation" title="Delete"><Trash2 size={16}/></button>}
   </div>
  </div>

  <div className="qbGrid">
   <form className="qbForm" onSubmit={e=>{e.preventDefault();onSave()}}>
    <fieldset disabled={!canEdit}>
    <div className="qbCard qbSummary">
     <div><small>System</small><b>{f.kwpLabel} kWp</b><span>{f.panelLabel}</span></div>
     <div><small>Price</small><b>{inr(f.price)}</b><span>{society?'per flat':'incl. GST'}</span></div>
     <div><small>Subsidy</small><b>{inr(f.subsidy)}</b><span>{inr(f.central)} + {inr(f.state)}</span></div>
     <div className="hi"><small>{village?'Customer pays':'Net cost'}</small><b>{inr(f.net)}</b><span>{f.paybackMonths?`back in ≈ ${f.paybackMonths} months`:''}</span></div>
     {f.society&&<div className="wide"><small>Society total ({f.society.flats} flats)</small><b>{inr(f.society.total)}</b><span>net {inr(f.society.net)} after subsidy</span></div>}
    </div>
    {warnings.length>0&&<div className="qbWarn"><TriangleAlert size={16}/><ul>{warnings.map(w=><li key={w}>{w}</li>)}</ul></div>}

    <div className="qbCard">
     <h3>Quotation type</h3>
     <div className="qbSeg" role="radiogroup" aria-label="Quotation type">{QUOTE_TEMPLATES.map(x=><button type="button" key={x.key} role="radio" aria-checked={draft.template===x.key} className={draft.template===x.key?'on':''} onClick={()=>setTemplate(x.key)} title={x.hint}>{x.label}</button>)}</div>
     <p className="qbHint">{QUOTE_TEMPLATES.find(x=>x.key===draft.template)?.hint}</p>
     <label><span>Start from a ready quotation</span><select value="" onChange={e=>applyPreset(e.target.value)}><option value="">Choose a preset… (keeps the customer)</option>{QUOTE_PRESETS.map(x=><option key={x.key} value={x.key}>{x.label}</option>)}</select></label>
    </div>

    <div className="qbCard">
     <h3>Customer</h3>
     <div className="qbLead">
      <label><span>Fill from a campaign household</span><input value={leadQ} onChange={e=>findLeads(e.target.value)} placeholder="Type a name, mobile or village"/></label>
      {leads.length>0&&<ul className="qbLeadList">{leads.map(l=><li key={l.id}><button type="button" onClick={()=>useLead(l)}><b>{l.full_name}</b><span>{[l.village,l.taluka,l.mobile].filter(Boolean).join(' · ')}</span></button></li>)}</ul>}
      {draft.lead_id&&<p className="qbHint">Linked to a campaign household; saving updates its quoted price. <button type="button" className="linkBtn" onClick={()=>set(x=>{x.lead_id=null})}>Unlink</button></p>}
     </div>
     <div className="qbRow2">
      <label><span>{society?'Society name':'Customer name'}</span><input value={c.name} onChange={e=>setData(x=>{x.customer.name=e.target.value})} placeholder={society?'Park Avenue Society':'Full name'}/></label>
      <label><span>Name in Gujarati <em>(for the ગુજરાતી PDF)</em></span><input lang="gu" value={c.nameGu||''} onChange={e=>setData(x=>{x.customer.nameGu=e.target.value})} placeholder={society?'પાર્ક એવન્યુ સોસાયટી':'ગ્રાહકનું નામ'}/></label>
     </div>
     <div className="qbRow2">
      <label><span>{village?'Village':'City'}</span><input value={c.place} onChange={e=>setData(x=>{x.customer.place=e.target.value})}/></label>
      <label><span>{village?'Village':'City'} in Gujarati</span><input lang="gu" value={c.placeGu||''} onChange={e=>setData(x=>{x.customer.placeGu=e.target.value})} placeholder={village?'ગામ':'સુરત'}/></label>
     </div>
     {village?<label><span>Taluka / District</span><input value={c.taluka} onChange={e=>setData(x=>{x.customer.taluka=e.target.value})}/></label>
      :<label><span>{society?'Society address':'Address / area'}</span><input value={c.address} onChange={e=>setData(x=>{x.customer.address=e.target.value})}/></label>}
     <div className="qbRow3">
      <label><span>Mobile</span><input inputMode="tel" value={c.mobile} onChange={e=>setData(x=>{x.customer.mobile=e.target.value.replace(/[^\d+ ]/g,'')})}/></label>
      {!society&&<label><span>Consumer no.</span><input value={c.consumerNo} onChange={e=>setData(x=>{x.customer.consumerNo=e.target.value})}/></label>}
      <label><span>Electricity company</span><input list="qbDiscoms" value={c.discom} onChange={e=>setData(x=>{x.customer.discom=e.target.value})}/><datalist id="qbDiscoms">{DISCOMS.map(x=><option key={x} value={x}/>)}</datalist></label>
      {society&&<label><span>Flats joining</span><input type="number" min={0} value={c.flats??''} onChange={e=>setData(x=>{x.customer.flats=e.target.value===''?null:Math.max(0,Math.floor(Number(e.target.value)))})}/></label>}
     </div>
    </div>

    <div className="qbCard">
     <h3>System size</h3>
     <div className="qbRow3">
      <label><span>Panel watt (Wp)</span><input type="number" min={100} max={800} value={s.panelWp||''} onChange={e=>setPanels({panelWp:num(e.target.value)})}/></label>
      <label><span>Number of panels</span><input type="number" min={1} max={40} value={s.panelCount||''} onChange={e=>setPanels({panelCount:Math.floor(num(e.target.value))})}/></label>
      <label><span>Watt shown on quote <em>(optional)</em></span><input value={s.panelWpLabel||''} onChange={e=>setData(x=>{x.system.panelWpLabel=e.target.value||undefined})} placeholder="e.g. 720–725"/></label>
     </div>
     <div className="qbQuick">{[[545,4],[545,3],[545,2],[725,3],[720,2],[620,2],[590,4]].map(([w,n])=><button type="button" key={`${w}-${n}`} className={s.panelWp===w&&s.panelCount===n?'on':''} onClick={()=>setPanels({panelWp:w,panelCount:n,panelWpLabel:undefined})}>{n} × {w} = {systemKwp(w,n)} kW</button>)}</div>
     <div className="qbRow3">
      <label><span>Inverter (kW)</span><input type="number" min={1} max={20} step={0.5} value={s.inverterKw||''} onChange={e=>setData(x=>{x.system.inverterKw=num(e.target.value)})}/></label>
      <label><span>Phase</span><select value={s.phase} onChange={e=>setData(x=>{x.system.phase=e.target.value as any})}><option value="single">Single-phase</option><option value="three">Three-phase</option></select></label>
      <label><span>Inverter makes</span><input value={s.inverterMakes} onChange={e=>setData(x=>{x.system.inverterMakes=e.target.value})}/></label>
     </div>
     <span className="qbLabel">Panel brands the customer can choose</span>
     <div className="qbChips">
      {[...new Set([...PANEL_BRANDS,...s.brands])].map(b=><button type="button" key={b} className={s.brands.includes(b)?'on':''} aria-pressed={s.brands.includes(b)} onClick={()=>setData(x=>{x.system.brands=x.system.brands.includes(b)?x.system.brands.filter(y=>y!==b):[...x.system.brands,b].slice(0,8)})}>{b}</button>)}
      <span className="qbAddBrand"><input value={newBrand} onChange={e=>setNewBrand(e.target.value)} placeholder="Other brand" onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(newBrand.trim()){setData(x=>{x.system.brands=[...new Set([...x.system.brands,newBrand.trim()])].slice(0,8)});setNewBrand('')}}}}/></span>
     </div>
    </div>

    <div className="qbCard">
     <h3>Price & subsidy</h3>
     <div className="qbRow2">
      <label><span>{society?'Price per flat (incl. GST)':'System price (incl. GST)'}</span><input type="number" min={0} step={100} value={p.price||''} onChange={e=>setData(x=>{x.pricing.price=num(e.target.value)})}/></label>
      <div className="qbPriceHelp"><button type="button" className="adminBtn ghost" onClick={()=>setData(x=>{x.pricing.price=f.benchmark})}>Use benchmark {inr(f.benchmark)}</button><span>{f.kwp>0?`${inr(Math.round(f.price/f.kwp))} per kW`:''}</span></div>
     </div>
     <p className="qbHint">Subsidy is worked out automatically: central {inr(centralSubsidy(f.kwp))} ({f.kwpLabel} kW) + Gujarat top-up {inr(f.state)}{f.stateApplies?'':' (only up to 2.18 kWp)'}.</p>
     <label className="campCheck"><input type="checkbox" checked={advanced} onChange={e=>{setAdvanced(e.target.checked);if(!e.target.checked)setData(x=>{x.pricing.benchmark=null;x.pricing.central=null;x.pricing.state=null})}}/>Change the subsidy figures by hand (if the government changes a rate)</label>
     {advanced&&<div className="qbRow3">
      <label><span>MNRE benchmark</span><input type="number" value={p.benchmark??''} placeholder={String(benchmarkCost(f.kwp))} onChange={e=>setData(x=>{x.pricing.benchmark=optNum(e.target.value)})}/></label>
      <label><span>Central subsidy</span><input type="number" value={p.central??''} placeholder={String(centralSubsidy(f.kwp))} onChange={e=>setData(x=>{x.pricing.central=optNum(e.target.value)})}/></label>
      <label><span>Gujarat top-up</span><input type="number" value={p.state??''} placeholder="auto" onChange={e=>setData(x=>{x.pricing.state=optNum(e.target.value)})}/></label>
     </div>}
    </div>

    <div className="qbCard">
     <h3>Dates & terms</h3>
     <div className="qbRow3">
      <label><span>Quotation date</span><input type="date" value={draft.quote_date} onChange={e=>set(x=>{const days=Math.max(0,validDays);x.quote_date=e.target.value;x.valid_until=addDays(e.target.value,days)})}/></label>
      <label><span>Valid for (days)</span><input type="number" min={1} max={120} value={validDays} onChange={e=>set(x=>{x.data.terms.validDays=Math.max(1,num(e.target.value));x.valid_until=addDays(x.quote_date,Math.max(1,num(e.target.value)))})}/></label>
      <label><span>Valid until</span><input type="date" value={draft.valid_until} min={draft.quote_date} onChange={e=>set(x=>{x.valid_until=e.target.value})}/></label>
     </div>
     <div className="qbRow3">
      <label><span>Installation within (working days)</span><input type="number" min={1} max={120} value={t.installDays} onChange={e=>setData(x=>{x.terms.installDays=num(e.target.value)})}/></label>
      <label><span>AC cable included (m)</span><input type="number" min={0} max={200} value={t.acCableM} onChange={e=>setData(x=>{x.terms.acCableM=num(e.target.value)})}/></label>
      <label><span>Status</span><select value={draft.status} onChange={e=>set(x=>{x.status=e.target.value as QuoteStatus})}>{QUOTE_STATUSES.map(x=><option key={x.key} value={x.key}>{x.label}</option>)}</select></label>
     </div>
     <div className="qbRow3">
      <label><span>Units per kWp per day</span><input type="number" step={0.1} min={2} max={6} value={t.yieldPerKw} onChange={e=>setData(x=>{x.terms.yieldPerKw=num(e.target.value)})}/></label>
      <label><span>Electricity rate (₹/unit)</span><input type="number" step={0.5} min={1} max={20} value={t.unitRate} onChange={e=>setData(x=>{x.terms.unitRate=num(e.target.value)})}/></label>
      <label><span>Main language</span><select value={draft.lang} onChange={e=>{set(x=>{x.lang=e.target.value as QuoteLang});setLang(e.target.value as QuoteLang)}}><option value="en">English</option><option value="gu">ગુજરાતી (Gujarati)</option></select></label>
     </div>
     {village&&<>
      <label className="campCheck"><input type="checkbox" checked={t.villageOffer} onChange={e=>setData(x=>{x.terms.villageOffer=e.target.checked})}/>Include the village street-light offer</label>
      {t.villageOffer&&<div className="qbRow2">
       <label><span>Homes needed in one village</span><input type="number" min={1} value={t.offerHomes} onChange={e=>setData(x=>{x.terms.offerHomes=Math.max(1,num(e.target.value))})}/></label>
       <label><span>Free street lights</span><input type="number" min={1} value={t.offerLights} onChange={e=>setData(x=>{x.terms.offerLights=Math.max(1,num(e.target.value))})}/></label>
      </div>}
     </>}
    </div>

    <div className="qbCard">
     <h3>Signed by</h3>
     <div className="qbRow2">
      <label><span>Name</span><input value={d.signatory.name} onChange={e=>setData(x=>{x.signatory.name=e.target.value})}/></label>
      <label><span>Name in Gujarati</span><input lang="gu" value={d.signatory.nameGu} onChange={e=>setData(x=>{x.signatory.nameGu=e.target.value})}/></label>
     </div>
     <div className="qbRow2">
      <label><span>Designation</span><input value={d.signatory.designation} onChange={e=>setData(x=>{x.signatory.designation=e.target.value})}/></label>
      <label><span>Designation in Gujarati</span><input lang="gu" value={d.signatory.designationGu} onChange={e=>setData(x=>{x.signatory.designationGu=e.target.value})}/></label>
     </div>
     <label><span>Extra note on the acceptance page <em>(optional, printed as written)</em></span><textarea rows={2} value={d.notes||''} onChange={e=>setData(x=>{x.notes=e.target.value})}/></label>
    </div>
    </fieldset>
   </form>

   <Preview draft={draft} lang={lang} setLang={setLang}/>
  </div>
 </div>
}

function Preview({draft,lang,setLang}:{draft:Draft;lang:QuoteLang;setLang:(l:QuoteLang)=>void}){
 const box=useRef<HTMLDivElement>(null),[scale,setScale]=useState(0.6)
 useEffect(()=>{
  const el=box.current;if(!el)return
  const fit=()=>setScale(Math.max(0.3,Math.min(1,(el.clientWidth-28)/794)))
  fit();const ro=new ResizeObserver(fit);ro.observe(el);return()=>ro.disconnect()
 },[])
 const pages=draft.template==='society'?6:7
 return <div className="qbPreview">
  <div className="qbPreviewBar">
   <span><Languages size={16}/>Preview</span>
   <div className="qbSeg small" role="radiogroup" aria-label="Preview language">
    <button type="button" role="radio" aria-checked={lang==='en'} className={lang==='en'?'on':''} onClick={()=>setLang('en')}>English</button>
    <button type="button" role="radio" aria-checked={lang==='gu'} className={lang==='gu'?'on':''} onClick={()=>setLang('gu')}>ગુજરાતી</button>
   </div>
  </div>
  <div className="quotePreviewViewport" ref={box}>
   <div className="quotePreviewFrame" style={{height:`calc((${pages} * 305mm - 8mm) * ${scale})`,width:`calc(210mm * ${scale})`}}>
    <div className="quotePreviewScale" style={{transform:`scale(${scale})`,width:'210mm'}}>
     <QuotationDocument record={{...draft,quote_no:draft.quote_no||'NIS/RTS/— (new)'}} lang={lang}/>
    </div>
   </div>
  </div>
  <p className="qbHint"><Send size={13}/> “PDF” opens the print window: choose <b>Save as PDF</b> (on phones: Share → Save to Files / WhatsApp).</p>
 </div>
}
