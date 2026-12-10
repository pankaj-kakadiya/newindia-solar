'use client'

import {useEffect,useRef,useState} from 'react'
import {Camera,CheckCircle2,Download,Eye,FileUp,Loader2,ShieldCheck,Trash2,XCircle} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {ALLOWED_DOC_MIME,DOC_TYPES,MAX_DOC_BYTES,docLabel,docPath,docSummary,type DocGroup,type DocType} from '../../../lib/campaign-documents'
import s from './campaign-workspace.module.css'

export type LeadDoc={id:string;lead_id:string;doc_type:string;file_path:string;file_name:string|null;mime_type:string|null;size_bytes:number|null;status:string;note:string|null;uploaded_by:string|null;created_at:string}
const BUCKET='campaign-docs'
const kb=(n:number|null)=>n==null?'':n>1048576?`${(n/1048576).toFixed(1)} MB`:`${Math.max(1,Math.round(n/1024))} KB`
const when=(v:string)=>new Date(v).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})
const safe=(v:string)=>v.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,40)||'household'

/** Shrink big phone photos before upload (village networks are slow). PDFs and HEIC go as they are. */
async function prepare(file:File):Promise<File>{
 if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size<1.2*1048576)return file
 try{
  const bmp=await createImageBitmap(file)
  const scale=Math.min(1,2000/Math.max(bmp.width,bmp.height))
  const canvas=document.createElement('canvas');canvas.width=Math.round(bmp.width*scale);canvas.height=Math.round(bmp.height*scale)
  canvas.getContext('2d')!.drawImage(bmp,0,0,canvas.width,canvas.height)
  const blob:Blob|null=await new Promise(r=>canvas.toBlob(r,'image/jpeg',0.82))
  return blob&&blob.size<file.size?new File([blob],file.name.replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}):file
 }catch{return file}
}

export async function uploadLeadDoc(leadId:string,docType:DocType,raw:File){
 if(!ALLOWED_DOC_MIME.includes(raw.type))throw new Error('Only photos (JPG, PNG, WEBP, HEIC) and PDF files can be uploaded.')
 const file=await prepare(raw)
 if(file.size>MAX_DOC_BYTES)throw new Error('File is larger than 15 MB.')
 const path=docPath(leadId,docType,file.type,crypto.randomUUID())
 const up=await supabase.storage.from(BUCKET).upload(path,file,{contentType:file.type,upsert:false})
 if(up.error)throw new Error(up.error.message)
 const {data:{session}}=await supabase.auth.getSession()
 const {data,error}=await supabase.from('campaign_lead_documents').insert({lead_id:leadId,doc_type:docType,file_path:path,file_name:raw.name.slice(0,200),mime_type:file.type,size_bytes:file.size,uploaded_by:session?.user?.id}).select().single()
 if(error){await supabase.storage.from(BUCKET).remove([path]);throw new Error(error.message)}
 return data as LeadDoc
}

export async function fetchDocBlob(path:string){
 const {data,error}=await supabase.storage.from(BUCKET).download(path)
 if(error||!data)throw new Error(error?.message||'Could not download the file.')
 return data
}

type Props={leadId:string;lead:{full_name?:string;category?:string|null;stage?:string|null};canUpload:boolean;canVerify:boolean;canDeleteAny:boolean;myId:string|null;staffName:(id:string)=>string;log:(type:string,message:string)=>void;setErr:(m:string)=>void;flash:(m:string)=>void;onChanged?:(docs:LeadDoc[])=>void}

