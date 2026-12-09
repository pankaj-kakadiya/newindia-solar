'use client'

import {useEffect,useMemo,useState} from 'react'
import * as XLSX from 'xlsx'
import {Download,Globe2,Home,MessageCircle,Phone,RefreshCw,Search,UserPlus,Users} from 'lucide-react'
import {supabase} from '../../../lib/supabase'
import {ROLES} from '../../../lib/saurashtra-abhiyan'
import {CAMPAIGN_DISTRICTS,whatsappLink} from '../../../lib/surya-ghar-campaign'

const STATUSES=[['new','New'],['contacted','Contacted'],['camp_planned','Camp planned'],['converted','Converted to lead'],['not_interested','Not interested'],['duplicate','Duplicate'],['spam','Spam']] as const
const statusLabel=(s:string)=>STATUSES.find(x=>x[0]===s)?.[1]||s
const pill:Record<string,string>={new:'status-new',contacted:'status-contacted',camp_planned:'status-processing',converted:'status-won',not_interested:'status-lost',duplicate:'status-cancelled',spam:'status-cancelled'}
const when=(v:string)=>new Date(v).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})
const roleLabel=(k:string)=>ROLES.find(r=>r.key===k)?.gu||k
const leadDistrict=(d:string)=>(CAMPAIGN_DISTRICTS as readonly string[]).includes(d)?d:'Other'
const waText=(r:any)=>r.reg_type==='village'
 ?`નમસ્તે ${r.full_name}, ન્યૂ ઇન્ડિયા સોલાર તરફથી. ${r.village} ગામમાં મફત સોલાર કેમ્પ માટે તમારું રજીસ્ટ્રેશન મળ્યું છે. કેમ્પની તારીખ અને જગ્યા નક્કી કરવા વાત કરીએ – અનુકૂળ સમય જણાવશો?`
 :`નમસ્તે ${r.full_name}, ન્યૂ ઇન્ડિયા સોલાર તરફથી. તમારા ઘર માટે સોલાર રજીસ્ટ્રેશન મળ્યું છે. ₹10,810 વાળી 2.18 kW સિસ્ટમ અને દસ્તાવેજ અંગે વાત કરીએ – અનુકૂળ સમય જણાવશો?`

