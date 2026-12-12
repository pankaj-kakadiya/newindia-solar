'use client'

import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,BatteryCharging,Box,Cable,Camera,CheckCircle2,ClipboardCheck,Copy,Factory,Gauge,Hammer,Headphones,Home,Loader2,MessageCircle,Phone,RotateCcw,Search,ShieldCheck,Star,Sun,Trash2,Truck,Wifi,Wrench,X,Zap} from 'lucide-react'
import '@fontsource/noto-sans-gujarati/400.css'
import '@fontsource/noto-sans-gujarati/600.css'
import '@fontsource/noto-sans-gujarati/800.css'
import StoreHeader from '../StoreHeader'
import StoreFooter from '../StoreFooter'
import VillagePicker,{EMPTY_PLACE,type PlaceValue} from '../abhiyan/VillagePicker'
import {supabase} from '../../lib/supabase'
import {ISSUES,PRODUCTS,TRACK_STEPS,WARRANTY_TYPES,isMobile,issueLabel,normalizeClaimNo,normalizeMobile10,product,statusOf,type ProductKey} from '../../lib/warranty'
import s from './warranty.module.css'

const PHONE='9909977507',WA='919909977507'
const ICONS:Record<ProductKey,any>={solar_panel:Sun,inverter:Zap,acdb_dcdb:Box,structure:Hammer,cable_wiring:Cable,earthing_la:ShieldCheck,net_meter:Gauge,battery:BatteryCharging,monitoring:Wifi,workmanship:Wrench,full_system:Home,other:ClipboardCheck}
const MAX_FILES=6,MAX_MB=25
const uid=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g,()=>(Math.random()*16|0).toString(16))
const gtagEvent=(name:string,params:Record<string,unknown>)=>{try{(window as any).gtag?.('event',name,params)}catch{/* ignore */}}
const dt=(v?:string|null)=>v?new Date(v).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'}):''
const ERR:Record<string,string>={
 invalid_name:'કૃપા કરી પૂરું નામ લખો · Please enter your full name',
 invalid_mobile:'10 આંકડાનો સાચો મોબાઇલ નંબર લખો · Enter a valid 10-digit mobile',
 invalid_product:'પ્રોડક્ટ પસંદ કરો · Choose the product',
 invalid_description:'સમસ્યા થોડી વિગતમાં લખો · Describe the problem in a few words',
 consent_required:'સંમતિ જરૂરી છે · Please tick the consent box',
 too_many:'આજે આ નંબર પરથી ઘણા દાવા થયા છે. અમને ફોન કરો · Too many claims today from this number. Please call us.',
 busy:'થોડી વાર પછી ફરી પ્રયાસ કરો · Please try again in a minute',
 not_found:'આ દાવો નંબર અને મોબાઇલ મેળ ખાતા નથી · Claim number and mobile do not match',
}
const errText=(m?:string)=>{const k=Object.keys(ERR).find(x=>m?.includes(x));return k?ERR[k]:'કંઈક ખોટું થયું. ફરી પ્રયાસ કરો અથવા ફોન કરો · Something went wrong. Try again or call us.'}

type Picked={id:string;file:File;url:string;kind:'photo'|'video'|'invoice'}
async function shrink(file:File):Promise<File>{
 if(!file.type.startsWith('image/')||file.size<1.5e6||/heic|heif/i.test(file.type))return file
 try{
  const img=await createImageBitmap(file),scale=Math.min(1,2000/Math.max(img.width,img.height))
  const c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale)
  c.getContext('2d')!.drawImage(img,0,0,c.width,c.height)
  const blob:Blob|null=await new Promise(r=>c.toBlob(r,'image/jpeg',0.82))
  return blob&&blob.size<file.size?new File([blob],file.name.replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}):file
 }catch{return file}
}

type Form={product:ProductKey|'';issue:string;warranty:string;description:string;brand:string;model:string;serial:string;installed:string;invoice:string;bought:string;name:string;mobile:string;alt:string;email:string;customerType:string;address:string;pincode:string;visitDate:string;visitTime:string;consent:boolean}
const EMPTY:Form={product:'',issue:'',warranty:'not_sure',description:'',brand:'',model:'',serial:'',installed:'',invoice:'',bought:'newindia',name:'',mobile:'',alt:'',email:'',customerType:'home',address:'',pincode:'',visitDate:'',visitTime:'any',consent:true}
const DRAFT='nis-warranty-draft-v1'

