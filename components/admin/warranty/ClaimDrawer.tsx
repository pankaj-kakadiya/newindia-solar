'use client'

import {useEffect,useMemo,useState} from 'react'
import {Camera,CheckCircle2,ClipboardList,Download,Factory,FileText,MessageCircle,Package,Phone,Save,Send,Star,Trash2,Truck,User,Wrench,X} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {COVERAGE,ISSUES,PRIORITIES,PRODUCTS,SOURCES,STATUSES,WARRANTY_TYPES,customerUpdateText,isMobile,issueLabel,normalizeMobile10,product,slaText,statusOf,isOverdue} from '../../../lib/warranty'
import {GujaratPlaceSelects} from '../campaign/LeadEntryFields'

type Can=(a:'create'|'edit'|'delete'|'export')=>boolean
type Staff={id:string;full_name:string|null}
const dt=(v?:string|null)=>v?new Date(v).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—'
const toLocal=(v?:string|null)=>v?new Date(new Date(v).getTime()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16):''
const age=(d?:string|null)=>{if(!d)return '';const y=(Date.now()-Date.parse(d))/(365.25*864e5);return y<1?`${Math.max(0,Math.round(y*12))} months ago`:`${y.toFixed(1)} years ago`}
export const blankClaim=()=>({id:'',customer_name:'',mobile:'',alt_mobile:'',email:'',customer_type:'home',address:'',village:'',taluka:'',district:'',pincode:'',product_type:'inverter',warranty_type:'not_sure',brand:'',model:'',serial_no:'',invoice_no:'',order_ref:'',purchased_from:'newindia',installed_on:'',issue_category:'',description:'',priority:'normal',status:'acknowledged',source:'phone',assigned_to:'',coverage:'pending'})
const EVENT:Record<string,string>={created:'Claim created',status:'Status',note:'Internal note',customer_update:'Update to customer',customer_message:'Customer message',visit:'Visit booked',assignment:'Owner',file:'File',feedback:'Customer rating',reopened:'Reopened by customer',manufacturer:'Manufacturer'}