/** Registrations from newindiasolar.com/saurashtra-solar-abhiyan and the subsidy calculator (Meta / Google ads, WhatsApp shares). */
export default function WebRegistrationsTab({can,flash,setErr,reloadLeads}:{can:(a:'create'|'edit'|'delete'|'export')=>boolean;flash:(m:string)=>void;setErr:(m:string)=>void;reloadLeads:()=>void}){
 const [rows,setRows]=useState<any[]>([]),[loading,setLoading]=useState(true),[ready,setReady]=useState(true),[busy,setBusy]=useState('')
 const [q,setQ]=useState(''),[fType,setFType]=useState('all'),[fStatus,setFStatus]=useState('open'),[fDistrict,setFDistrict]=useState('all')

 async function load(){
  setLoading(true)
  const out:any[]=[]
  for(let from=0;from<20000;from+=1000){
   const {data,error}=await supabase.from('campaign_web_registrations').select('*').order('created_at',{ascending:false}).range(from,from+999)
   if(error){setReady(!/does not exist|schema cache/i.test(error.message));if(!/does not exist|schema cache/i.test(error.message))setErr(error.message);break}
   out.push(...(data||[]));if(!data||data.length<1000)break
  }
  setRows(out);setLoading(false)
 }
 useEffect(()=>{load()},[])

 const shown=useMemo(()=>{const t=q.trim().toLowerCase();return rows.filter(r=>(fType==='all'||r.reg_type===fType)&&(fStatus==='all'||(fStatus==='open'?['new','contacted','camp_planned'].includes(r.status):r.status===fStatus))&&(fDistrict==='all'||r.district===fDistrict)&&(!t||[r.full_name,r.mobile,r.village,r.taluka,r.district].some(v=>String(v||'').toLowerCase().includes(t))))},[rows,q,fType,fStatus,fDistrict])
 const districts=useMemo(()=>{const m=new Map<string,number>();for(const r of rows)m.set(r.district,(m.get(r.district)||0)+1);return [...m.entries()].sort((a,b)=>b[1]-a[1])},[rows])
 const counts=useMemo(()=>({total:rows.length,today:rows.filter(r=>Date.now()-Date.parse(r.created_at)<864e5).length,newOnes:rows.filter(r=>r.status==='new').length,villages:rows.filter(r=>r.reg_type==='village').length,homes:rows.filter(r=>r.reg_type==='home').length}),[rows])

 async function setStatus(r:any,status:string){
  setBusy(r.id)
  const patch:any={status};if(status==='contacted'&&!r.contacted_at)patch.contacted_at=new Date().toISOString()
  const {error}=await supabase.from('campaign_web_registrations').update(patch).eq('id',r.id)
  setBusy('')
  if(error){setErr(error.message);return}
  setRows(prev=>prev.map(x=>x.id===r.id?{...x,...patch}:x))
 }

 async function toLead(r:any){
  if(!confirm(`Create a household lead for ${r.full_name} (${r.village})?`))return
  setBusy(r.id)
  const notes=[`Website registration (${r.reg_type==='village'?'village camp request':'individual'}) ${when(r.created_at)}`,r.bill_band&&`Bill: ${r.bill_band}`,r.monthly_bill&&`Calculator bill: ₹${r.monthly_bill}`,r.district!==leadDistrict(r.district)&&`District: ${r.district}`,r.utm?.utm_campaign&&`Ad: ${r.utm.utm_campaign}`].filter(Boolean).join(' · ')
  const {data,error}=await supabase.from('campaign_leads').insert({full_name:r.full_name,mobile:r.mobile,village:r.village,taluka:r.taluka,district:leadDistrict(r.district),category:r.category||'general',system_kw:r.system_kw||2.18,stage:'lead',lead_source:'website',notes}).select('id').single()
  if(error){setBusy('');setErr(error.message);return}
  const {error:e2}=await supabase.from('campaign_web_registrations').update({status:'converted',lead_id:data.id}).eq('id',r.id)
  setBusy('')
  if(e2){setErr(e2.message);return}
  setRows(prev=>prev.map(x=>x.id===r.id?{...x,status:'converted',lead_id:data.id}:x))
  flash('Household lead created. Find it in the Leads tab.');reloadLeads()
 }

 function exportXlsx(){
  const sheet=XLSX.utils.json_to_sheet(shown.map(r=>({Date:when(r.created_at),Type:r.reg_type==='village'?'Village camp':'Individual',Name:r.full_name,Mobile:r.mobile,Village:r.village,'Village (Gujarati)':r.village_gu||'','Village LGD code':r.village_code||'','Typed village':r.village_custom?'Yes':'',Taluka:r.taluka||'',District:r.district,Role:r.role?roleLabel(r.role):'',Homes:r.homes_estimate||'',Bill:r.bill_band||(r.monthly_bill?`₹${r.monthly_bill}`:''),'System kW':r.system_kw||'',Category:(r.category||'general').toUpperCase(),Source:r.source,Campaign:r.utm?.utm_campaign||'',Status:statusLabel(r.status)})))
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Website registrations');XLSX.writeFile(book,`website-registrations-${new Date().toISOString().slice(0,10)}.xlsx`)
 }

 if(!ready)return <section className="adminPanel campPanel"><p className="muted">Website registrations need the <b>campaign_web_registrations</b> database update. Run <code>supabase/migrations/20261210090000_campaign_web_registrations.sql</code> in the Supabase SQL Editor, then refresh.</p></section>

 return <>
  <div className="rfqStats">
   <div><span>Website registrations</span><b>{counts.total}</b><small>{counts.today} in the last 24 h</small></div>
   <div><span>New (not yet called)</span><b className={counts.newOnes?'followDue':''}>{counts.newOnes}</b><small>Call within the same day</small></div>
   <div><span>Village camp requests</span><b>{counts.villages}</b><small>From sarpanch / leaders</small></div>
   <div><span>Individual homes</span><b>{counts.homes}</b><small>Convert to household leads</small></div>
  </div>
  <div className="campToolbar">
   <label className="adminSearch"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search name, mobile, village…"/></label>
   <select value={fType} onChange={e=>setFType(e.target.value)} aria-label="Type"><option value="all">All types</option><option value="village">Village camp</option><option value="home">Individual</option></select>
   <select value={fStatus} onChange={e=>setFStatus(e.target.value)} aria-label="Status"><option value="open">Open (new / contacted / camp planned)</option><option value="all">All statuses</option>{STATUSES.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>
   <select value={fDistrict} onChange={e=>setFDistrict(e.target.value)} aria-label="District"><option value="all">All districts</option>{districts.map(([d,n])=><option key={d} value={d}>{d} ({n})</option>)}</select>
   <button className="adminBtn ghost" onClick={load} disabled={loading}><RefreshCw size={15}/>Refresh</button>
   {can('export')&&<button className="adminBtn ghost" onClick={exportXlsx} disabled={!shown.length}><Download size={15}/>Excel</button>}
  </div>
  <section className="adminPanel rfqTablePanel"><div className="adminTableWrap"><table className="adminTable"><thead><tr><th>Received</th><th>Person</th><th>Village</th><th>Details</th><th>Source</th><th>Status</th><th></th></tr></thead><tbody>
   {loading?<tr><td colSpan={7} className="emptyCell">Loading registrations…</td></tr>:!shown.length?<tr><td colSpan={7} className="emptyCell">No registrations match. Share newindiasolar.com/camp in ads and village groups.</td></tr>:shown.map(r=>{const wa=whatsappLink(r.mobile,waText(r));return <tr key={r.id}>
    <td>{when(r.created_at)}<span className="tableSub">{r.reg_type==='village'?<><Users size={12}/> Village camp</>:<><Home size={12}/> Individual</>}</span></td>
    <td><b>{r.full_name}</b><span className="tableSub">{r.mobile}</span></td>
    <td>{r.village_gu?`${r.village_gu} (${r.village})`:r.village}{r.village_custom&&<span className="statusPill status-pending" title="Typed by the person, not in the LGD list"> typed</span>}<span className="tableSub">{[r.taluka,r.district].filter(Boolean).join(', ')}{r.village_code?` · LGD ${r.village_code}`:''}</span></td>
    <td>{r.reg_type==='village'?<>{r.role?roleLabel(r.role):'—'}<span className="tableSub">{r.homes_estimate?`${r.homes_estimate} homes interested`:'Homes: not given'}</span></>:<>{r.bill_band||(r.monthly_bill?`₹${Number(r.monthly_bill).toLocaleString('en-IN')} bill`:'Bill: not given')}<span className="tableSub">{(r.category||'general').toUpperCase()}{r.system_kw?` · ${r.system_kw} kW`:''}</span></>}</td>
    <td><Globe2 size={12}/> {r.source}<span className="tableSub">{r.utm?.utm_campaign||r.page||''}</span></td>
    <td>{can('edit')?<select className="inlineSelect" value={r.status} disabled={busy===r.id} onChange={e=>setStatus(r,e.target.value)} aria-label={`Status of ${r.full_name}`}>{STATUSES.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select>:<span className={`statusPill ${pill[r.status]||''}`}>{statusLabel(r.status)}</span>}</td>
    <td className="campRowActions">
     <a className="iconBtn" href={`tel:+91${r.mobile}`} title="Call" onClick={()=>r.status==='new'&&can('edit')&&setStatus(r,'contacted')}><Phone size={15}/></a>
     {wa&&<a className="iconBtn" href={wa} target="_blank" rel="noopener noreferrer" title="WhatsApp" onClick={()=>r.status==='new'&&can('edit')&&setStatus(r,'contacted')}><MessageCircle size={15}/></a>}
     {can('create')&&!r.lead_id&&<button className="iconBtn" title="Create household lead" disabled={busy===r.id} onClick={()=>toLead(r)}><UserPlus size={15}/></button>}
    </td>
   </tr>})}
  </tbody></table></div></section>
 </>
}
