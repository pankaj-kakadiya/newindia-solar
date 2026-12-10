'use client'
// Bulk work on households: mark installation steps done, download documents as one ZIP.
import {supabase} from '../../../lib/supabase'
import {INSTALL_STEPS,setStepDone} from '../../../lib/installation-process'
import {fetchDocBlob} from './LeadDocuments'

const today=()=>new Date(Date.now()+5.5*3600_000).toISOString().slice(0,10)
const safe=(v:string)=>String(v||'').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,40)||'x'

/** Mark one step done (or not done) for many households. Each household keeps its own process record. */
export async function bulkStepDone(leads:any[],stepKey:string,date:string|null,me:string|null){
 const step=INSTALL_STEPS.find(s=>s.key===stepKey)!
 let ok=0;const failed:string[]=[]
 for(const l of leads){
  const patch=setStepDone(l,stepKey,date)
  const {data,error}=await supabase.from('campaign_leads').update(patch).eq('id',l.id).select('id')
  if(error||!data?.length){failed.push(`${l.full_name}${error?`: ${error.message}`:''}`);continue}
  ok++
  await supabase.from('campaign_lead_activities').insert({lead_id:l.id,activity_type:'process',message:date?`Step ${step.n} done: ${step.title}`:`Step ${step.n} marked not done: ${step.title}`,created_by:me})
 }
 return {ok,failed}
}

/** Save a portal application number; also marks step 2 (portal registration) done if it is not yet. */
export async function saveApplicationNo(lead:any,value:string,me:string|null){
 const no=value.trim()
 const patch:any={portal_application_no:no||null}
 if(no){Object.assign(patch,lead.process?.registration?.done_at?{portal_registered:true}:setStepDone(lead,'registration',today()))}
 const {error}=await supabase.from('campaign_leads').update(patch).eq('id',lead.id)
 if(error)throw new Error(error.message)
 await supabase.from('campaign_lead_activities').insert({lead_id:lead.id,activity_type:'process',message:no?`Portal application no. ${no} entered`:'Portal application no. cleared',created_by:me})
 return patch
}

/** One ZIP with a folder per household (name-mobile) holding all its non-rejected documents. */
export async function downloadDocsZip(leads:any[],me:string|null,onProgress?:(done:number,total:number)=>void){
 const ids=leads.map(l=>l.id)
 const rows:any[]=[]
 for(let i=0;i<ids.length;i+=150){
  const {data,error}=await supabase.from('campaign_lead_documents').select('lead_id,doc_type,file_path,status').in('lead_id',ids.slice(i,i+150))
  if(error)throw new Error(error.message)
  rows.push(...(data||[]))
 }
 const files=rows.filter(r=>r.status!=='rejected')
 if(!files.length)throw new Error('The selected households have no documents yet.')
 const JSZip=(await import('jszip')).default // loaded only when someone downloads a ZIP
 const zip=new JSZip(),byLead=new Map(leads.map(l=>[l.id,l])),counter=new Map<string,number>()
 let done=0
 for(const f of files){
  const l=byLead.get(f.lead_id);const folder=`${safe(l?.full_name)}-${l?.mobile||safe(f.lead_id).slice(0,8)}`
  const key=`${folder}/${f.doc_type}`;const n=(counter.get(key)||0)+1;counter.set(key,n)
  const blob=await fetchDocBlob(f.file_path)
  zip.file(`${key}${n>1?`-${n}`:''}${f.file_path.slice(f.file_path.lastIndexOf('.'))}`,blob)
  onProgress?.(++done,files.length)
 }
 const out=await zip.generateAsync({type:'blob'})
 const a=document.createElement('a');a.href=URL.createObjectURL(out);a.download=`surya-ghar-documents-${today()}-${leads.length}-households.zip`;a.click()
 window.setTimeout(()=>URL.revokeObjectURL(a.href),60_000)
 const touched=[...new Set(files.map(f=>f.lead_id))]
 if(touched.length)await supabase.from('campaign_lead_activities').insert(touched.map(id=>({lead_id:id,activity_type:'document',message:'Documents downloaded as ZIP',created_by:me})))
 return {files:files.length,households:touched.length}
}
