'use client'

import {useEffect,useMemo,useState} from 'react'
import {loadGeoIndex,loadVillages,searchPlaces,type GeoIndex,type GeoVillage} from '../../../lib/gujarat-geo'
import {squashPlace,type VillageRow} from '../../../lib/gujarat-places'
import {LEAD_SOURCES,MAX_KW,MIN_KW,SYSTEM_SIZES,campaignTaluka,isListedSize,parseKw,sourceDetailLabel} from '../../../lib/campaign-lead-entry'

export type LeadPlace={district:string;taluka:string;village:string}
const CUSTOM='__custom'
const both=(en:string,gu?:string)=>gu&&gu!==en?`${en} (${gu})`:en

/**
 * District → taluka → village dropdowns from the full Gujarat village list (LGD, 19,201 villages),
 * Saurashtra and Kachchh first. Villages the team added earlier are listed too, and a village that is
 * not in the list can be typed (onChange's second argument is then true).
 */
export function GujaratPlaceSelects({value,teamVillages=[],onChange,required=false,disabled=false,hideVillage=false}:{value:LeadPlace;teamVillages?:VillageRow[];onChange:(p:LeadPlace,typed:boolean)=>void;required?:boolean;disabled?:boolean;hideVillage?:boolean}){
 const [idx,setIdx]=useState<GeoIndex|null>(null),[failed,setFailed]=useState(false)
 const [list,setList]=useState<GeoVillage[]>([]),[loading,setLoading]=useState(false)
 const [typing,setTyping]=useState(false),[filter,setFilter]=useState('')
 useEffect(()=>{loadGeoIndex().then(setIdx).catch(()=>setFailed(true))},[])
 const dist=idx?.districts.find(d=>d.en===value.district)
 const tal=dist?.t.find(t=>t.en===value.taluka||campaignTaluka(dist.en,t.en)===value.taluka||squashPlace(t.en)===squashPlace(value.taluka))
 useEffect(()=>{
  if(!dist||!tal||hideVillage){setList([]);return}
  let alive=true;setLoading(true)
  loadVillages(dist.c,tal.c).then(v=>alive&&setList([...v].sort((a,b)=>a.en.localeCompare(b.en)))).catch(()=>alive&&setList([])).finally(()=>alive&&setLoading(false))
  return()=>{alive=false}
 },[dist?.c,tal?.c])
 useEffect(()=>{setFilter('')},[tal?.c])
 const team=useMemo(()=>{const have=new Set(list.map(v=>squashPlace(v.en)));return teamVillages.filter(v=>v.district===value.district&&(!value.taluka||v.taluka===value.taluka)&&!have.has(squashPlace(v.name_en)))},[teamVillages,list,value.district,value.taluka])
 const shown=useMemo(()=>filter.trim()?searchPlaces(list,filter,200):list,[list,filter])
 const inList=!value.village||list.some(v=>v.en===value.village)||team.some(v=>v.name_en===value.village)
 const typed=typing||(!loading&&!!value.village&&!inList&&list.length>0)
 const freeText=!dist||!tal||(!loading&&list.length===0&&!team.length)
 const set=(p:Partial<LeadPlace>,t=false)=>onChange({...value,...p},t)
 const star=required?' *':''

 return <>
  <label><span>District{star}</span><select disabled={disabled} required={required} value={value.district} onChange={e=>{setTyping(false);set({district:e.target.value,taluka:'',village:''})}}>
   {!idx&&!failed&&<option value={value.district}>{value.district||'Loading…'}</option>}
   {idx&&<><option value="" disabled>Choose district</option>
    <optgroup label="Saurashtra & Kachchh">{idx.districts.filter(d=>d.s).map(d=><option key={d.c} value={d.en}>{both(d.en,d.gu)}</option>)}</optgroup>
    <optgroup label="Rest of Gujarat">{idx.districts.filter(d=>!d.s).map(d=><option key={d.c} value={d.en}>{both(d.en,d.gu)}</option>)}</optgroup></>}
   {value.district&&value.district!=='Other'&&idx&&!dist&&<option value={value.district}>{value.district}</option>}
   <option value="Other">Other / outside Gujarat</option>
  </select>{failed&&<small className="campHint">Village list did not load. Type the taluka and village.</small>}</label>

  <label><span>Taluka{star}</span>{dist?<select disabled={disabled} required={required} value={tal?.c||(value.taluka?CUSTOM:'')} onChange={e=>{const t=dist.t.find(x=>x.c===e.target.value);setTyping(false);set({taluka:t?campaignTaluka(dist.en,t.en):'',village:''})}}>
    <option value="" disabled>Choose taluka</option>
    {dist.t.map(t=><option key={t.c} value={t.c}>{both(t.en,t.gu)} · {t.n} villages</option>)}
    {value.taluka&&!tal&&<option value={CUSTOM}>{value.taluka}</option>}
   </select>:<input disabled={disabled} required={required} value={value.taluka} onChange={e=>set({taluka:e.target.value})} placeholder="Taluka"/>}</label>

  {!hideVillage&&<label><span>Village{star}</span>{freeText||typed?<>
    <input disabled={disabled||(!!dist&&!tal)} required={required} value={value.village} onChange={e=>set({village:e.target.value},true)} placeholder={dist&&!tal?'Choose the taluka first':'Type the village name'} autoFocus={typing}/>
    {typed&&list.length>0&&<button type="button" className="linkBtn campHint" onClick={()=>{setTyping(false);set({village:''})}}>← Pick from the list of {list.length} villages</button>}
   </>:<>
    {list.length>40&&<input className="campVillageFilter" disabled={disabled} value={filter} onChange={e=>setFilter(e.target.value)} placeholder={`Filter ${list.length} villages (English / ગુજરાતી)`} aria-label="Filter villages"/>}
    <select disabled={disabled||loading} required={required} value={value.village} onChange={e=>{if(e.target.value===CUSTOM){setTyping(true);set({village:''},true)}else set({village:e.target.value})}}>
     <option value="" disabled>{loading?'Loading villages…':filter.trim()?`${shown.length} match “${filter.trim()}”`:`Choose village (${list.length})`}</option>
     {value.village&&!shown.some(v=>v.en===value.village)&&<option value={value.village}>{value.village}</option>}
     {shown.map(v=><option key={v.c} value={v.en}>{both(v.en,v.gu)}</option>)}
     {team.length>0&&<optgroup label="Added by the team">{team.map(v=><option key={v.id||v.name_en} value={v.name_en}>{both(v.name_en,v.name_gu||undefined)}</option>)}</optgroup>}
     <option value={CUSTOM}>✎ Not in the list — type the name</option>
    </select>
   </>}</label>}
 </>
}

