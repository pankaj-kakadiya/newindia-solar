'use client'

import {FormEvent,useMemo,useState} from 'react'
import {ArrowLeft,CheckCircle2,Loader2,Plus,Tent,UserPlus} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {calcSuryaGharSubsidy,normalizeMobile} from '../../../lib/surya-ghar-campaign'
import {docSummary} from '../../../lib/campaign-documents'
import LeadDocuments,{type LeadDoc} from './LeadDocuments'
import {GujaratPlaceSelects,LeadSourceFields,SystemSizeField} from './LeadEntryFields'
import {parseKw,saveLeadCompat} from '../../../lib/campaign-lead-entry'
import type {VillageRow} from '../../../lib/gujarat-places'
import s from './campaign-workspace.module.css'

type Can=(a:'create'|'edit'|'delete'|'export')=>boolean
const placeOf=(camp?:any)=>({district:camp?.district||'',taluka:camp?.taluka||'',village:camp?.village||''})
// A new household keeps the place and source of the one before it (same camp, usually same village).
const blank=(camp?:any,prev?:any)=>({full_name:'',mobile:'',consumer_number:'',category:'general',system_kw:prev?.system_kw||'2.18',loan_needed:false,...(prev?{district:prev.district,taluka:prev.taluka,village:prev.village,lead_source:prev.lead_source,lead_source_detail:prev.lead_source_detail}:{...placeOf(camp),lead_source:'village_camp',lead_source_detail:''}),typedVillage:false})
const todayIso=()=>new Date(Date.now()+5.5*3600_000).toISOString().slice(0,10)

type Props={camps:any[];leads:any[];villages?:VillageRow[];addVillage?:(district:string,taluka:string,village:string)=>Promise<void>|void;docs:Map<string,{lead_id:string;doc_type:string;status:string|null}[]>;me:string|null;can:Can;seesAll:boolean;staffName:(id:string)=>string
 reload:()=>Promise<void>|void;setErr:(m:string)=>void;flash:(m:string)=>void;openLead:(l:any)=>void}