/** Documents panel inside the household drawer: checklist, camera / file upload, view, download, verify. */
export default function LeadDocuments({leadId,lead,canUpload,canVerify,canDeleteAny,myId,staffName,log,setErr,flash,onChanged}:Props){
 const [docs,setDocs]=useState<LeadDoc[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState<string>('')
 const target=useRef<DocType>('light_bill'),fileRef=useRef<HTMLInputElement>(null),camRef=useRef<HTMLInputElement>(null)

 async function load(){
  setLoading(true)
  const {data,error}=await supabase.from('campaign_lead_documents').select('*').eq('lead_id',leadId).order('created_at',{ascending:false})
  setLoading(false)
  if(error){if(!/does not exist|schema cache/i.test(error.message))setErr(error.message);return}
  setDocs((data||[]) as LeadDoc[]);onChanged?.((data||[]) as LeadDoc[])
 }
 useEffect(()=>{load()},[leadId])

 function pick(type:DocType,camera:boolean){target.current=type;(camera?camRef:fileRef).current?.click()}
 async function onFiles(list:FileList|null){
  const files=[...(list||[])];if(!files.length)return
  const type=target.current;setBusy(`up-${type}`)
  try{
   for(const f of files){await uploadLeadDoc(leadId,type,f)}
   log('document',`Uploaded ${docLabel(type)}${files.length>1?` (${files.length} files)`:''}`)
   flash(`${docLabel(type)} uploaded.`);await load()
  }catch(e:any){setErr(e.message||'Upload failed.')}
  finally{setBusy('');if(fileRef.current)fileRef.current.value='';if(camRef.current)camRef.current.value=''}
 }
 async function view(d:LeadDoc){
  setBusy(d.id)
  try{const blob=await fetchDocBlob(d.file_path);const url=URL.createObjectURL(blob);window.open(url,'_blank','noopener');window.setTimeout(()=>URL.revokeObjectURL(url),60_000);log('document',`Viewed ${docLabel(d.doc_type)}`)}
  catch(e:any){setErr(e.message)}finally{setBusy('')}
 }
 async function download(list:LeadDoc[]){
  setBusy(list.length>1?'all':list[0].id)
  try{
   for(const d of list){
    const blob=await fetchDocBlob(d.file_path)
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${safe(lead.full_name||'household')}-${d.doc_type}${d.file_path.slice(d.file_path.lastIndexOf('.'))}`;a.click()
    window.setTimeout(()=>URL.revokeObjectURL(a.href),30_000)
   }
   log('document',list.length>1?`Downloaded all documents (${list.length})`:`Downloaded ${docLabel(list[0].doc_type)}`)
  }catch(e:any){setErr(e.message)}finally{setBusy('')}
 }
 async function setStatus(d:LeadDoc,status:'verified'|'rejected'|'uploaded'){
  let note:string|null=d.note
  if(status==='rejected'){const n=prompt(`Why is this ${docLabel(d.doc_type)} rejected? (shown to the team)`,d.note||'Not clear / wrong person');if(n===null)return;note=n.trim()||null}
  setBusy(d.id)
  const {data:{session}}=await supabase.auth.getSession()
  const {error}=await supabase.from('campaign_lead_documents').update({status,note,verified_by:status==='uploaded'?null:session?.user?.id,verified_at:status==='uploaded'?null:new Date().toISOString()}).eq('id',d.id)
  setBusy('')
  if(error){setErr(error.message);return}
  log('document',`${docLabel(d.doc_type)} ${status==='verified'?'verified':status==='rejected'?`rejected${note?`: ${note}`:''}`:'marked unchecked'}`);load()
 }
 async function remove(d:LeadDoc){
  if(!confirm(`Delete this ${docLabel(d.doc_type)} file? This cannot be undone.`))return
  setBusy(d.id)
  const {error}=await supabase.from('campaign_lead_documents').delete().eq('id',d.id)
  if(!error)await supabase.storage.from(BUCKET).remove([d.file_path])
  setBusy('')
  if(error){setErr(error.message);return}
  log('document',`Deleted ${docLabel(d.doc_type)}`);load()
 }

 const sum=docSummary(lead,docs)
 const groups:[DocGroup,string][]=[['registration','Registration documents'],['installation','Installation photos'],['other','Other']]
 const needed=new Set<string>([...sum.required,...sum.installMissing])

 return <div className={s.docs}>
  <input ref={fileRef} type="file" hidden multiple accept={ALLOWED_DOC_MIME.join(',')} onChange={e=>onFiles(e.target.files)}/>
  <input ref={camRef} type="file" hidden accept="image/*" capture="environment" onChange={e=>onFiles(e.target.files)}/>
  <div className={s.docHead}>
   <div className={s.docMeter}><b>{sum.have.length}/{sum.required.length}</b><span>registration documents{sum.complete?' — complete':''}</span><i style={{width:`${Math.round(sum.have.length/Math.max(1,sum.required.length)*100)}%`}}/></div>
   {docs.length>0&&<button className="adminBtn ghost" disabled={busy==='all'} onClick={()=>download(docs.filter(d=>d.status!=='rejected'))}>{busy==='all'?<Loader2 size={15} className={s.spin}/>:<Download size={15}/>}Download all ({docs.filter(d=>d.status!=='rejected').length})</button>}
  </div>
  {loading?<p className="muted">Loading documents…</p>:groups.map(([g,title])=>{
   const types=DOC_TYPES.filter(t=>t.group===g&&(g!=='registration'||t.key!=='caste_certificate'||sum.required.includes('caste_certificate')))
   return <section key={g} className={s.docGroup}><h4>{title}</h4>
    {types.map(t=>{const files=docs.filter(d=>d.doc_type===t.key);const good=files.some(f=>f.status!=='rejected');const verified=files.some(f=>f.status==='verified');const state=verified?'verified':good?'uploaded':files.length?'rejected':needed.has(t.key)?'missing':'optional'
     return <div key={t.key} className={s.docRow}>
      <div className={s.docName}><span className={`${s.docDot} ${s[`dot_${state}`]}`} aria-hidden="true"/><div><b>{t.label}</b><small>{t.gu} · {t.hint}</small></div>
       <span className={`${s.docState} ${s[`st_${state}`]}`}>{state==='verified'?'Verified':state==='uploaded'?'Uploaded':state==='rejected'?'Rejected':state==='missing'?'Missing':'Optional'}</span></div>
      {files.map(f=><div key={f.id} className={s.docFile}>
       <span>{f.file_name||'file'} · {kb(f.size_bytes)} · {when(f.created_at)}{f.uploaded_by?` · ${staffName(f.uploaded_by)||'staff'}`:''}{f.note?<em> — {f.note}</em>:null}</span>
       <span className={s.docBtns}>
        <button className="iconBtn" title="View" disabled={busy===f.id} onClick={()=>view(f)}><Eye size={15}/></button>
        <button className="iconBtn" title="Download" disabled={busy===f.id} onClick={()=>download([f])}><Download size={15}/></button>
        {canVerify&&f.status!=='verified'&&<button className="iconBtn" title="Mark verified" disabled={busy===f.id} onClick={()=>setStatus(f,'verified')}><ShieldCheck size={15}/></button>}
        {canVerify&&f.status!=='rejected'&&<button className="iconBtn" title="Reject (ask again)" disabled={busy===f.id} onClick={()=>setStatus(f,'rejected')}><XCircle size={15}/></button>}
        {(canDeleteAny||(canUpload&&f.uploaded_by===myId))&&<button className={`iconBtn ${s.dangerIcon}`} title="Delete file" disabled={busy===f.id} onClick={()=>remove(f)}><Trash2 size={15}/></button>}
       </span>
      </div>)}
      {canUpload&&<div className={s.docUpload}>
       <button className="adminBtn ghost" disabled={!!busy} onClick={()=>pick(t.key,true)}>{busy===`up-${t.key}`?<Loader2 size={15} className={s.spin}/>:<Camera size={15}/>}Camera</button>
       <button className="adminBtn ghost" disabled={!!busy} onClick={()=>pick(t.key,false)}><FileUp size={15}/>{files.length?'Add file':'Upload'}</button>
       {good&&<CheckCircle2 size={16} className={s.okIcon} aria-label="Have it"/>}
      </div>}
     </div>})}
   </section>})}
 </div>
}