export default function ClaimDrawer({claim:initial,staff,me,can,onClose,onSaved,setErr,flash}:{claim:any;staff:Staff[];me:string|null;can:Can;onClose:()=>void;onSaved:(id?:string)=>Promise<void>|void;setErr:(m:string)=>void;flash:(m:string)=>void}){
 const isNew=!initial.id
 const [c,setC]=useState<any>(initial),[busy,setBusy]=useState(false),[events,setEvents]=useState<any[]>([]),[files,setFiles]=useState<any[]>([]),[thumbs,setThumbs]=useState<Record<string,string>>({})
 const [note,setNote]=useState(''),[toCustomer,setToCustomer]=useState(true),[lead,setLead]=useState<any>(null)
 const ro=isNew?!can('create'):!can('edit')
 const set=(k:string,v:any)=>setC((x:any)=>({...x,[k]:v}))
 const staffName=(id?:string|null)=>staff.find(s=>s.id===id)?.full_name||''
 useEffect(()=>{setC({...initial,visit_at:toLocal(initial.visit_at)})},[initial])
 useEffect(()=>{if(!initial.id)return;void loadSide()},[initial.id])// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>()=>Object.values(thumbs).forEach(u=>URL.revokeObjectURL(u)),[])// eslint-disable-line react-hooks/exhaustive-deps

 async function loadSide(){
  const [e,f]=await Promise.all([
   supabase.from('warranty_claim_events').select('*').eq('claim_id',initial.id).order('created_at',{ascending:false}),
   supabase.from('warranty_claim_files').select('*').eq('claim_id',initial.id).order('created_at'),
  ])
  setEvents(e.data||[]);setFiles(f.data||[])
  for(const x of f.data||[])if(String(x.mime||'').startsWith('image/')&&!thumbs[x.id]){const {data}=await supabase.storage.from('warranty-files').download(x.path);if(data)setThumbs(t=>({...t,[x.id]:URL.createObjectURL(data)}))}
  if(initial.lead_id){const {data}=await supabase.from('campaign_leads').select('id,full_name,stage,system_kw,village,portal_application_no').eq('id',initial.lead_id).maybeSingle();setLead(data||null)}
 }

 async function save(extra:Record<string,any>={},label='Claim saved.'){
  const d={...c,...extra}
  if(d.customer_name.trim().length<2){setErr('Enter the customer name.');return false}
  const m=normalizeMobile10(d.mobile||'');if(!isMobile(m)){setErr('Enter a valid 10-digit mobile.');return false}
  if(String(d.description||'').trim().length<5){setErr('Describe the problem (at least a few words).');return false}
  const nul=(v:any)=>{const t=String(v??'').trim();return t?t:null}
  const payload:any={customer_name:d.customer_name.trim(),mobile:m,alt_mobile:isMobile(normalizeMobile10(d.alt_mobile||''))?normalizeMobile10(d.alt_mobile):null,email:nul(d.email),customer_type:d.customer_type||'home',address:nul(d.address),village:nul(d.village),taluka:nul(d.taluka),district:nul(d.district),pincode:/^[1-9]\d{5}$/.test(d.pincode||'')?d.pincode:null,
   product_type:d.product_type,warranty_type:d.warranty_type||'not_sure',brand:nul(d.brand),model:nul(d.model),serial_no:nul(d.serial_no),invoice_no:nul(d.invoice_no),order_ref:nul(d.order_ref),purchased_from:d.purchased_from||'newindia',installed_on:nul(d.installed_on),
   issue_category:d.issue_category||'other',issue_title:d.issue_category?issueLabel(d.issue_category).en:null,description:String(d.description).trim(),status:d.status,priority:d.priority,assigned_to:d.assigned_to||null,source:d.source||'staff',
   visit_at:d.visit_at?new Date(d.visit_at).toISOString():null,visit_technician:nul(d.visit_technician),coverage:d.coverage||'pending',diagnosis:nul(d.diagnosis),manufacturer_name:nul(d.manufacturer_name),manufacturer_ticket:nul(d.manufacturer_ticket),manufacturer_status:nul(d.manufacturer_status),resolution:nul(d.resolution),replacement_serial:nul(d.replacement_serial),customer_charge:Number(d.customer_charge)||0,internal_notes:nul(d.internal_notes)}
  setBusy(true)
  let res
  if(isNew){
   payload.consent=true
   res=await supabase.from('warranty_claims').insert(payload).select().single()
   if(!res.error)await supabase.from('warranty_claim_events').insert({claim_id:res.data.id,event_type:'created',message:`Entered by staff (${SOURCES[payload.source]||payload.source})`,customer_visible:true,actor:'staff'})
  }else res=await supabase.from('warranty_claims').update(payload).eq('id',c.id).select().single()
  setBusy(false)
  if(res.error){setErr(res.error.message);return false}
  flash(isNew?`Claim ${res.data.claim_no} created.`:label)
  await onSaved(res.data.id)
  return true
 }

 async function addNote(){
  const t=note.trim();if(!t)return
  setBusy(true)
  const {error}=await supabase.from('warranty_claim_events').insert({claim_id:c.id,event_type:toCustomer?'customer_update':'note',message:t,customer_visible:toCustomer,actor:'staff'})
  setBusy(false)
  if(error){setErr(error.message);return}
  setNote('');flash(toCustomer?'Update saved. The customer sees it on the tracking page.':'Note saved.');void loadSide()
 }
 async function upload(list:FileList|null){
  if(!list||!c.id)return
  setBusy(true);let n=0
  for(const f of Array.from(list).slice(0,10)){
   const path=`claims/${c.id}/${Date.now()}-${f.name.replace(/[^\w.\-]+/g,'_').slice(-60)}`
   const up=await supabase.storage.from('warranty-files').upload(path,f,{contentType:f.type||undefined})
   if(up.error){setErr(up.error.message);continue}
   const kind=f.type.startsWith('video/')?'video':f.type==='application/pdf'?'report':'photo'
   const {error}=await supabase.from('warranty_claim_files').insert({claim_id:c.id,path,file_name:f.name,mime:f.type,size_bytes:f.size,kind,from_customer:false})
   if(error)setErr(error.message);else n++
  }
  setBusy(false);if(n)flash(`${n} file${n===1?'':'s'} added.`);void loadSide()
 }
 async function download(x:any){const {data,error}=await supabase.storage.from('warranty-files').download(x.path);if(error||!data){setErr(error?.message||'Could not download.');return}const u=URL.createObjectURL(data);const a=document.createElement('a');a.href=u;a.download=x.file_name||x.path.split('/').pop();a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
 async function removeFile(x:any){if(!confirm(`Delete ${x.file_name||'this file'}?`))return;await supabase.storage.from('warranty-files').remove([x.path]);const {error}=await supabase.from('warranty_claim_files').delete().eq('id',x.id);if(error){setErr(error.message);return}void loadSide()}

 const p=product(c.product_type),st=statusOf(c.status)
 const wa=useMemo(()=>{const m=normalizeMobile10(c.mobile||'');return isMobile(m)?`https://wa.me/91${m}?text=${encodeURIComponent(customerUpdateText({...c,visit_at:c.visit_at?new Date(c.visit_at).toISOString():null}))}`:null},[c])
 const rateWa=useMemo(()=>{const m=normalizeMobile10(c.mobile||'');return isMobile(m)?`https://wa.me/91${m}?text=${encodeURIComponent(`નમસ્તે ${String(c.customer_name||'').split(' ')[0]} 🙏\nતમારો દાવો ${c.claim_no} ઉકેલાઈ ગયો છે. અમારી સર્વિસને 1 મિનિટમાં રેટિંગ આપશો?\nhttps://newindiasolar.com/warranty?claim=${c.claim_no}`)}`:null},[c])

 return <div className="adminDrawerBackdrop" onClick={onClose}><aside className="rfqDrawer wcDrawer" role="dialog" aria-label={isNew?'New warranty claim':`Claim ${c.claim_no}`} onClick={e=>e.stopPropagation()}>
  <div className="rfqDrawerHead"><div><span className="adminEyebrow">{isNew?'NEW CLAIM':`CLAIM ${c.claim_no}`}</span><h2>{isNew?'Warranty / service claim':c.customer_name}</h2><p>{isNew?'For a claim received by phone, WhatsApp, visit or email.':<>{p.en} · {issueLabel(c.issue_category).en} · <span className={`wcStatus s-${c.status}`}>{st.en}</span>{isOverdue(initial)&&<b className="wcLate"> · {slaText(initial)}</b>}</>}</p></div><button className="iconBtn" onClick={onClose} aria-label="Close"><X size={19}/></button></div>

  <div className="rfqDrawerActions">
   {!ro&&<button className="adminBtn" onClick={()=>save()} disabled={busy}><Save size={16}/>{busy?'Saving…':isNew?'Create claim':'Save'}</button>}
   {!isNew&&!ro&&c.status==='new'&&<button className="adminBtn ghost" disabled={busy} onClick={()=>save({status:'acknowledged',assigned_to:c.assigned_to||me},'Acknowledged.')}><CheckCircle2 size={16}/>Acknowledge &amp; take</button>}
   {!isNew&&!ro&&!['resolved','closed','rejected','cancelled'].includes(c.status)&&<button className="adminBtn ghost" disabled={busy} onClick={()=>{if(!String(c.resolution||'').trim()){setErr('Write the resolution first (Service work → Resolution).');return}void save({status:'resolved'},'Marked resolved. Ask the customer to rate.')}}><CheckCircle2 size={16}/>Mark resolved</button>}
   {c.mobile&&isMobile(normalizeMobile10(c.mobile))&&<a className="adminBtn ghost" href={`tel:+91${normalizeMobile10(c.mobile)}`}><Phone size={16}/>Call</a>}
   {!isNew&&wa&&<a className="adminBtn ghost" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={16}/>WhatsApp status</a>}
   {!isNew&&rateWa&&['resolved','closed'].includes(c.status)&&!c.rating&&<a className="adminBtn ghost" href={rateWa} target="_blank" rel="noreferrer"><Star size={16}/>Ask for rating</a>}
  </div>

  <div className="rfqDrawerGrid">
   <section className="rfqDrawerSection"><h3><ClipboardList size={16}/>Status &amp; owner</h3><div className="rfqFormGrid">
    <label><span>Status</span><select disabled={ro} value={c.status} onChange={e=>set('status',e.target.value)}>{STATUSES.map(s=><option key={s.key} value={s.key}>{s.en}</option>)}</select></label>
    <label><span>Priority</span><select disabled={ro} value={c.priority} onChange={e=>set('priority',e.target.value)}>{PRIORITIES.map(x=><option key={x.key} value={x.key}>{x.en} ({x.hours} h)</option>)}</select></label>
    <label><span>Owner</span><select disabled={ro} value={c.assigned_to||''} onChange={e=>set('assigned_to',e.target.value)}><option value="">Unassigned</option>{staff.map(s=><option key={s.id} value={s.id}>{s.full_name||'Staff'}{s.id===me?' (me)':''}</option>)}</select></label>
    <label><span>Source</span><select disabled={ro||!isNew} value={c.source||'website'} onChange={e=>set('source',e.target.value)}>{Object.entries(SOURCES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    {!isNew&&<p className="wcMeta">Created {dt(c.created_at)} · first response {c.first_response_at?dt(c.first_response_at):'not yet'} · target {dt(c.sla_due)}{c.reopen_count?` · reopened ${c.reopen_count}×`:''}{c.rating?<> · rated <b>{'★'.repeat(c.rating)}</b>{c.feedback?` “${c.feedback}”`:''}</>:''}</p>}
   </div></section>

   <section className="rfqDrawerSection"><h3><User size={16}/>Customer</h3><div className="rfqFormGrid">
    <label><span>Name *</span><input disabled={ro} value={c.customer_name} onChange={e=>set('customer_name',e.target.value)}/></label>
    <label><span>Mobile *</span><input disabled={ro} inputMode="numeric" maxLength={10} value={c.mobile} onChange={e=>set('mobile',normalizeMobile10(e.target.value))}/></label>
    <label><span>Other number</span><input disabled={ro} inputMode="numeric" maxLength={10} value={c.alt_mobile||''} onChange={e=>set('alt_mobile',normalizeMobile10(e.target.value))}/></label>
    <label><span>Customer type</span><select disabled={ro} value={c.customer_type||'home'} onChange={e=>set('customer_type',e.target.value)}><option value="home">Home</option><option value="farm">Farm</option><option value="society">Society</option><option value="business">Business</option><option value="dealer">Dealer / installer</option><option value="other">Other</option></select></label>
    <GujaratPlaceSelects disabled={ro} value={{district:c.district||'',taluka:c.taluka||'',village:c.village||''}} onChange={pl=>setC((x:any)=>({...x,...pl}))}/>
    <label><span>Address / landmark</span><input disabled={ro} value={c.address||''} onChange={e=>set('address',e.target.value)}/></label>
    <label><span>Pincode</span><input disabled={ro} inputMode="numeric" maxLength={6} value={c.pincode||''} onChange={e=>set('pincode',e.target.value.replace(/\D/g,''))}/></label>
    <label><span>Email</span><input disabled={ro} type="email" value={c.email||''} onChange={e=>set('email',e.target.value)}/></label>
    {lead&&<p className="wcMeta">Surya Ghar household: <b>{lead.full_name}</b> · {lead.village} · {lead.system_kw?`${lead.system_kw} kW · `:''}stage {lead.stage}{lead.portal_application_no?` · ${lead.portal_application_no}`:''}</p>}
   </div></section>

   <section className="rfqDrawerSection"><h3><Package size={16}/>Product &amp; problem</h3><div className="rfqFormGrid">
    <label><span>Product</span><select disabled={ro} value={c.product_type} onChange={e=>set('product_type',e.target.value)}>{PRODUCTS.map(x=><option key={x.key} value={x.key}>{x.en}</option>)}</select></label>
    <label><span>Problem</span><select disabled={ro} value={c.issue_category||''} onChange={e=>set('issue_category',e.target.value)}><option value="">Choose…</option>{[...new Set([...p.issues,...Object.keys(ISSUES)])].map(k=><option key={k} value={k}>{issueLabel(k).en}{ISSUES[k]?.urgent?' ⚡':''}</option>)}</select></label>
    <label><span>Warranty type</span><select disabled={ro} value={c.warranty_type||'not_sure'} onChange={e=>set('warranty_type',e.target.value)}>{WARRANTY_TYPES.map(w=><option key={w.key} value={w.key}>{w.en}</option>)}</select></label>
    <label><span>Bought from</span><select disabled={ro} value={c.purchased_from||'newindia'} onChange={e=>set('purchased_from',e.target.value)}><option value="newindia">NewIndia Solar</option><option value="surya_ghar">Surya Ghar camp</option><option value="dealer">Dealer</option><option value="other">Other</option></select></label>
    <label><span>Brand</span><input disabled={ro} value={c.brand||''} onChange={e=>set('brand',e.target.value)}/></label>
    <label><span>Model</span><input disabled={ro} value={c.model||''} onChange={e=>set('model',e.target.value)}/></label>
    <label><span>Serial no.</span><input disabled={ro} value={c.serial_no||''} onChange={e=>set('serial_no',e.target.value)}/></label>
    <label><span>Installed / bought on</span><input disabled={ro} type="date" value={c.installed_on||''} onChange={e=>set('installed_on',e.target.value)}/>{c.installed_on&&<small className="campHint">{age(c.installed_on)} · {p.cover.en}</small>}</label>
    <label><span>Invoice no.</span><input disabled={ro} value={c.invoice_no||''} onChange={e=>set('invoice_no',e.target.value)}/></label>
    <label><span>Order ref.</span><input disabled={ro} value={c.order_ref||''} onChange={e=>set('order_ref',e.target.value)}/></label>
    <label className="wcFull"><span>Problem description *</span><textarea disabled={ro} rows={3} value={c.description||''} onChange={e=>set('description',e.target.value)}/></label>
    {!isNew&&(c.preferred_visit||c.preferred_time)&&<p className="wcMeta">Customer prefers: {c.preferred_visit||'any day'} · {c.preferred_time||'any time'}</p>}
   </div></section>

   {!isNew&&<section className="rfqDrawerSection"><h3><Camera size={16}/>Photos &amp; files ({files.length})</h3>
    <div className="wcFiles">{files.map(x=><figure key={x.id}>{thumbs[x.id]?<img src={thumbs[x.id]} alt={x.file_name||''}/>:<div className="wcFileIcon"><FileText size={22}/></div>}<figcaption><span>{x.file_name||x.kind}</span><small>{x.from_customer?'From customer':'Staff'} · {x.kind}</small></figcaption><div><button className="iconBtn" onClick={()=>download(x)} aria-label="Download"><Download size={15}/></button>{can('edit')&&<button className="iconBtn" onClick={()=>removeFile(x)} aria-label="Delete file"><Trash2 size={15}/></button>}</div></figure>)}
     {!files.length&&<p className="muted">No files yet.</p>}</div>
    {!ro&&<label className="adminBtn ghost wcUpload"><Camera size={16}/>Add photos / report<input hidden type="file" multiple accept="image/*,video/*,application/pdf" onChange={e=>{upload(e.target.files);e.target.value=''}}/></label>}
   </section>}

   <section className="rfqDrawerSection"><h3><Wrench size={16}/>Service work</h3><div className="rfqFormGrid">
    <label><span>Visit date &amp; time</span><input disabled={ro} type="datetime-local" value={c.visit_at||''} onChange={e=>set('visit_at',e.target.value)}/></label>
    <label><span>Technician</span><input disabled={ro} value={c.visit_technician||''} onChange={e=>set('visit_technician',e.target.value)} placeholder="Name / team"/></label>
    <label><span>Warranty coverage</span><select disabled={ro} value={c.coverage||'pending'} onChange={e=>set('coverage',e.target.value)}>{Object.entries(COVERAGE).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label><span>Charge to customer (₹)</span><input disabled={ro} type="number" min={0} value={c.customer_charge??0} onChange={e=>set('customer_charge',e.target.value)}/></label>
    <label className="wcFull"><span>Diagnosis (what the technician found)</span><textarea disabled={ro} rows={2} value={c.diagnosis||''} onChange={e=>set('diagnosis',e.target.value)}/></label>
   </div></section>

   <section className="rfqDrawerSection"><h3><Factory size={16}/>Manufacturer claim</h3><div className="rfqFormGrid">
    <label><span>Manufacturer</span><input disabled={ro} value={c.manufacturer_name||c.brand||''} onChange={e=>set('manufacturer_name',e.target.value)}/></label>
    <label><span>Their ticket / RMA no.</span><input disabled={ro} value={c.manufacturer_ticket||''} onChange={e=>set('manufacturer_ticket',e.target.value)}/></label>
    <label className="wcFull"><span>Manufacturer status</span><input disabled={ro} value={c.manufacturer_status||''} onChange={e=>set('manufacturer_status',e.target.value)} placeholder="e.g. Approved, replacement dispatched 12 Dec"/></label>
    <label><span>Replacement serial no.</span><input disabled={ro} value={c.replacement_serial||''} onChange={e=>set('replacement_serial',e.target.value)}/></label>
   </div></section>

   <section className="rfqDrawerSection"><h3><CheckCircle2 size={16}/>Resolution</h3><div className="rfqFormGrid">
    <label className="wcFull"><span>Resolution (the customer sees this once resolved)</span><textarea disabled={ro} rows={2} value={c.resolution||''} onChange={e=>set('resolution',e.target.value)} placeholder="e.g. Inverter replaced under warranty, system tested, 4.2 units generated by 2 pm"/></label>
    <label className="wcFull"><span>Internal notes (staff only)</span><textarea disabled={ro} rows={2} value={c.internal_notes||''} onChange={e=>set('internal_notes',e.target.value)}/></label>
   </div></section>

   {!isNew&&<section className="rfqDrawerSection"><h3><Truck size={16}/>Timeline</h3>
    {can('edit')&&<div className="wcNote"><textarea rows={2} value={note} onChange={e=>setNote(e.target.value)} placeholder={toCustomer?'Update for the customer, e.g. “Technician will reach between 11 and 1 tomorrow.”':'Internal note'}/><div><label className="campCheck"><input type="checkbox" checked={toCustomer} onChange={e=>setToCustomer(e.target.checked)}/>Show to customer</label><button className="adminBtn ghost" disabled={busy||!note.trim()} onClick={addNote}><Send size={15}/>Add</button>{toCustomer&&note.trim()&&isMobile(normalizeMobile10(c.mobile))&&<a className="adminBtn ghost" href={`https://wa.me/91${normalizeMobile10(c.mobile)}?text=${encodeURIComponent(`દાવો ${c.claim_no}: ${note.trim()}`)}`} target="_blank" rel="noreferrer"><MessageCircle size={15}/>Also WhatsApp</a>}</div></div>}
    <ul className="wcTimeline">{events.map(e=><li key={e.id} className={e.actor==='customer'?'cust':e.customer_visible?'vis':''}><time>{dt(e.created_at)}</time><b>{EVENT[e.event_type]||e.event_type}{e.event_type==='status'?`: ${statusOf(e.from_status).en} → ${statusOf(e.to_status).en}`:''}{e.event_type==='assignment'?`: ${e.message||'unassigned'}`:''}</b>{e.message&&e.event_type!=='assignment'&&<p>{e.message}</p>}<small>{e.actor==='customer'?'Customer':e.created_by?staffName(e.created_by)||'Staff':'System'}{e.customer_visible&&e.actor!=='customer'?' · visible to customer':''}</small></li>)}
     {!events.length&&<li className="muted">No activity yet.</li>}</ul>
   </section>}
  </div>
 </aside></div>
}
