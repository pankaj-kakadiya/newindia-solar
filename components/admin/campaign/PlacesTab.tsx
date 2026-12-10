'use client'

import {ChangeEvent,useEffect,useMemo,useState} from 'react'
import * as XLSX from 'xlsx'
import {CheckSquare,Download,Filter,Landmark,MapPin,MessageCircle,Phone,Plus,Save,Search,Square,Tent,Trash2,Upload,X} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {CAMPAIGN_GEO,VENUE_TYPES,bilingual,findVillage,searchVillages,squashPlace,talukasFor,venueTypeLabel,villagesFromSheetRows,type VillageRow} from '../../../lib/gujarat-places'
import {reachedStage} from '../../../lib/surya-ghar-campaign'
import {GujaratPlaceSelects} from './LeadEntryFields'
import {nextCampCodes} from '../../../lib/campaign-camp-filters'
import {chunk} from '../../../lib/web-registration-filters'
import s from './campaign-workspace.module.css'

type Can=(a:'create'|'edit'|'delete'|'export')=>boolean
const key=(d:string,v:string)=>`${d}|${String(v||'').trim().toLowerCase()}`
const int=(v:any)=>v===''||v==null?null:Math.max(0,Math.round(Number(v)))
const blankVillage=(district:string,taluka:string)=>({district:district==='all'?'Amreli':district,taluka:taluka==='all'?'':taluka,name_en:'',name_gu:'',households:'',population:'',lgd_code:''})
const blankVenue=(district:string,taluka:string)=>({district:district==='all'?'Amreli':district,taluka:taluka==='all'?'':taluka,village:'',venue_type:'panchayat_office',name:'',contact_name:'',contact_phone:'',capacity:'',notes:''})

type VillageFilters={camp:'all'|'yes'|'no';leads:'all'|'yes'|'no';gu:'all'|'missing';sort:'name'|'households'|'leads'|'camps'}
const DEFAULT_VF:VillageFilters={camp:'all',leads:'all',gu:'all',sort:'name'}