export default function WarrantyPortal(){
 const [mode,setMode]=useState<'claim'|'track'>('claim')
 const [prefill,setPrefill]=useState('')
 useEffect(()=>{const q=new URLSearchParams(window.location.search);const c=q.get('claim');if(c){setPrefill(normalizeClaimNo(c));setMode('track')}else if(q.get('tab')==='track')setMode('track')},[])
 const go=(m:'claim'|'track')=>{setMode(m);setTimeout(()=>document.getElementById('desk')?.scrollIntoView({behavior:'smooth',block:'start'}),30)}

 return <div className={s.page}>
  <StoreHeader/>
  <main id="main-content">
   <section className={s.hero}>
    <div className={s.wrap}>
     <span className={s.eyebrow}><ShieldCheck size={15}/> ન્યૂ ઇન્ડિયા સોલાર · Warranty &amp; Service</span>
     <h1>દરેક વોરંટી, દરેક સર્વિસ – <em>એક જ જગ્યાએ</em></h1>
     <p className={s.lead}>પેનલ, ઇન્વર્ટર, ACDB/DCDB, સ્ટ્રક્ચર, વાયરિંગ, નેટ મીટર કે ફ્રી સર્વિસ વિઝિટ – દાવો અહીં કરો. ઉત્પાદક સાથેની બધી વાત અમે તમારા વતી કરીશું.<br/><small>Claim any warranty or service in one place. We handle the manufacturer for you, end to end.</small></p>
     <div className={s.heroCtas}>
      <button className={s.btnPrimary} onClick={()=>go('claim')}><Wrench size={18}/>દાવો કરો · Raise a claim</button>
      <button className={s.btnLight} onClick={()=>go('track')}><Search size={18}/>દાવો ટ્રેક કરો · Track</button>
      <a className={s.btnWa} href={`https://wa.me/${WA}?text=${encodeURIComponent('નમસ્તે, મારે વોરંટી / સર્વિસ માટે મદદ જોઈએ છે.')}`} target="_blank" rel="noreferrer"><MessageCircle size={18}/>WhatsApp</a>
      <a className={s.btnGhostDark} href={`tel:+91${PHONE}`}><Phone size={18}/>99099 77507</a>
     </div>
     <ul className={s.promise}>
      <li><Headphones size={18}/><b>24 કલાકમાં ફોન</b><span>Call back within 24 hours</span></li>
      <li><Factory size={18}/><b>ઉત્પાદક સાથે અમે વાત કરીએ</b><span>We claim with the brand for you</span></li>
      <li><Truck size={18}/><b>ઘરે ટેકનિશિયન વિઝિટ</b><span>Technician visit at your place</span></li>
      <li><ClipboardCheck size={18}/><b>દરેક પગલું ટ્રેક કરો</b><span>Track every step online</span></li>
     </ul>
    </div>
   </section>

   <section className={s.desk} id="desk">
    <div className={s.wrap}>
     <div className={s.tabs} role="tablist">
      <button role="tab" aria-selected={mode==='claim'} className={mode==='claim'?s.on:''} onClick={()=>setMode('claim')}><Wrench size={16}/>નવો દાવો · New claim</button>
      <button role="tab" aria-selected={mode==='track'} className={mode==='track'?s.on:''} onClick={()=>setMode('track')}><Search size={16}/>ટ્રેક / જવાબ · Track &amp; reply</button>
     </div>
     {mode==='claim'?<ClaimForm onTrack={no=>{setPrefill(no);setMode('track')}}/>:<Tracker initial={prefill}/>}
    </div>
   </section>

   <section className={s.cover}>
    <div className={s.wrap}>
     <h2>શું કવર થાય છે? · What is covered</h2>
     <div className={s.coverGrid}>{PRODUCTS.filter(p=>p.key!=='other').map(p=>{const I=ICONS[p.key];return <div key={p.key} className={s.coverCard}><I size={20}/><div><b>{p.gu}</b><small>{p.en}</small><p>{p.cover.gu}<br/><span>{p.cover.en}</span></p></div></div>})}</div>
     <div className={s.notCovered}><b>વોરંટીમાં સામેલ નથી · Not covered</b><p>પેનલ સાફ ન કરવાથી નુકસાન, કુદરતી આફત, આગ, ચોરી, અથવા ન્યૂ ઇન્ડિયા સિવાય અન્ય કોઈ દ્વારા ફેરફાર કે રિપેર. એવા કિસ્સામાં પણ અમે પેઇડ સર્વિસથી મદદ કરીશું.<br/><span>Damage from not cleaning panels, natural disasters, fire, theft, or changes / repairs by anyone other than NewIndia. We still help with paid service in those cases.</span></p></div>
     <div className={s.how}>
      {[[Wrench,'દાવો કરો','Raise the claim with photos'],[Headphones,'અમે ફોન કરીએ','We call within 24 hours'],[Truck,'વિઝિટ / તપાસ','Visit or remote check'],[Factory,'ઉત્પાદક દાવો','We claim with the brand'],[CheckCircle2,'ઉકેલ અને રેટિંગ','Fixed – you confirm & rate']].map(([I,gu,en]:any,i)=><div key={i}><span>{i+1}</span><I size={20}/><b>{gu}</b><small>{en}</small></div>)}
     </div>
    </div>
   </section>
  </main>
  <StoreFooter hideCta/>
 </div>
}