/** Where the lead came from, with a text box for the name of the referrer, agent, group etc. */
export function LeadSourceFields({source,detail,onChange,required=false,disabled=false}:{source:string;detail:string;onChange:(source:string,detail:string)=>void;required?:boolean;disabled?:boolean}){
 const detailLabel=sourceDetailLabel(source)
 return <>
  <label><span>Lead source{required?' *':''}</span><select disabled={disabled} required={required} value={source} onChange={e=>onChange(e.target.value,detail)}>
   <option value="" disabled>Where did this lead come from?</option>
   {LEAD_SOURCES.map(s=><option key={s.key} value={s.key}>{s.label} · {s.gu}</option>)}
   {source&&!LEAD_SOURCES.some(s=>s.key===source)&&<option value={source}>{source}</option>}
  </select></label>
  {(detailLabel||detail)&&<label><span>{detailLabel||'Source details'}</span><input disabled={disabled} value={detail} maxLength={120} onChange={e=>onChange(source,e.target.value)} placeholder={detailLabel?'Optional':''}/></label>}
 </>
}

/** System size from the list, or typed (0.5–10 kW). The value is kept as text; read it with parseKw. */
export function SystemSizeField({value,onChange,label='System size',allowEmpty=false,disabled=false}:{value:string;onChange:(v:string)=>void;label?:string;allowEmpty?:boolean;disabled?:boolean}){
 const v=String(value??'').trim()
 const [typing,setTyping]=useState(()=>!!v&&!isListedSize(v))
 const listed=SYSTEM_SIZES.find(s=>Number(s)===Number(v))
 const bad=typing&&v!==''&&parseKw(v)===null
 return <label><span>{label}</span>{typing?<>
   <input disabled={disabled} inputMode="decimal" value={v} autoFocus onChange={e=>onChange(e.target.value.replace(/[^\d.,]/g,'').replace(',','.'))} placeholder={`kW, e.g. 3.5 (${MIN_KW}–${MAX_KW})`} aria-invalid={bad||undefined}/>
   <small className={bad?'campHint bad':'campHint'}>{bad?`Write a size between ${MIN_KW} and ${MAX_KW} kW.`:'kW DC'} · <button type="button" className="linkBtn" onClick={()=>{setTyping(false);onChange(listed||(allowEmpty?'':'2.18'))}}>pick from the list</button></small>
  </>:<select disabled={disabled} value={listed||''} onChange={e=>{if(e.target.value===CUSTOM){setTyping(true);onChange('')}else onChange(e.target.value)}}>
   {allowEmpty?<option value="">Not decided</option>:!listed&&<option value="" disabled>Choose size</option>}
   {SYSTEM_SIZES.map(k=><option key={k} value={k}>{k} kW</option>)}
   <option value={CUSTOM}>✎ Other size — type kW</option>
  </select>}</label>
}