export default function PlacesTab({villages,venues,leads,camps,can,me,planCamp,reload,setErr,flash}:{villages:VillageRow[];venues:any[];leads:any[];camps:any[];can:Can;me:string|null;planCamp:(p:{district:string;taluka:string;village:string})=>void;reload:()=>Promise<void>;setErr:(m:string)=>void;flash:(m:string)=>void}){
 const [view,setView]=useState<'coverage'|'villages'|'venues'>('villages'),[vf,setVf]=useState<VillageFilters>(DEFAULT_VF),[venueType,setVenueType]=useState('all'),[more,setMore]=useState(false)
 const [selV,setSelV]=useState<Set<string>>(new Set()),[selN,setSelN]=useState<Set<string>>(new Set())
 const [district,setDistrict]=useState('all'),[taluka,setTaluka]=useState('all'),[q,setQ]=useState(''),[busy,setBusy]=useState(false)
 const [village,setVillage]=useState<any>(null),[venue,setVenue]=useState<any>(null),[limit,setLimit]=useState(300)

 const stats=useMemo(()=>{
  const m=new Map<string,{camps:number;leads:number;registered:number;commissioned:number;venues:number}>()
  const get=(k:string)=>{let s=m.get(k);if(!s){s={camps:0,leads:0,registered:0,commissioned:0,venues:0};m.set(k,s)}return s}
  for(const c of camps)get(key(c.district,c.village)).camps++
  for(const v of venues)get(key(v.district,v.village)).venues++
  for(const l of leads){if(!l.village)continue;const s=get(key(l.district,l.village));s.leads++;if(l.portal_registered||reachedStage(l.stage,'registered'))s.registered++;if(reachedStage(l.stage,'commissioned'))s.commissioned++}
  return m
 },[camps,venues,leads])
 const none={camps:0,leads:0,registered:0,commissioned:0,venues:0}
 const allDistricts=useMemo(()=>{const set=new Set<string>(Object.keys(CAMPAIGN_GEO).filter(d=>d!=='Other'));for(const r of [...villages,...venues,...camps])if(r.district&&r.district!=='Other')set.add(r.district);return [...set].sort((a,b)=>(CAMPAIGN_GEO[a]?0:1)-(CAMPAIGN_GEO[b]?0:1)||a.localeCompare(b))},[villages,venues,camps])
 const talukaOptions:[string,string][]=district==='all'?[]:talukasFor(district).length?talukasFor(district):[...new Set([...villages,...venues,...camps].filter(r=>r.district===district&&r.taluka).map(r=>String(r.taluka)))].sort().map(t=>[t,''] as [string,string])
 useEffect(()=>{setLimit(300)},[district,taluka,q])
 const searching=q.trim().length>0
 const inArea=useMemo(()=>villages.filter(v=>(district==='all'||v.district===district)&&(taluka==='all'||v.taluka===taluka)),[villages,district,taluka])
 const shown=useMemo(()=>{
  const st=(v:VillageRow)=>stats.get(key(v.district,v.name_en))||none
  let rows=inArea.filter(v=>(vf.camp==='all'||(st(v).camps>0)===(vf.camp==='yes'))&&(vf.leads==='all'||(st(v).leads>0)===(vf.leads==='yes'))&&(vf.gu==='all'||!v.name_gu))
  rows=q.trim()?searchVillages(rows,q,100000):rows.slice().sort((a,b)=>a.district.localeCompare(b.district)||a.taluka.localeCompare(b.taluka)||a.name_en.localeCompare(b.name_en))
  if(vf.sort==='households')rows=rows.slice().sort((a,b)=>(b.households||0)-(a.households||0))
  if(vf.sort==='leads')rows=rows.slice().sort((a,b)=>st(b).leads-st(a).leads)
  if(vf.sort==='camps')rows=rows.slice().sort((a,b)=>st(b).camps-st(a).camps)
  return rows
 },[inArea,q,vf,stats])
 const vfCount=(['camp','leads','gu'] as const).filter(k=>vf[k]!==DEFAULT_VF[k]).length
 const byDistrict=useMemo(()=>allDistricts.map(d=>[d,villages.filter(v=>v.district===d).length] as const).filter(([,n])=>n>0),[villages,allDistricts])
 // Venues match on venue name, village (English or the directory's Gujarati name), taluka or contact.
 const guName=useMemo(()=>new Map(villages.map(v=>[`${v.district}|${squashPlace(v.name_en)}`,v.name_gu||''])),[villages])
 const shownVenues=useMemo(()=>{const s=squashPlace(q);return venues.filter(v=>(district==='all'||v.district===district)&&(taluka==='all'||!v.taluka||v.taluka===taluka)&&(venueType==='all'||v.venue_type===venueType)&&(!s||squashPlace(`${v.name} ${v.village} ${v.taluka||''} ${v.contact_name||''} ${guName.get(`${v.district}|${squashPlace(v.village)}`)||''} ${venueTypeLabel(v.venue_type)}`).includes(s)))},[venues,district,taluka,q,guName,venueType])

 // Taluka coverage: villages in the directory, villages reached by a camp, and the household pipeline.
 const coverage=useMemo(()=>Object.entries(CAMPAIGN_GEO).filter(([d])=>d!=='Other'&&(district==='all'||d===district)).flatMap(([d,info])=>info.talukas.map(([t,gu])=>{
  const vs=villages.filter(v=>v.district===d&&v.taluka===t)
  const L=leads.filter(l=>l.district===d&&l.taluka===t)
  const campVillages=new Set(camps.filter(c=>c.district===d&&c.taluka===t).map(c=>String(c.village).toLowerCase()))
  return {d,t,gu,villages:vs.length,households:vs.reduce((a,v)=>a+(v.households||0),0),reached:campVillages.size,leads:L.length,registered:L.filter(l=>l.portal_registered||reachedStage(l.stage,'registered')).length,commissioned:L.filter(l=>reachedStage(l.stage,'commissioned')).length}
 })),[villages,leads,camps,district])

 async function importVillages(e:ChangeEvent<HTMLInputElement>){
  const file=e.target.files?.[0];e.target.value='';if(!file)return
  try{
   const wb=XLSX.read(await file.arrayBuffer(),{type:'array'})
   const rows:any[]=[]
   for(const name of wb.SheetNames){
    const grid=XLSX.utils.sheet_to_json<any[]>(wb.Sheets[name],{header:1,raw:false,defval:''})
    const h=grid.findIndex(r=>r.some((c:any)=>/village/i.test(String(c))))
    if(h<0)continue
    const headers=grid[h].map((c:any)=>String(c))
    for(const r of grid.slice(h+1))rows.push(Object.fromEntries(headers.map((k,i)=>[k,r[i]])))
   }
   const {villages:parsed,skipped}=villagesFromSheetRows(rows,district==='all'?undefined:district)
   if(!parsed.length){setErr('No villages from Gir Somnath, Amreli or Bhavnagar found. The sheet needs Village name, Sub-district/Taluka and District columns (an LGD "Villages" download works), or pick a district first for a single-district file.');return}
   const fresh:VillageRow[]=[],update:{id:string;patch:any}[]=[]
   for(const v of parsed){const hit=findVillage(villages,v.district,v.taluka,v.name_en);if(!hit)fresh.push(v);else{const patch:any={};for(const k of ['name_gu','lgd_code','census_code','households','population'] as const)if(v[k]!=null&&v[k]!==''&&(hit as any)[k]==null)patch[k]=v[k];if(Object.keys(patch).length&&hit.id)update.push({id:hit.id,patch})}}
   if(!confirm(`${file.name}: ${fresh.length} new villages, ${update.length} existing villages get missing details${skipped?`, ${skipped} rows skipped (other districts, unknown taluka or duplicates)`:''}. Import?`))return
   setBusy(true);let failed=0
   const source=parsed.some(v=>v.lgd_code)?'lgd':'census'
   // Insert in batches; when a batch hits an existing village, split it until only the clashing rows are left out.
   const insertRows=async(rows:VillageRow[]):Promise<number>=>{if(!rows.length)return 0;const {error}=await supabase.from('geo_villages').insert(rows.map(v=>({...v,source})));if(!error)return 0;if(rows.length===1)return 1;const mid=Math.ceil(rows.length/2);return (await insertRows(rows.slice(0,mid)))+(await insertRows(rows.slice(mid)))}
   for(let i=0;i<fresh.length;i+=500)failed+=await insertRows(fresh.slice(i,i+500))
   for(const u of update){const {error}=await supabase.from('geo_villages').update(u.patch).eq('id',u.id);if(error)failed++}
   setBusy(false);await reload()
   flash(`Village directory updated: ${fresh.length} new and ${update.length} updated${failed?`, ${failed} could not be saved`:''}.`)
   void Promise.resolve(supabase.rpc('log_admin_activity',{p_event:'import',p_module:'campaigns',p_path:'/admin/campaigns',p_description:`Imported village list ${file.name}: ${fresh.length} new, ${update.length} updated`})).catch(()=>{})
  }catch(x:any){setBusy(false);setErr(`Could not read the file: ${x?.message||x}`)}
 }

 async function saveVillage(){
  if(!village.name_en.trim()||!village.taluka){setErr('Village name and taluka are required.');return}
  const payload={district:village.district,taluka:village.taluka,name_en:village.name_en.trim(),name_gu:village.name_gu?.trim()||null,households:int(village.households),population:int(village.population),lgd_code:village.lgd_code?.trim()||null}
  setBusy(true)
  const {error}=village.id?await supabase.from('geo_villages').update(payload).eq('id',village.id):await supabase.from('geo_villages').insert({...payload,source:'manual'})
  setBusy(false)
  if(error){setErr(/unique|duplicate/i.test(error.message)?'This village is already in the directory for that taluka.':error.message);return}
  setVillage(null);flash('Village saved.');reload()
 }
 async function deleteVillage(){if(!village?.id||!confirm(`Remove ${village.name_en} from the village directory? Leads and camps keep their village text.`))return;const {error}=await supabase.from('geo_villages').delete().eq('id',village.id);if(error){setErr(error.message);return}setVillage(null);reload()}

 async function saveVenue(){
  if(!venue.village.trim()||!venue.name.trim()){setErr('Village and venue name are required.');return}
  const payload={district:venue.district,taluka:venue.taluka||null,village:venue.village.trim(),venue_type:venue.venue_type,name:venue.name.trim(),contact_name:venue.contact_name||null,contact_phone:venue.contact_phone||null,capacity:int(venue.capacity),notes:venue.notes||null}
  setBusy(true)
  const {error}=venue.id?await supabase.from('campaign_venues').update(payload).eq('id',venue.id):await supabase.from('campaign_venues').insert(payload)
  setBusy(false)
  if(error){setErr(/unique|duplicate/i.test(error.message)?'A venue with this name is already saved for this village.':error.message);return}
  setVenue(null);flash('Venue saved.');reload()
 }
 async function deleteVenue(){if(!venue?.id||!confirm(`Delete venue ${venue.name}? Camps that used it keep the venue name.`))return;const {error}=await supabase.from('campaign_venues').delete().eq('id',venue.id);if(error){setErr(error.message);return}setVenue(null);reload()}

 // ---- selection + bulk
 const vIds=shown.slice(0,limit).map(v=>v.id!).filter(Boolean),allV=vIds.length>0&&vIds.every(i=>selV.has(i)),selVillages=villages.filter(v=>v.id&&selV.has(v.id))
 const nIds=shownVenues.map(v=>v.id),allN=nIds.length>0&&nIds.every(i=>selN.has(i)),selVenues=venues.filter(v=>selN.has(v.id))
 const flip=(set:(f:(x:Set<string>)=>Set<string>)=>void,i:string)=>set(x=>{const n=new Set(x);if(n.has(i))n.delete(i);else n.add(i);return n})
 const flipAll=(set:(f:(x:Set<string>)=>Set<string>)=>void,ids:string[],all:boolean)=>set(x=>{const n=new Set(x);ids.forEach(i=>all?n.delete(i):n.add(i));return n})
 const wa=(p:string)=>{const d=String(p||'').replace(/\D/g,'').slice(-10);return d.length===10?`https://wa.me/91${d}`:null}
 const logExport=(what:string)=>void Promise.resolve(supabase.rpc('log_admin_activity',{p_event:'export',p_module:'campaigns',p_path:'/admin/campaigns',p_description:what})).catch(()=>{})

 async function planCamps(){
  const list=selVillages.filter(v=>!camps.some(c=>c.district===v.district&&squashPlace(c.village)===squashPlace(v.name_en)&&(c.status==='planned'||c.status==='announced')))
  const skipped=selVillages.length-list.length
  if(!list.length){setErr('Every selected village already has a planned or announced camp.');return}
  const codes=nextCampCodes(camps,list.length)
  if(!confirm(`Create ${list.length} planned camp${list.length===1?'':'s'} (${codes[0]}${list.length>1?` – ${codes[codes.length-1]}`:''}) without a date?${skipped?`\n${skipped} village${skipped===1?' already has':'s already have'} an upcoming camp and will be skipped.`:''}\n\nSet dates, venues and planners in Village camps afterwards.`))return
  setBusy(true)
  const rows=list.map((v,i)=>({camp_code:codes[i],village:v.name_en,taluka:v.taluka,district:v.district,status:'planned',planner_id:me}))
  let {error}=await supabase.from('campaign_camps').insert(rows)
  if(error&&/planner_id/.test(error.message))({error}=await supabase.from('campaign_camps').insert(rows.map(({planner_id,...r})=>r)))
  setBusy(false)
  if(error){setErr(error.message);return}
  setSelV(new Set());await reload();flash(`${list.length} camp${list.length===1?'':'s'} planned. Open Village camps to set dates and venues.`)
 }
 async function deleteVillages(){
  if(!selVillages.length||!confirm(`Remove ${selVillages.length} village${selVillages.length===1?'':'s'} from the team directory? Households and camps keep their village text.`))return
  setBusy(true);let done=0
  for(const part of chunk(selVillages.map(v=>v.id!),200)){const {data,error}=await supabase.from('geo_villages').delete().in('id',part).select('id');if(error){setErr(error.message);break}done+=data?.length||0}
  setBusy(false);setSelV(new Set());await reload();flash(done?`${done} village${done===1?'':'s'} removed.`:'Nothing removed: your role cannot delete.')
 }
 function exportVillages(rows:VillageRow[]){
  const sheet=XLSX.utils.json_to_sheet(rows.map(v=>{const st=stats.get(key(v.district,v.name_en))||none;return {Village:v.name_en,'Gujarati name':v.name_gu||'',Taluka:v.taluka,District:v.district,'LGD code':v.lgd_code||'',Households:v.households??'',Population:v.population??'',Camps:st.camps,Venues:st.venues,'Households registered (leads)':st.leads,Registered:st.registered,Commissioned:st.commissioned}}))
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Villages');XLSX.writeFile(book,`surya-ghar-villages-${new Date().toISOString().slice(0,10)}.xlsx`);logExport(`Exported ${rows.length} villages`)
 }
 async function bulkVenueType(t:string){
  if(!selVenues.length)return
  setBusy(true);const {data,error}=await supabase.from('campaign_venues').update({venue_type:t}).in('id',selVenues.map(v=>v.id)).select('id');setBusy(false)
  if(error){setErr(error.message);return}await reload();flash(`${data?.length||0} venue${data?.length===1?'':'s'}: type → ${venueTypeLabel(t)}.`)
 }
 async function deleteVenues(){
  if(!selVenues.length||!confirm(`Delete ${selVenues.length} venue${selVenues.length===1?'':'s'}? Camps that used them keep the venue name.`))return
  setBusy(true);const {data,error}=await supabase.from('campaign_venues').delete().in('id',selVenues.map(v=>v.id)).select('id');setBusy(false)
  if(error){setErr(error.message);return}setSelN(new Set());await reload();flash(data?.length?`${data.length} venue${data.length===1?'':'s'} deleted.`:'Nothing deleted: your role cannot delete.')
 }
 function exportVenues(rows:any[]){
  const sheet=XLSX.utils.json_to_sheet(rows.map(v=>({Venue:v.name,Type:venueTypeLabel(v.venue_type),Village:v.village,Taluka:v.taluka||'',District:v.district,Contact:v.contact_name||'',Phone:v.contact_phone||'',Capacity:v.capacity??'',Camps:camps.filter(c=>c.venue_id===v.id).length,Notes:v.notes||''})))
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Venues');XLSX.writeFile(book,`surya-ghar-venues-${new Date().toISOString().slice(0,10)}.xlsx`);logExport(`Exported ${rows.length} venues`)
 }
 async function copy(t:string){if(!t.trim()){setErr('No phone numbers in the selection.');return}try{await navigator.clipboard.writeText(t);flash('Copied.')}catch{setErr('Could not copy.')}}
 const villagesWithCamp=new Set(camps.map(c=>key(c.district,c.village))).size

 return <>
  <div className={s.kpis}>
   <button onClick={()=>{setView('villages');setVf(DEFAULT_VF)}} aria-pressed={view==='villages'&&vfCount===0}><MapPin size={18}/><b>{villages.length.toLocaleString('en-IN')}</b><span>Villages in the team directory</span></button>
   <button onClick={()=>{setView('villages');setVf({...DEFAULT_VF,camp:'no',sort:'households'})}} aria-pressed={view==='villages'&&vf.camp==='no'}><Tent size={18}/><b>{Math.max(0,villages.length-villages.filter(v=>(stats.get(key(v.district,v.name_en))||none).camps>0).length).toLocaleString('en-IN')}</b><span>Villages without a camp yet (biggest first)</span></button>
   <button onClick={()=>setView('coverage')} aria-pressed={view==='coverage'}><Tent size={18}/><b>{villagesWithCamp}</b><span>Villages reached by a camp</span></button>
   <button onClick={()=>setView('venues')} aria-pressed={view==='venues'}><Landmark size={18}/><b>{venues.length}</b><span>Saved venues</span></button>
  </div>

  <section className="campToolbar">
   <div className={s.segTabs} role="tablist">{([['villages','Villages',shown.length],['venues','Venues',shownVenues.length],['coverage','Taluka coverage',coverage.length]] as const).map(([k,l,n])=><button key={k} role="tab" aria-selected={view===k} className={view===k?s.segOn:''} onClick={()=>setView(k)}>{l}<b>{n.toLocaleString('en-IN')}</b></button>)}</div>
   <select aria-label="District" value={district} onChange={e=>{setDistrict(e.target.value);setTaluka('all')}}><option value="all">All districts</option>{allDistricts.map(d=><option key={d} value={d}>{CAMPAIGN_GEO[d]?bilingual(d,CAMPAIGN_GEO[d].gu):d}</option>)}</select>
   <select aria-label="Taluka" value={taluka} disabled={district==='all'} onChange={e=>setTaluka(e.target.value)}><option value="all">{district==='all'?'Pick a district':'All talukas'}</option>{talukaOptions.map(([en,gu])=><option key={en} value={en}>{bilingual(en,gu)}</option>)}</select>
   {view!=='coverage'&&<div className="rfqSearch"><Search size={17}/><input type="search" aria-label="Search villages and venues" placeholder={view==='venues'?'Search venue, village, contact…':'Search village (English / ગુજરાતી)'} value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQ('')}}/>{q&&<button type="button" className="placeClear" aria-label="Clear search" onClick={()=>setQ('')}><X size={15}/></button>}</div>}
   {view==='villages'&&<button className={`adminBtn ghost ${s.filterBtn}`} onClick={()=>setMore(v=>!v)} aria-expanded={more}><Filter size={15}/>Filters{vfCount?<span className={s.badge}>{vfCount}</span>:null}</button>}
   {view==='venues'&&<select aria-label="Venue type" value={venueType} onChange={e=>setVenueType(e.target.value)}><option value="all">All venue types</option>{VENUE_TYPES.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</select>}
   <div className="campToolbarActions">
    {view==='villages'&&can('export')&&<button className="adminBtn ghost" onClick={()=>exportVillages(shown)} disabled={!shown.length}><Download size={16}/>Excel</button>}
    {view==='venues'&&can('export')&&<button className="adminBtn ghost" onClick={()=>exportVenues(shownVenues)} disabled={!shownVenues.length}><Download size={16}/>Excel</button>}
    {view==='villages'&&can('create')&&<label className="adminBtn ghost"><Upload size={16}/>{busy?'Working…':'Import village list'}<input hidden type="file" accept=".xlsx,.xls,.csv" onChange={importVillages} disabled={busy}/></label>}
    {view==='villages'&&can('create')&&<button className="adminBtn" onClick={()=>setVillage(blankVillage(district,taluka))}><Plus size={16}/>Add village</button>}
    {view==='venues'&&can('create')&&<button className="adminBtn" onClick={()=>setVenue(blankVenue(district,taluka))}><Plus size={16}/>Add venue</button>}
   </div>
  </section>
  {view==='villages'&&more&&<div className={s.filterPanel}>
   <label>Camp<select value={vf.camp} onChange={e=>setVf(x=>({...x,camp:e.target.value as any}))}><option value="all">Any</option><option value="no">No camp yet</option><option value="yes">Camp held / planned</option></select></label>
   <label>Households<select value={vf.leads} onChange={e=>setVf(x=>({...x,leads:e.target.value as any}))}><option value="all">Any</option><option value="yes">With households</option><option value="no">No households yet</option></select></label>
   <label>Gujarati name<select value={vf.gu} onChange={e=>setVf(x=>({...x,gu:e.target.value as any}))}><option value="all">Any</option><option value="missing">Missing</option></select></label>
   <label>Sort<select value={vf.sort} onChange={e=>setVf(x=>({...x,sort:e.target.value as any}))}><option value="name">Taluka, then name</option><option value="households">Biggest villages (Census households)</option><option value="leads">Most households registered</option><option value="camps">Most camps</option></select></label>
   <button className="adminBtn ghost" onClick={()=>setVf(DEFAULT_VF)} disabled={!vfCount&&vf.sort==='name'}><X size={15}/>Clear filters</button>
  </div>}
  {searching&&view!=='coverage'&&<section className="placeResultBar" role="status"><b>{(view==='venues'?shownVenues.length:shown.length).toLocaleString('en-IN')}</b> {view==='venues'?'venues':'villages'} match “{q.trim()}”{taluka!=='all'?` in ${taluka}`:district!=='all'?` in ${district}`:''}.{((view==='venues'?shownVenues.length:shown.length)===0)&&(taluka!=='all'||district!=='all')&&<> <button type="button" className="linkBtn" onClick={()=>{setDistrict('all');setTaluka('all')}}>Search all districts</button></>}<button type="button" className="adminBtn ghost" onClick={()=>setQ('')}><X size={15}/>Clear search</button></section>}

  {view==='coverage'&&<section className="adminPanel campPanel"><h2><MapPin size={18}/>Taluka coverage</h2><p className="muted">Villages in the team directory, villages reached by a camp and the household pipeline per taluka. Click a taluka to see its villages.</p><div className="adminTableWrap"><table className="adminTable"><thead><tr><th>Taluka</th><th>District</th><th className="num">Villages in directory</th><th className="num">Households (Census)</th><th className="num">Villages with a camp</th><th className="num">Leads</th><th className="num">Registered</th><th className="num">Commissioned</th></tr></thead><tbody>
   {coverage.map(r=><tr key={r.d+r.t}><td><button className="rfqOpportunity" onClick={()=>{setDistrict(r.d);setTaluka(r.t);setView('villages')}}><b>{r.t}</b><span>{r.gu}</span></button></td><td>{r.d}</td><td className="num">{r.villages||'—'}</td><td className="num">{r.households?r.households.toLocaleString('en-IN'):'—'}</td><td className="num">{r.reached}{r.villages?<span className="tableSub">{Math.round(r.reached/r.villages*100)}%</span>:null}</td><td className="num">{r.leads}</td><td className="num">{r.registered}</td><td className="num">{r.commissioned}</td></tr>)}
  </tbody></table></div></section>}

  {view==='villages'&&<>
   {selV.size>0&&<div className={s.bulkBar} role="region" aria-label="Bulk actions">
    <b>{selV.size} selected</b><button className="adminBtn ghost" onClick={()=>setSelV(new Set())}><X size={14}/>Clear</button>
    {can('create')&&<button className="adminBtn ghost" disabled={busy} onClick={planCamps}><Tent size={14}/>Plan camps in these villages</button>}
    {can('export')&&<button className="adminBtn ghost" onClick={()=>exportVillages(selVillages)}><Download size={14}/>Export</button>}
    {can('delete')&&<button className={`adminBtn ${s.danger}`} disabled={busy} onClick={deleteVillages}><Trash2 size={14}/>Remove from directory</button>}
   </div>}
   <section className="adminPanel rfqTablePanel"><p className="muted" style={{padding:'12px 16px 0',margin:0}}>In the directory: {byDistrict.map(([d,n])=>`${d} ${n.toLocaleString('en-IN')}`).join(' · ')||'none yet'}. The household and camp forms also offer every village in Gujarat from the LGD list; this directory holds the campaign&apos;s own villages with Gujarati names and Census households.</p>{villages.length?null:<p className="muted" style={{padding:'0 16px'}}>The team directory is empty. Import the LGD village list (lgdirectory.gov.in → Download Directory → Villages) to add Gujarati names and household counts.</p>}
    <div className="adminTableWrap"><table className="adminTable"><thead><tr><th className={s.checkCol}><button className={s.check} onClick={()=>flipAll(setSelV,vIds,allV)} disabled={!vIds.length} aria-label={allV?'Unselect all shown':'Select all shown'}>{allV?<CheckSquare size={17}/>:<Square size={17}/>}</button></th><th>Village</th><th>Taluka</th><th className="num">Households</th><th className="num">Camps</th><th className="num">Venues</th><th className="num">Leads</th><th className="num">Registered</th><th className="num">Commissioned</th><th>Quick actions</th></tr></thead><tbody>
     {shown.slice(0,limit).map(v=>{const st=stats.get(key(v.district,v.name_en))||none,on=!!v.id&&selV.has(v.id);return <tr key={v.id} className={on?s.selectedRow:undefined}>
      <td className={s.checkCol}>{v.id&&<button className={s.check} onClick={()=>flip(setSelV,v.id!)} aria-pressed={on} aria-label={`${on?'Unselect':'Select'} ${v.name_en}`}>{on?<CheckSquare size={17}/>:<Square size={17}/>}</button>}</td>
      <td><button className="rfqOpportunity" onClick={()=>setVillage({...v,name_gu:v.name_gu||'',households:v.households??'',population:v.population??'',lgd_code:v.lgd_code||''})}><b>{v.name_en}</b><span>{v.name_gu||'Gujarati name not set'}</span></button></td><td>{v.taluka}<span className="tableSub">{v.district}</span></td><td className="num">{v.households?.toLocaleString('en-IN')??'—'}</td><td className="num">{st.camps}</td><td className="num">{st.venues}</td><td className="num">{st.leads}</td><td className="num">{st.registered}</td><td className="num">{st.commissioned}</td>
      <td className="campRowActions">{can('create')&&<button className="iconBtn" onClick={()=>planCamp({district:v.district,taluka:v.taluka,village:v.name_en})} aria-label={`Plan a camp in ${v.name_en}`} title="Plan a camp here"><Tent size={16}/></button>}{can('create')&&<button className="iconBtn" onClick={()=>setVenue({...blankVenue(v.district,v.taluka),village:v.name_en})} aria-label={`Add a venue in ${v.name_en}`} title="Add a venue here"><Landmark size={16}/></button>}</td>
     </tr>})}
     {!shown.length&&<tr><td colSpan={10} className="emptyCell">No villages match.</td></tr>}
    </tbody></table></div>{shown.length>limit&&<div className="placeMore"><span className="muted">Showing {limit.toLocaleString('en-IN')} of {shown.length.toLocaleString('en-IN')}.</span><button className="adminBtn ghost" onClick={()=>setLimit(l=>l+500)}>Show 500 more</button><button className="adminBtn ghost" onClick={()=>setLimit(shown.length)}>Show all</button></div>}
    <p className={s.footNote}>{shown.length.toLocaleString('en-IN')} of {villages.length.toLocaleString('en-IN')} villages</p>
   </section>
  </>}

  {view==='venues'&&<>
   {selN.size>0&&<div className={s.bulkBar} role="region" aria-label="Bulk actions">
    <b>{selN.size} selected</b><button className="adminBtn ghost" onClick={()=>setSelN(new Set())}><X size={14}/>Clear</button>
    {can('edit')&&<select value="" disabled={busy} onChange={e=>e.target.value&&bulkVenueType(e.target.value)} aria-label="Set venue type"><option value="">Set type…</option>{VENUE_TYPES.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</select>}
    {can('export')&&<button className="adminBtn ghost" onClick={()=>exportVenues(selVenues)}><Download size={14}/>Export</button>}
    <button className="adminBtn ghost" onClick={()=>copy(selVenues.map(v=>v.contact_phone).filter(Boolean).join('\n'))}>Copy contact numbers</button>
    {can('delete')&&<button className={`adminBtn ${s.danger}`} disabled={busy} onClick={deleteVenues}><Trash2 size={14}/>Delete</button>}
   </div>}
   <section className="adminPanel rfqTablePanel"><p className="muted" style={{padding:'12px 16px 0',margin:0}}>Save a venue once (panchayat office, government school, temple, ground) and pick it for every later camp in that village.</p>
    <div className="adminTableWrap"><table className="adminTable"><thead><tr><th className={s.checkCol}><button className={s.check} onClick={()=>flipAll(setSelN,nIds,allN)} disabled={!nIds.length} aria-label={allN?'Unselect all shown':'Select all shown'}>{allN?<CheckSquare size={17}/>:<Square size={17}/>}</button></th><th>Venue</th><th>Type</th><th>Village</th><th>Contact</th><th className="num">Capacity</th><th className="num">Camps</th><th>Quick actions</th></tr></thead><tbody>
     {shownVenues.map(v=>{const on=selN.has(v.id),w=wa(v.contact_phone);return <tr key={v.id} className={on?s.selectedRow:undefined}>
      <td className={s.checkCol}><button className={s.check} onClick={()=>flip(setSelN,v.id)} aria-pressed={on} aria-label={`${on?'Unselect':'Select'} ${v.name}`}>{on?<CheckSquare size={17}/>:<Square size={17}/>}</button></td>
      <td><button className="rfqOpportunity" onClick={()=>setVenue({...v,taluka:v.taluka||'',contact_name:v.contact_name||'',contact_phone:v.contact_phone||'',capacity:v.capacity??'',notes:v.notes||''})}><b>{v.name}</b><span>{v.notes||''}</span></button></td><td>{venueTypeLabel(v.venue_type)}</td><td>{v.village}<span className="tableSub">{[v.taluka,v.district].filter(Boolean).join(', ')}</span></td><td>{v.contact_name||'—'}<span className="tableSub">{v.contact_phone||''}</span></td><td className="num">{v.capacity??'—'}</td><td className="num">{camps.filter(c=>c.venue_id===v.id).length}</td>
      <td className="campRowActions">{v.contact_phone&&<a className="iconBtn" href={`tel:+91${String(v.contact_phone).replace(/\D/g,'').slice(-10)}`} aria-label={`Call ${v.contact_name||v.name}`} title="Call"><Phone size={16}/></a>}{w&&<a className="iconBtn" href={w} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${v.contact_name||v.name}`} title="WhatsApp"><MessageCircle size={16}/></a>}{can('create')&&<button className="iconBtn" onClick={()=>planCamp({district:v.district,taluka:v.taluka||'',village:v.village})} aria-label={`Plan a camp at ${v.name}`} title="Plan a camp here"><Tent size={16}/></button>}</td>
     </tr>})}
     {!shownVenues.length&&<tr><td colSpan={8} className="emptyCell">{venues.length?'No venues match.':'No saved venues yet.'}</td></tr>}
    </tbody></table></div><p className={s.footNote}>{shownVenues.length} of {venues.length} venues</p>
   </section>
  </>}

  {village&&<div className="adminDrawerBackdrop" onClick={()=>setVillage(null)}><aside className="rfqDrawer campSmallDrawer" role="dialog" aria-label="Village" onClick={e=>e.stopPropagation()}>
   <div className="rfqDrawerHead"><div><span className="adminEyebrow">VILLAGE DIRECTORY</span><h2>{village.id?bilingual(village.name_en,village.name_gu):'New village'}</h2><p>{[village.taluka,village.district].filter(Boolean).join(', ')}</p></div><button className="iconBtn" onClick={()=>setVillage(null)} aria-label="Close"><X size={19}/></button></div>
   <div className="rfqDrawerActions">{(village.id?can('edit'):can('create'))&&<button className="adminBtn" onClick={saveVillage} disabled={busy}><Save size={16}/>Save village</button>}{village.id&&can('delete')&&<button className="adminBtn ghost" onClick={deleteVillage}><Trash2 size={16}/>Remove</button>}</div>
   <section className="rfqDrawerSection"><div className="rfqFormGrid">
    <GujaratPlaceSelects hideVillage required value={{district:village.district,taluka:village.taluka,village:''}} onChange={p=>setVillage((x:any)=>({...x,district:p.district,taluka:p.taluka}))}/>
    <label><span>Village name (English) *</span><input value={village.name_en} onChange={e=>setVillage((x:any)=>({...x,name_en:e.target.value}))}/></label>
    <label><span>ગામનું નામ (Gujarati)</span><input lang="gu" value={village.name_gu} onChange={e=>setVillage((x:any)=>({...x,name_gu:e.target.value}))}/></label>
    <label><span>Households</span><input type="number" min={0} value={village.households} onChange={e=>setVillage((x:any)=>({...x,households:e.target.value}))}/></label>
    <label><span>Population</span><input type="number" min={0} value={village.population} onChange={e=>setVillage((x:any)=>({...x,population:e.target.value}))}/></label>
    <label><span>LGD village code</span><input value={village.lgd_code} onChange={e=>setVillage((x:any)=>({...x,lgd_code:e.target.value}))}/></label>
   </div></section>
  </aside></div>}

  {venue&&<div className="adminDrawerBackdrop" onClick={()=>setVenue(null)}><aside className="rfqDrawer campSmallDrawer" role="dialog" aria-label="Venue" onClick={e=>e.stopPropagation()}>
   <div className="rfqDrawerHead"><div><span className="adminEyebrow">CAMP VENUE</span><h2>{venue.id?venue.name:'New venue'}</h2><p>{[venue.village,venue.taluka,venue.district].filter(Boolean).join(', ')||'Village not set'}</p></div><button className="iconBtn" onClick={()=>setVenue(null)} aria-label="Close"><X size={19}/></button></div>
   <div className="rfqDrawerActions">{(venue.id?can('edit'):can('create'))&&<button className="adminBtn" onClick={saveVenue} disabled={busy}><Save size={16}/>Save venue</button>}{venue.id&&can('delete')&&<button className="adminBtn ghost" onClick={deleteVenue}><Trash2 size={16}/>Delete</button>}</div>
   <section className="rfqDrawerSection"><div className="rfqFormGrid">
    <GujaratPlaceSelects required value={{district:venue.district,taluka:venue.taluka||'',village:venue.village||''}} teamVillages={villages} onChange={p=>setVenue((x:any)=>({...x,...p}))}/>
    <label><span>Venue type</span><select value={venue.venue_type} onChange={e=>setVenue((x:any)=>({...x,venue_type:e.target.value}))}>{VENUE_TYPES.map(t=><option key={t.key} value={t.key}>{t.label} ({t.gu})</option>)}</select></label>
    <label><span>Venue name *</span><input value={venue.name} onChange={e=>setVenue((x:any)=>({...x,name:e.target.value}))} placeholder="e.g. Prathmik Shala, Khambha"/></label>
    <label><span>Contact person</span><input value={venue.contact_name} onChange={e=>setVenue((x:any)=>({...x,contact_name:e.target.value}))} placeholder="Principal, talati, pujari…"/></label>
    <label><span>Contact phone</span><input inputMode="tel" value={venue.contact_phone} onChange={e=>setVenue((x:any)=>({...x,contact_phone:e.target.value}))}/></label>
    <label><span>Seating capacity</span><input type="number" min={0} value={venue.capacity} onChange={e=>setVenue((x:any)=>({...x,capacity:e.target.value}))}/></label>
   </div><label className="rfqWideLabel"><span>Notes</span><textarea rows={3} value={venue.notes} onChange={e=>setVenue((x:any)=>({...x,notes:e.target.value}))} placeholder="Power socket, shade, permission needed from…"/></label></section>
  </aside></div>}
 </>
}