function ClaimForm({onTrack}:{onTrack:(no:string)=>void}){
 const [step,setStep]=useState(1),[f,setF]=useState<Form>(EMPTY),[place,setPlace]=useState<PlaceValue>(EMPTY_PLACE)
 const [files,setFiles]=useState<Picked[]>([]),[errs,setErrs]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[server,setServer]=useState(''),[done,setDone]=useState<{no:string;files:number;failed:number}|null>(null),[progress,setProgress]=useState('')
 const fileRef=useRef<HTMLInputElement>(null),cameraRef=useRef<HTMLInputElement>(null),top=useRef<HTMLDivElement>(null)
 useEffect(()=>{try{const d=JSON.parse(localStorage.getItem(DRAFT)||'null');if(d?.f)setF({...EMPTY,...d.f})}catch{/* ignore */}},[])
 useEffect(()=>{try{localStorage.setItem(DRAFT,JSON.stringify({f:{...f,description:f.description.slice(0,3000)}}))}catch{/* ignore */}},[f])
 useEffect(()=>()=>files.forEach(x=>URL.revokeObjectURL(x.url)),[])// eslint-disable-line react-hooks/exhaustive-deps
 const set=<K extends keyof Form>(k:K,v:Form[K])=>{setF(x=>({...x,[k]:v}));setErrs(e=>({...e,[k]:''}))}
 const p=f.product?product(f.product):null
 const issueOptions=useMemo(()=>p?p.issues:[],[p])
 const scroll=()=>setTimeout(()=>top.current?.scrollIntoView({behavior:'smooth',block:'start'}),20)

 function validate(n:number){
  const e:Record<string,string>={}
  if(n>=1&&!f.product)e.product=ERR.invalid_product
  if(n>=2){if(!f.issue)e.issue='સમસ્યા પસંદ કરો · Choose what is wrong';if(f.description.trim().length<5)e.description=ERR.invalid_description}
  if(n>=3){if(f.name.trim().length<2)e.name=ERR.invalid_name;if(!isMobile(f.mobile))e.mobile=ERR.invalid_mobile;if(f.alt&&!isMobile(f.alt))e.alt=ERR.invalid_mobile;if(!place.district)e.place='જિલ્લો અને ગામ પસંદ કરો · Choose district and village';if(f.pincode&&!/^[1-9]\d{5}$/.test(f.pincode))e.pincode='6 આંકડાનો પિનકોડ · 6-digit pincode';if(!f.consent)e.consent=ERR.consent_required}
  setErrs(e);return Object.keys(e).length===0
 }
 const next=()=>{if(validate(step)){setStep(step+1);scroll()}}

 async function addFiles(list:FileList|null){
  if(!list)return
  const room=MAX_FILES-files.length,add:Picked[]=[]
  for(const raw of Array.from(list).slice(0,room)){
   if(raw.size>MAX_MB*1e6){setServer(`${raw.name}: ${MAX_MB} MB થી મોટી ફાઇલ · file larger than ${MAX_MB} MB`);continue}
   const file=await shrink(raw)
   add.push({id:uid(),file,url:URL.createObjectURL(file),kind:file.type.startsWith('video/')?'video':file.type==='application/pdf'?'invoice':'photo'})
  }
  setFiles(x=>[...x,...add])
 }

 async function submit(){
  if(!validate(3))return
  setBusy(true);setServer('')
  const folder=`incoming/${uid()}`,uploaded:{path:string;name:string;kind:string}[]=[];let failed=0
  for(const [i,x] of files.entries()){
   setProgress(`ફોટો ${i+1}/${files.length} અપલોડ થાય છે · Uploading ${i+1} of ${files.length}`)
   const path=`${folder}/${i+1}-${x.file.name.replace(/[^\w.\-]+/g,'_').slice(-60)}`
   const {error}=await supabase.storage.from('warranty-files').upload(path,x.file,{contentType:x.file.type||undefined,upsert:false})
   if(error)failed++;else uploaded.push({path,name:x.file.name,kind:x.kind})
  }
  setProgress('')
  const village=place.village?.en||place.customVillage||''
  const payload={product_type:f.product,issue_category:f.issue,issue_title:issueLabel(f.issue).en,warranty_type:f.warranty,description:f.description.trim(),brand:f.brand,model:f.model,serial_no:f.serial,installed_on:f.installed,invoice_no:f.invoice,purchased_from:f.bought,customer_name:f.name.trim(),mobile:f.mobile,alt_mobile:f.alt,email:f.email,customer_type:f.customerType,address:f.address,pincode:f.pincode,village,taluka:place.taluka?.en||'',district:place.district?.en||'',preferred_visit:f.visitDate,preferred_time:f.visitTime,consent:f.consent,files:uploaded}
  try{
   const {data,error}=await supabase.rpc('submit_warranty_claim',{payload})
   if(error){const k=Object.keys(ERR).find(x=>error.message?.includes(x));if(k==='invalid_name'||k==='invalid_mobile'){setErrs({[k.replace('invalid_','')]:ERR[k]});setStep(3)}else setServer(errText(error.message));return}
   const no=String((data as any)?.claim_no||'')
   gtagEvent('warranty_claim',{product_type:f.product,issue:f.issue})
   setDone({no,files:Number((data as any)?.files||0),failed})
   try{localStorage.removeItem(DRAFT)}catch{/* ignore */}
   setF(EMPTY);setFiles([]);setPlace(EMPTY_PLACE);setStep(1);scroll()
  }catch{setServer(errText())}
  finally{setBusy(false)}
 }

 if(done)return <div className={s.card} ref={top}>
  <div className={s.success}>
   <CheckCircle2 size={44}/>
   <h2>દાવો મળી ગયો! · Claim received</h2>
   <p>તમારો દાવો નંબર · Your claim number</p>
   <div className={s.claimNo}><b>{done.no}</b><button type="button" onClick={()=>navigator.clipboard?.writeText(done.no)} aria-label="Copy claim number"><Copy size={16}/></button></div>
   <p>અમારી સર્વિસ ટીમ 24 કલાકમાં ફોન કરશે. આ નંબર અને તમારા મોબાઇલથી સ્થિતિ જોઈ શકો છો.<br/><small>Our service team will call you within 24 hours. Use this number and your mobile to track it.</small></p>
   {done.failed>0&&<p className={s.warn}>{done.failed} ફોટો અપલોડ ન થયા. WhatsApp પર મોકલો · {done.failed} file(s) did not upload. Please send them on WhatsApp with your claim number.</p>}
   <div className={s.row}>
    <button className={s.btnPrimary} onClick={()=>onTrack(done.no)}><Search size={18}/>સ્થિતિ જુઓ · Track</button>
    <a className={s.btnWa} href={`https://wa.me/${WA}?text=${encodeURIComponent(`નમસ્તે, મારો વોરંટી દાવો નં. ${done.no} છે.`)}`} target="_blank" rel="noreferrer"><MessageCircle size={18}/>WhatsApp</a>
    <button className={s.btnGhost} onClick={()=>setDone(null)}>બીજો દાવો · Another claim</button>
   </div>
  </div>
 </div>

 return <div className={s.card} ref={top}>
  <ol className={s.steps} aria-label="Steps">{['પ્રોડક્ટ · Product','સમસ્યા · Problem','તમારી વિગત · Your details'].map((t,i)=><li key={t} className={step===i+1?s.stepOn:step>i+1?s.stepDone:''} aria-current={step===i+1?'step':undefined}><span>{step>i+1?<CheckCircle2 size={16}/>:i+1}</span>{t}</li>)}</ol>

  {step===1&&<fieldset className={s.fs}>
   <legend>શેમાં સમસ્યા છે? · What needs service?</legend>
   <div className={s.productGrid}>{PRODUCTS.map(x=>{const I=ICONS[x.key];return <button type="button" key={x.key} className={f.product===x.key?s.pOn:''} aria-pressed={f.product===x.key} onClick={()=>{set('product',x.key);if(!x.issues.includes(f.issue))set('issue','');if(x.key==='full_system')set('warranty','free_service')}}><I size={22}/><b>{x.gu}</b><small>{x.en}</small><em>{x.hint.gu}</em></button>})}</div>
   {errs.product&&<p className={s.err}>{errs.product}</p>}
   <div className={s.nav}><span/><button className={s.btnPrimary} onClick={next}>આગળ · Next<ArrowRight size={18}/></button></div>
  </fieldset>}

  {step===2&&p&&<fieldset className={s.fs}>
   <legend>{p.gu} – શું તકલીફ છે? · What is wrong?</legend>
   <div className={s.chips} role="group" aria-label="Problem">{issueOptions.map(k=><button type="button" key={k} className={f.issue===k?s.chipOn:''} aria-pressed={f.issue===k} onClick={()=>set('issue',k)}>{ISSUES[k]?.urgent&&<Zap size={13}/>}{issueLabel(k).gu}<small>{issueLabel(k).en}</small></button>)}</div>
   {errs.issue&&<p className={s.err}>{errs.issue}</p>}
   {ISSUES[f.issue]?.urgent&&<p className={s.urgent}><Zap size={15}/>સલામતી માટે સિસ્ટમનું MCB / સ્વિચ બંધ કરો અને અમને તરત ફોન કરો: <a href={`tel:+91${PHONE}`}>99099 77507</a><br/><small>For safety switch off the system MCB and call us now.</small></p>}
   <label className={s.field}><span>સમસ્યા વિગતમાં લખો · Describe the problem *</span><textarea rows={4} maxLength={3000} value={f.description} onChange={e=>set('description',e.target.value)} placeholder="ક્યારથી? શું દેખાય છે? એરર કોડ? · Since when? What do you see? Any error code?" aria-invalid={!!errs.description}/>{errs.description&&<small className={s.err}>{errs.description}</small>}</label>

   <div className={s.field}><span>ફોટો / વિડિયો / બિલ (વૈકલ્પિક, {MAX_FILES} સુધી) · Photos, video, invoice</span>
    <div className={s.upload}>
     {files.map(x=><figure key={x.id}>{x.kind==='photo'?<img src={x.url} alt=""/>:<div className={s.fileIcon}>{x.kind==='video'?'🎬':'📄'}<small>{x.file.name.slice(0,18)}</small></div>}<button type="button" onClick={()=>setFiles(l=>l.filter(y=>y.id!==x.id))} aria-label="Remove file"><Trash2 size={14}/></button></figure>)}
     {files.length<MAX_FILES&&<><button type="button" className={s.addFile} onClick={()=>cameraRef.current?.click()}><Camera size={20}/>ફોટો લો<small>Camera</small></button><button type="button" className={s.addFile} onClick={()=>fileRef.current?.click()}><ClipboardCheck size={20}/>ફાઇલ પસંદ કરો<small>Gallery / PDF</small></button></>}
     <input ref={cameraRef} hidden type="file" accept="image/*" capture="environment" onChange={e=>{addFiles(e.target.files);e.target.value=''}}/>
     <input ref={fileRef} hidden type="file" multiple accept="image/*,video/mp4,video/quicktime,application/pdf" onChange={e=>{addFiles(e.target.files);e.target.value=''}}/>
    </div>
    <small className={s.hint}>ડિસ્પ્લે / એરર કોડ, નુકસાન અને સીરિયલ નંબર સ્ટીકરનો ફોટો સૌથી ઉપયોગી છે · A photo of the display / error, the damage and the serial-number sticker helps most.</small>
   </div>

   <details className={s.more} open={!!(f.brand||f.serial||f.invoice)}>
    <summary>પ્રોડક્ટ વિગત (ખબર હોય તો) · Product details (if you know)</summary>
    <div className={s.grid2}>
     <label className={s.field}><span>વોરંટી પ્રકાર · Warranty type</span><select value={f.warranty} onChange={e=>set('warranty',e.target.value)}>{WARRANTY_TYPES.map(w=><option key={w.key} value={w.key}>{w.gu} · {w.en}</option>)}</select></label>
     <label className={s.field}><span>ક્યાંથી લીધું · Bought from</span><select value={f.bought} onChange={e=>set('bought',e.target.value)}><option value="newindia">ન્યૂ ઇન્ડિયા સોલાર · NewIndia Solar</option><option value="surya_ghar">સૂર્ય ઘર કેમ્પ · Surya Ghar camp</option><option value="dealer">ડીલર · Dealer</option><option value="other">અન્ય · Other</option></select></label>
     <label className={s.field}><span>બ્રાન્ડ · Brand</span><input value={f.brand} maxLength={80} onChange={e=>set('brand',e.target.value)} placeholder="Adani, Waaree, Growatt…"/></label>
     <label className={s.field}><span>મોડેલ · Model</span><input value={f.model} maxLength={120} onChange={e=>set('model',e.target.value)}/></label>
     {p.serial&&<label className={s.field}><span>સીરિયલ નંબર · Serial no.</span><input value={f.serial} maxLength={120} onChange={e=>set('serial',e.target.value)}/></label>}
     <label className={s.field}><span>ઇન્સ્ટોલ / ખરીદી તારીખ · Installed / bought on</span><input type="date" value={f.installed} max={new Date().toISOString().slice(0,10)} onChange={e=>set('installed',e.target.value)}/></label>
     <label className={s.field}><span>બિલ / ઓર્ડર નં. · Invoice / order no.</span><input value={f.invoice} maxLength={80} onChange={e=>set('invoice',e.target.value)}/></label>
    </div>
   </details>
   <div className={s.nav}><button className={s.btnGhost} onClick={()=>{setStep(1);scroll()}}><ArrowLeft size={18}/>પાછળ · Back</button><button className={s.btnPrimary} onClick={next}>આગળ · Next<ArrowRight size={18}/></button></div>
  </fieldset>}

  {step===3&&<fieldset className={s.fs}>
   <legend>તમારી વિગત · Your details</legend>
   <div className={s.grid2}>
    <label className={s.field}><span>પૂરું નામ · Full name *</span><input value={f.name} maxLength={120} autoComplete="name" onChange={e=>set('name',e.target.value)} aria-invalid={!!errs.name}/>{errs.name&&<small className={s.err}>{errs.name}</small>}</label>
    <label className={s.field}><span>મોબાઇલ (WhatsApp) · Mobile *</span><input inputMode="numeric" autoComplete="tel-national" maxLength={10} value={f.mobile} onChange={e=>set('mobile',normalizeMobile10(e.target.value))} aria-invalid={!!errs.mobile}/>{errs.mobile&&<small className={s.err}>{errs.mobile}</small>}</label>
    <label className={s.field}><span>બીજો નંબર · Other number</span><input inputMode="numeric" maxLength={10} value={f.alt} onChange={e=>set('alt',normalizeMobile10(e.target.value))} aria-invalid={!!errs.alt}/>{errs.alt&&<small className={s.err}>{errs.alt}</small>}</label>
    <label className={s.field}><span>ગ્રાહક પ્રકાર · Customer type</span><select value={f.customerType} onChange={e=>set('customerType',e.target.value)}><option value="home">ઘર · Home</option><option value="farm">ખેતર · Farm</option><option value="society">સોસાયટી · Society</option><option value="business">દુકાન / ઉદ્યોગ · Business</option><option value="dealer">ડીલર / ઇન્સ્ટોલર · Dealer</option></select></label>
   </div>
   <div className={s.field}><span>જિલ્લો → તાલુકો → ગામ · District → Taluka → Village *</span><VillagePicker id="wc-place" value={place} onChange={v=>{setPlace(v);setErrs(e=>({...e,place:''}))}}/>{errs.place&&<small className={s.err}>{errs.place}</small>}</div>
   <div className={s.grid2}>
    <label className={s.field}><span>સરનામું / સીમાચિહ્ન · Address / landmark</span><input value={f.address} maxLength={400} onChange={e=>set('address',e.target.value)}/></label>
    <label className={s.field}><span>પિનકોડ · Pincode</span><input inputMode="numeric" maxLength={6} value={f.pincode} onChange={e=>set('pincode',e.target.value.replace(/\D/g,''))} aria-invalid={!!errs.pincode}/>{errs.pincode&&<small className={s.err}>{errs.pincode}</small>}</label>
    <label className={s.field}><span>વિઝિટ માટે અનુકૂળ દિવસ · Preferred visit day</span><input type="date" value={f.visitDate} min={new Date().toISOString().slice(0,10)} onChange={e=>set('visitDate',e.target.value)}/></label>
    <label className={s.field}><span>સમય · Time</span><select value={f.visitTime} onChange={e=>set('visitTime',e.target.value)}><option value="any">કોઈ પણ · Any</option><option value="morning">સવાર · Morning</option><option value="afternoon">બપોર · Afternoon</option><option value="evening">સાંજ · Evening</option></select></label>
    <label className={s.field}><span>ઇમેઇલ · Email</span><input type="email" value={f.email} maxLength={160} onChange={e=>set('email',e.target.value)}/></label>
   </div>
   <label className={s.consent}><input type="checkbox" checked={f.consent} onChange={e=>set('consent',e.target.checked)}/><span>ન્યૂ ઇન્ડિયા સોલાર મને આ દાવા માટે ફોન / WhatsApp કરી શકે અને જરૂર પડે તો ઉત્પાદક સાથે વિગત શેર કરી શકે. · NewIndia Solar may call / WhatsApp me about this claim and share details with the manufacturer if needed.</span></label>
   {errs.consent&&<small className={s.err}>{errs.consent}</small>}
   {server&&<p className={s.err} role="alert">{server}</p>}
   <div className={s.nav}><button className={s.btnGhost} onClick={()=>{setStep(2);scroll()}} disabled={busy}><ArrowLeft size={18}/>પાછળ · Back</button><button className={s.btnPrimary} onClick={submit} disabled={busy}>{busy?<><Loader2 size={18} className={s.spin}/>{progress||'મોકલાય છે… · Sending…'}</>:<>દાવો મોકલો · Submit claim<ArrowRight size={18}/></>}</button></div>
  </fieldset>}
 </div>
}