/** Camp-day registration on a phone: pick the camp, add a household in seconds, photograph its documents, next. */
export default function CampDayMode({camps,leads,villages=[],addVillage,docs,me,can,seesAll,staffName,reload,setErr,flash,openLead}:Props){
 const usable=useMemo(()=>[...camps].filter(c=>c.status!=='cancelled').sort((a,b)=>{const t=todayIso();const score=(c:any)=>c.camp_date===t?0:c.status==='completed'?2:1;return score(a)-score(b)||String(b.camp_date||'').localeCompare(String(a.camp_date||''))}),[camps])
 const [campId,setCampId]=useState<string>(usable[0]?.id||'')
 const camp=camps.find(c=>c.id===campId)
 const [d,setD]=useState(()=>blank(usable[0])),[busy,setBusy]=useState(false),[current,setCurrent]=useState<any>(null),[warn,setWarn]=useState('')
 const atCamp=useMemo(()=>leads.filter(l=>l.camp_id===campId).sort((a,b)=>b.created_at.localeCompare(a.created_at)),[leads,campId])
 const kwNow=parseKw(d.system_kw)
 const sub=calcSuryaGharSubsidy(kwNow||0,d.category as any)
 const set=(k:string,v:any)=>setD(x=>({...x,[k]:v}))

 async function save(e:FormEvent){
  e.preventDefault();setWarn('')
  const mobile=normalizeMobile(d.mobile)
  if(d.full_name.trim().length<2){setErr('Write the household name.');return}
  if(!mobile){setErr('Mobile must be a valid 10-digit number.');return}
  if(!camp){setErr('Choose the camp first.');return}
  if(!d.district||!d.village.trim()){setErr('Choose the district, taluka and village.');return}
  const kw=parseKw(d.system_kw)
  if(!kw){setErr('Choose the system size, or write a size between 0.5 and 10 kW.');return}
  if(!d.lead_source){setErr('Choose where this lead came from.');return}
  const dup=leads.find(l=>l.mobile===mobile)
  if(dup&&!confirm(`${dup.full_name} (${dup.village||''}) already has this mobile number. Add another household anyway?`))return
  setBusy(true)
  const row={full_name:d.full_name.trim(),mobile,consumer_number:d.consumer_number.trim()||null,category:d.category,system_kw:kw,village:d.village.trim(),taluka:d.taluka||null,district:d.district,camp_id:camp.id,lead_source:d.lead_source,lead_source_detail:d.lead_source_detail.trim()||null,stage:'lead',assigned_to:me,loan_needed:d.loan_needed,notes:null}
  const {data,error}=await saveLeadCompat(row,p=>supabase.from('campaign_leads').insert(p).select().single())
  setBusy(false)
  if(error){setErr(/consumer_number/.test(error.message)?'This PGVCL consumer number is already registered with another household.':error.message);return}
  await supabase.from('campaign_lead_activities').insert({lead_id:data.id,activity_type:'visit',message:`Registered at camp ${camp.camp_code} (${camp.village})`,created_by:me})
  if(d.typedVillage)await addVillage?.(d.district,d.taluka,d.village.trim())
  setCurrent(data);setD(blank(camp,d));flash(`${data.full_name} added. Now photograph the documents.`);await reload()
 }

 if(!usable.length)return <section className="adminPanel campPanel"><h2><Tent size={18}/>Camp-day registration</h2><p className="muted">No camps yet. A camp planner or manager adds the camp in Village camps first; then register households here on the day.</p></section>

 return <div className={s.campDay}>
  <section className={`adminPanel ${s.campDayHead}`}>
   <label><span>Camp</span><select value={campId} onChange={e=>{setCampId(e.target.value);setCurrent(null);setD(blank(camps.find(c=>c.id===e.target.value)))}}>{usable.map(c=><option key={c.id} value={c.id}>{c.camp_code} · {c.village}{c.camp_date?` · ${new Date(c.camp_date).toLocaleDateString('en-IN',{day:'2-digit',month:'short'})}`:''}{c.camp_date===todayIso()?' (today)':''}</option>)}</select></label>
   <div className={s.campDayStats}><div><b>{atCamp.length}</b><span>registered</span></div><div><b>{atCamp.filter(l=>docSummary(l,docs.get(l.id)||[]).complete).length}</b><span>documents complete</span></div><div><b>{atCamp.filter(l=>l.created_by===me||l.assigned_to===me).length}</b><span>by you</span></div></div>
  </section>

  {current?<section className={`adminPanel ${s.campDayCard}`}>
   <div className={s.campDayCardHead}><button className="adminBtn ghost" onClick={()=>setCurrent(null)}><ArrowLeft size={15}/>New household</button><div><b>{current.full_name}</b><span>{current.mobile} · {current.village} · {current.system_kw} kW</span></div></div>
   <LeadDocuments leadId={current.id} lead={current} canUpload={can('create')||can('edit')} canVerify={seesAll&&can('edit')} canDeleteAny={seesAll} myId={me} staffName={staffName}
    log={(type,message)=>{void supabase.from('campaign_lead_activities').insert({lead_id:current.id,activity_type:type,message,created_by:me})}} setErr={setErr} flash={flash} onChanged={(_rows:LeadDoc[])=>{void reload()}}/>
   <div className={s.campDayNext}><button className="adminBtn" onClick={()=>setCurrent(null)}><UserPlus size={16}/>Next household</button><button className="adminBtn ghost" onClick={()=>openLead(current)}>Open full record</button></div>
  </section>:<form className={`adminPanel ${s.campDayCard}`} onSubmit={save}>
   <h2><UserPlus size={18}/>Register a household</h2>
   <div className={s.campDayGrid}>
    <label><span>Name *</span><input value={d.full_name} onChange={e=>set('full_name',e.target.value)} autoComplete="off" placeholder="As on the light bill"/></label>
    <label><span>Mobile (WhatsApp) *</span><input value={d.mobile} inputMode="numeric" maxLength={10} onChange={e=>set('mobile',e.target.value.replace(/\D/g,'').slice(-10))} placeholder="10 digits"/></label>
    <label><span>PGVCL consumer no.</span><input value={d.consumer_number} onChange={e=>set('consumer_number',e.target.value)} placeholder="From the light bill"/></label>
    <GujaratPlaceSelects required value={{district:d.district,taluka:d.taluka,village:d.village}} teamVillages={villages} onChange={(p,typed)=>setD(x=>({...x,...p,typedVillage:typed}))}/>
    <label><span>Category</span><select value={d.category} onChange={e=>set('category',e.target.value)}><option value="general">General (pays 10%)</option><option value="sc">SC (pays 5%)</option><option value="st">ST (pays 5%)</option></select></label>
    <SystemSizeField value={d.system_kw} onChange={v=>set('system_kw',v)}/>
    <LeadSourceFields required source={d.lead_source} detail={d.lead_source_detail} onChange={(src,det)=>setD(x=>({...x,lead_source:src,lead_source_detail:det}))}/>
   </div>
   {kwNow?<p className={sub.stateEligible?s.okNote:s.warnNote}>{kwNow} kW: household pays <b>₹{sub.householdPays.toLocaleString('en-IN')}</b>{sub.stateEligible?' (Abhiyan, with Gujarat top-up)':' (central subsidy only; final price after survey)'}</p>:null}
   <label className="campCheck"><input type="checkbox" checked={d.loan_needed} onChange={e=>set('loan_needed',e.target.checked)}/>Needs a bank loan</label>
   {warn&&<p className={s.warnNote}>{warn}</p>}
   <button className={`adminBtn ${s.bigBtn}`} disabled={busy||!can('create')}>{busy?<Loader2 size={18} className={s.spin}/>:<Plus size={18}/>}Save &amp; add documents</button>
  </form>}

  <section className="adminPanel campPanel"><h2>At this camp</h2>{atCamp.length?<ul className={s.campDayList}>{atCamp.slice(0,60).map(l=>{const ds=docSummary(l,docs.get(l.id)||[]);return <li key={l.id}><button onClick={()=>setCurrent(l)}><b>{l.full_name}</b><span>{l.mobile} · {l.village}</span></button><span className={`${s.docPill} ${ds.complete?s.docOk:ds.state==='none'?s.docNone:s.docPart}`}>{ds.complete?<CheckCircle2 size={13}/>:null}{ds.have.length}/{ds.required.length} docs</span></li>})}</ul>:<p className="muted">No households registered at this camp yet.</p>}</section>
 </div>
}