function Tracker({initial}:{initial:string}){
 const [no,setNo]=useState(initial),[mobile,setMobile]=useState(''),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[c,setC]=useState<any>(null)
 const [msg,setMsg]=useState(''),[sent,setSent]=useState(''),[rating,setRating]=useState(0),[fb,setFb]=useState('')
 useEffect(()=>{setNo(initial)},[initial])
 useEffect(()=>{try{const m=localStorage.getItem('nis-warranty-mobile');if(m)setMobile(m)}catch{/* ignore */}},[])
 async function load(e?:React.FormEvent){
  e?.preventDefault();setErr('');setSent('')
  const n=normalizeClaimNo(no),m=normalizeMobile10(mobile)
  if(n.length!==7){setErr('દાવો નંબર W થી શરૂ થતા 7 અક્ષર · Claim number is 7 characters starting with W');return}
  if(!isMobile(m)){setErr(ERR.invalid_mobile);return}
  setBusy(true)
  const {data,error}=await supabase.rpc('track_warranty_claim',{p_claim_no:n,p_mobile:m})
  setBusy(false)
  if(error){setC(null);setErr(errText(error.message));return}
  try{localStorage.setItem('nis-warranty-mobile',m)}catch{/* ignore */}
  setC(data);setRating(0);setFb('')
 }
 async function reply(reopen:boolean){
  if(msg.trim().length<2)return
  setBusy(true);const {error}=await supabase.rpc('reply_warranty_claim',{p_claim_no:c.claim_no,p_mobile:normalizeMobile10(mobile),p_message:msg.trim(),p_reopen:reopen});setBusy(false)
  if(error){setErr(errText(error.message));return}
  setMsg('');setSent(reopen?'દાવો ફરી ખોલ્યો. અમે જલ્દી ફોન કરીશું · Claim reopened. We will call you soon.':'સંદેશ મોકલાયો · Message sent.');await load()
 }
 async function rate(){
  if(!rating)return
  setBusy(true);const {error}=await supabase.rpc('rate_warranty_claim',{p_claim_no:c.claim_no,p_mobile:normalizeMobile10(mobile),p_rating:rating,p_feedback:fb});setBusy(false)
  if(error){setErr(errText(error.message));return}
  setSent('આભાર! · Thank you for your feedback.');await load()
 }
 const st=c?statusOf(c.status):null,stepNo=st?(st.key==='rejected'||st.key==='cancelled'?5:st.step):0
 return <div className={s.card}>
  <form className={s.trackForm} onSubmit={load}>
   <label className={s.field}><span>દાવો નંબર · Claim number</span><input value={no} onChange={e=>setNo(normalizeClaimNo(e.target.value))} placeholder="W7K2M9Q" autoCapitalize="characters" maxLength={7}/></label>
   <label className={s.field}><span>મોબાઇલ · Mobile</span><input inputMode="numeric" maxLength={10} value={mobile} onChange={e=>setMobile(normalizeMobile10(e.target.value))}/></label>
   <button className={s.btnPrimary} disabled={busy}>{busy?<Loader2 size={18} className={s.spin}/>:<Search size={18}/>}જુઓ · Track</button>
  </form>
  {err&&<p className={s.err} role="alert">{err}</p>}
  {sent&&<p className={s.ok} role="status">{sent}</p>}
  {c&&st&&<div className={s.result}>
   <div className={s.resultHead}><div><small>દાવો · Claim</small><b>{c.claim_no}</b></div><div><small>{product(c.product_type).en}</small><b>{product(c.product_type).gu}</b></div><span className={`${s.badge} ${s['b_'+c.status]||''}`}>{st.gu} · {st.en}</span></div>
   <ol className={s.tracker}>{TRACK_STEPS.map((t,i)=><li key={i} className={i+1<stepNo||(i+1===stepNo&&st.done)?s.tDone:i+1===stepNo?s.tNow:''}><span/><b>{t.gu}</b><small>{t.en}</small></li>)}</ol>
   <p className={s.statusMsg}>{st.customer.gu}<br/><small>{st.customer.en}</small></p>
   {c.visit_at&&!st.done&&<p className={s.visit}><Truck size={16}/>વિઝિટ · Visit: <b>{dt(c.visit_at)}</b></p>}
   {c.resolution&&<p className={s.resolution}><b>ઉકેલ · Resolution:</b> {c.resolution}{Number(c.customer_charge)>0&&<><br/><small>ચાર્જ · Charge: ₹{Number(c.customer_charge).toLocaleString('en-IN')}</small></>}</p>}
   <h3>સમયરેખા · Timeline</h3>
   <ul className={s.timeline}>{(c.events||[]).slice().reverse().map((e:any,i:number)=><li key={i} className={e.actor==='customer'?s.fromYou:''}><time>{dt(e.at)}</time><b>{e.type==='created'?'દાવો મળ્યો · Claim received':e.type==='status'?`${statusOf(e.status).gu} · ${statusOf(e.status).en}`:e.type==='visit'?`વિઝિટ નક્કી · Visit booked: ${e.message}`:e.type==='customer_message'?'તમારો સંદેશ · Your message':e.type==='customer_update'?'સર્વિસ ટીમ · Service team':e.type==='reopened'?'ફરી ખોલ્યો · Reopened':e.type==='feedback'?'તમારું રેટિંગ · Your rating':e.type}</b>{e.message&&e.type!=='visit'&&<p>{e.message}</p>}</li>)}</ul>

   {c.status==='resolved'||c.status==='closed'?<>
    {!c.rating&&<div className={s.rate}><h3>સર્વિસ કેવી રહી? · Rate our service</h3><div className={s.stars} role="radiogroup" aria-label="Rating">{[1,2,3,4,5].map(n=><button key={n} type="button" role="radio" aria-checked={rating===n} aria-label={`${n} star`} className={n<=rating?s.starOn:''} onClick={()=>setRating(n)}><Star size={28}/></button>)}</div><textarea rows={2} maxLength={1000} value={fb} onChange={e=>setFb(e.target.value)} placeholder="તમારો અનુભવ લખો (વૈકલ્પિક) · Tell us more (optional)"/><button className={s.btnPrimary} disabled={!rating||busy} onClick={rate}>મોકલો · Send</button></div>}
    {c.can_reopen&&<div className={s.reply}><h3>સમસ્યા હજુ છે? · Problem not solved?</h3><textarea rows={2} maxLength={1000} value={msg} onChange={e=>setMsg(e.target.value)} placeholder="શું તકલીફ બાકી છે? · What is still wrong?"/><button className={s.btnGhost} disabled={busy||msg.trim().length<2} onClick={()=>reply(true)}><RotateCcw size={16}/>દાવો ફરી ખોલો · Reopen claim</button></div>}
   </>:!st.done&&<div className={s.reply}><h3>સર્વિસ ટીમને સંદેશ · Message the service team</h3><textarea rows={2} maxLength={1000} value={msg} onChange={e=>setMsg(e.target.value)} placeholder="વધુ માહિતી, ફોટો WhatsApp પર મોકલ્યા, ઉપલબ્ધ સમય… · More details, available time…"/><button className={s.btnGhost} disabled={busy||msg.trim().length<2} onClick={()=>reply(false)}><MessageCircle size={16}/>મોકલો · Send</button></div>}
   <div className={s.row}><a className={s.btnGhost} href={`tel:+91${PHONE}`}><Phone size={16}/>ફોન · Call</a><a className={s.btnWa} href={`https://wa.me/${WA}?text=${encodeURIComponent(`નમસ્તે, દાવો નં. ${c.claim_no} વિશે`)}`} target="_blank" rel="noreferrer"><MessageCircle size={16}/>WhatsApp</a><button className={s.linkBtn} onClick={()=>{setC(null);setNo('')}}><X size={14}/>બીજો દાવો · Other claim</button></div>
  </div>}
  {!c&&<p className={s.hint}>દાવો નંબર ભૂલી ગયા? WhatsApp પર તમારો મોબાઇલ નંબર મોકલો · Forgot the claim number? WhatsApp us your mobile number.</p>}
 </div>
}

