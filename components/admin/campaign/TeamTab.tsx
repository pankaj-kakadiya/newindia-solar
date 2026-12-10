'use client'

import {useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import {ArrowRight,Check,CheckSquare,KeyRound,Save,Search,ShieldCheck,Square,UserPlus,Users,X} from 'lucide-react'
import {chunk} from '../../../lib/web-registration-filters'
import s from './campaign-workspace.module.css'
import {supabase} from '../../../lib/supabase'

const ACTIONS=[['view','View'],['create','Add'],['edit','Edit'],['delete','Delete'],['export','Export']] as const
const CAMPAIGN_ROLES=['campaign_manager','field_executive','tele_caller','camp_planner','registration_partner']
type Member={user_id:string;email:string|null;full_name:string|null;role:string;admin_role:string;staff_status:string;job_title:string|null;last_sign_in_at:string|null}

/** Who can work on the PM Surya Ghar village campaign, with what rights, and how many households each owns. */
export default function TeamTab({leads,camps,me,openWork,reload,flash,setErr}:{leads:any[];camps:any[];me:string|null;openWork:(userId:string)=>void;reload:()=>Promise<void>|void;flash:(m:string)=>void;setErr:(m:string)=>void}){
 const [q,setQ]=useState(''),[roleF,setRoleF]=useState('all'),[statusF,setStatusF]=useState('all'),[sel,setSel]=useState<Set<string>>(new Set())
 const [team,setTeam]=useState<Member[]>([]),[roles,setRoles]=useState<any[]>([]),[rolePerms,setRolePerms]=useState<any[]>([]),[overrides,setOverrides]=useState<any[]>([])
 const [loading,setLoading]=useState(true),[denied,setDenied]=useState(false),[onlyCampaign,setOnlyCampaign]=useState(true),[edit,setEdit]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false)

 async function load(){
  setLoading(true)
  const [t,r,p,o]=await Promise.all([supabase.rpc('admin_list_team'),supabase.from('admin_role_definitions').select('role_key,name,description,sort_order').order('sort_order'),supabase.from('admin_role_permissions').select('role_key,can_view,can_create,can_edit,can_delete,can_export').eq('module_key','campaigns'),supabase.from('admin_user_permissions').select('user_id,action_key,allowed,expires_at').eq('module_key','campaigns')])
  setLoading(false)
  if(t.error){setDenied(true);return}
  setTeam((t.data||[]) as Member[]);setRoles(r.data||[]);setRolePerms(p.data||[]);setOverrides((o.data||[]).filter((x:any)=>!x.expires_at||Date.parse(x.expires_at)>Date.now()))
  setEdit(Object.fromEntries(((t.data||[]) as Member[]).map(m=>[m.user_id,m.admin_role||'general'])))
 }
 useEffect(()=>{load()},[])

 const rights=(m:Member,roleKey=m.admin_role)=>Object.fromEntries(ACTIONS.map(([a])=>{
  if(m.role==='admin')return [a,true]
  const o=overrides.find(x=>x.user_id===m.user_id&&x.action_key===a)
  if(o)return [a,Boolean(o.allowed)]
  const rp=rolePerms.find(x=>x.role_key===roleKey)
  return [a,Boolean(rp?.[`can_${a}`])]
 })) as Record<string,boolean>
 const work=useMemo(()=>{const m=new Map<string,{owned:number;overdue:number;partner:number;camps:number}>();const get=(id:string)=>{let w=m.get(id);if(!w){w={owned:0,overdue:0,partner:0,camps:0};m.set(id,w)}return w}
  const now=Date.now()
  for(const l of leads){if(l.stage==='lost')continue;if(l.assigned_to){const w=get(l.assigned_to);w.owned++;if(l.next_follow_up_at&&Date.parse(l.next_follow_up_at)<now)w.overdue++}if(l.partner_user_id)get(l.partner_user_id).partner++}
  for(const c of camps)if(c.planner_id&&(c.status==='planned'||c.status==='announced'))get(c.planner_id).camps++
  return m},[leads,camps])
 const none={owned:0,overdue:0,partner:0,camps:0}
 const people=team.filter(m=>m.role==='admin'||m.role==='staff')
  .filter(m=>!onlyCampaign||rights(m).view||CAMPAIGN_ROLES.includes(edit[m.user_id]))
  .filter(m=>roleF==='all'||(roleF==='admin'?m.role==='admin':m.admin_role===roleF))
  .filter(m=>statusF==='all'||m.staff_status===statusF)
  .filter(m=>{const t=q.trim().toLowerCase();return !t||`${m.full_name||''} ${m.email||''} ${m.job_title||''}`.toLowerCase().includes(t)})
 const roleName=(k:string)=>roles.find(r=>r.role_key===k)?.name||k

 async function bulkRole(role:string){
  const list=team.filter(m=>sel.has(m.user_id)&&m.role!=='admin');if(!list.length)return
  if(!confirm(`Give ${list.length} person${list.length===1?'':'s'} the role "${roleName(role)}"? It takes effect on their next page load.`))return
  setBusy(true);let failed=0
  for(const m of list){const {error}=await supabase.rpc('admin_set_staff_access',{p_user_id:m.user_id,p_admin_role:role,p_staff_status:m.staff_status,p_job_title:m.job_title||null});if(error){failed++;setErr(error.message)}}
  setBusy(false);setSel(new Set());if(!failed)flash(`${list.length} person${list.length===1?' is':'s are'} now ${roleName(role)}.`);load()
 }
 async function moveWork(to:string){
  const from=[...sel];if(!from.length)return
  const ids=leads.filter(l=>l.stage!=='lost'&&from.includes(l.assigned_to)).map(l=>l.id)
  if(!ids.length){setErr('The selected people own no open households.');return}
  const toName=to==='none'?'nobody (unassigned)':(team.find(m=>m.user_id===to)?.full_name||team.find(m=>m.user_id===to)?.email||'Staff')
  if(!confirm(`Move ${ids.length} open household${ids.length===1?'':'s'} from ${from.length} person${from.length===1?'':'s'} to ${toName}?`))return
  setBusy(true);let done=0
  for(const part of chunk(ids,200)){const {data,error}=await supabase.from('campaign_leads').update({assigned_to:to==='none'?null:to}).in('id',part).select('id');if(error){setErr(error.message);break}done+=data?.length||0;if(data?.length)await supabase.from('campaign_lead_activities').insert(data.map((d:any)=>({lead_id:d.id,activity_type:'assignment',message:to==='none'?'Owner removed (work moved)':`Work moved to ${toName}`,created_by:me})))}
  setBusy(false);setSel(new Set());await reload();flash(`${done} household${done===1?'':'s'} moved to ${toName}.`)
 }
 async function saveRole(m:Member){
  setBusy(true)
  const {error}=await supabase.rpc('admin_set_staff_access',{p_user_id:m.user_id,p_admin_role:edit[m.user_id],p_staff_status:m.staff_status,p_job_title:m.job_title||null})
  setBusy(false)
  if(error){setErr(error.message);return}
  flash(`${m.full_name||m.email} is now ${roleName(edit[m.user_id])}.`);load()
 }

 if(loading)return <section className="adminPanel"><p className="emptyCell">Loading the campaign team…</p></section>
 if(denied)return <section className="adminPanel campPanel"><h2><Users size={18}/>Campaign team</h2><p className="muted">Only the Owner Admin (or someone with Security access) can see and change the campaign team.</p></section>
 const campaignRoles=CAMPAIGN_ROLES.map(k=>roles.find(r=>r.role_key===k)).filter(Boolean)
 const staffList=team.filter(m=>(m.role==='admin'||m.role==='staff')&&m.staff_status==='active')
 const selectable=people.filter(m=>m.role!=='admin').map(m=>m.user_id),allSel=selectable.length>0&&selectable.every(i=>sel.has(i))
 const toggle=(i:string)=>setSel(x=>{const n=new Set(x);if(n.has(i))n.delete(i);else n.add(i);return n})
 const statuses=[...new Set(team.map(m=>m.staff_status).filter(Boolean))]
 return <>
  <section className="adminPanel campPanel teamIntro"><h2><ShieldCheck size={18}/>PM Surya Ghar campaign roles</h2>
   <p className="muted">Tap a role to see who has it. Managers see every household; other roles see only their own work.</p>
   <div className="teamRoles">
    {campaignRoles.map((r:any)=>{const n=team.filter(m=>m.admin_role===r.role_key).length;return <button type="button" key={r.role_key} className={`teamRoleCard ${roleF===r.role_key?'on':''}`} onClick={()=>{setRoleF(x=>x===r.role_key?'all':r.role_key);setOnlyCampaign(false)}} aria-pressed={roleF===r.role_key}><b>{r.name} <em>{n} {n===1?'person':'people'}</em></b><p>{r.description}</p><div className="teamRights">{ACTIONS.map(([a,label])=>{const ok=Boolean(rolePerms.find(x=>x.role_key===r.role_key)?.[`can_${a}`]);return <span key={a} className={ok?'on':'off'}>{ok?<Check size={12}/>:<X size={12}/>}{label}</span>})}</div></button>})}
    {!campaignRoles.length&&<p className="muted">Run the campaign_team_roles and campaign_staff_workspace database updates in Supabase to add the campaign roles.</p>}
   </div>
   <div className="teamLinks"><Link className="adminBtn" href="/admin/access"><UserPlus size={16}/>Add a team member</Link><Link className="adminBtn ghost" href="/admin/access"><KeyRound size={16}/>Fine-tune rights (Role Matrix / per person)</Link></div>
  </section>

  <section className="campToolbar">
   <div className="rfqSearch"><Search size={17}/><input aria-label="Search team" placeholder="Search name, email, job title…" value={q} onChange={e=>setQ(e.target.value)}/></div>
   <select aria-label="Role" value={roleF} onChange={e=>setRoleF(e.target.value)}><option value="all">All roles</option><option value="admin">Owner Admin</option>{roles.filter(x=>x.role_key!=='admin').map(x=><option key={x.role_key} value={x.role_key}>{x.name}</option>)}</select>
   <select aria-label="Status" value={statusF} onChange={e=>setStatusF(e.target.value)}><option value="all">Any status</option>{statuses.map(x=><option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)}</option>)}</select>
   <label className="campCheck"><input type="checkbox" checked={onlyCampaign} onChange={e=>setOnlyCampaign(e.target.checked)}/>Only people with campaign access</label>
  </section>

  {sel.size>0&&<div className={s.bulkBar} role="region" aria-label="Bulk actions">
   <b>{sel.size} selected</b><button className="adminBtn ghost" onClick={()=>setSel(new Set())}><X size={14}/>Clear</button>
   <select value="" disabled={busy} onChange={e=>e.target.value&&bulkRole(e.target.value)} aria-label="Set role"><option value="">Set role…</option>{roles.filter(x=>x.role_key!=='admin').map(x=><option key={x.role_key} value={x.role_key}>{x.name}</option>)}</select>
   <select value="" disabled={busy} onChange={e=>e.target.value&&moveWork(e.target.value)} aria-label="Move their households"><option value="">Move their open households to…</option>{staffList.filter(m=>!sel.has(m.user_id)).map(m=><option key={m.user_id} value={m.user_id}>{m.full_name||m.email}</option>)}<option value="none">— Nobody (unassigned)</option></select>
  </div>}

  <section className="adminPanel rfqTablePanel"><div className="adminTableWrap"><table className="adminTable teamTable"><thead><tr>
   <th className={s.checkCol}><button className={s.check} onClick={()=>setSel(x=>{const n=new Set(x);selectable.forEach(i=>allSel?n.delete(i):n.add(i));return n})} disabled={!selectable.length} aria-label={allSel?'Unselect all shown':'Select all shown'}>{allSel?<CheckSquare size={17}/>:<Square size={17}/>}</button></th>
   <th>Person</th><th>Role</th><th>Campaign rights</th><th className="num">Open households</th><th className="num">Overdue follow-ups</th><th className="num">Upcoming camps</th><th className="num">Partner households</th><th>Last sign-in</th><th></th>
  </tr></thead><tbody>
   {people.map(m=>{const r=rights(m,edit[m.user_id]),w=work.get(m.user_id)||none,changed=edit[m.user_id]!==m.admin_role,on=sel.has(m.user_id);return <tr key={m.user_id} className={on?s.selectedRow:undefined}>
    <td className={s.checkCol}>{m.role!=='admin'&&<button className={s.check} onClick={()=>toggle(m.user_id)} aria-pressed={on} aria-label={`${on?'Unselect':'Select'} ${m.full_name||m.email}`}>{on?<CheckSquare size={17}/>:<Square size={17}/>}</button>}</td>
    <td><b>{m.full_name||m.email}</b><span className="tableSub">{m.email}{m.job_title?` · ${m.job_title}`:''}{m.staff_status!=='active'?` · ${m.staff_status}`:''}</span></td>
    <td>{m.role==='admin'?<span className="vendBadge active">Owner Admin</span>:<select aria-label={`Role for ${m.full_name||m.email}`} value={edit[m.user_id]} onChange={e=>setEdit(x=>({...x,[m.user_id]:e.target.value}))}>{roles.filter(x=>x.role_key!=='admin').map(x=><option key={x.role_key} value={x.role_key}>{x.name}</option>)}</select>}</td>
    <td><div className="teamRights">{ACTIONS.map(([a,label])=><span key={a} className={r[a]?'on':'off'}>{r[a]?<Check size={12}/>:<X size={12}/>}{label}</span>)}</div>{overrides.some(x=>x.user_id===m.user_id)&&<span className="tableSub">Has individual rules (Access → All Users)</span>}</td>
    <td className="num">{w.owned||'—'}</td>
    <td className="num">{w.overdue?<b className={s.warnText}>{w.overdue}</b>:'—'}</td>
    <td className="num">{w.camps||'—'}</td>
    <td className="num">{w.partner||'—'}</td>
    <td>{m.last_sign_in_at?new Date(m.last_sign_in_at).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'Never'}</td>
    <td className="campRowActions">{m.role!=='admin'&&changed&&<button className="adminBtn" disabled={busy} onClick={()=>saveRole(m)}><Save size={15}/>Save</button>}{w.owned>0&&<button className="iconBtn" onClick={()=>openWork(m.user_id)} aria-label={`Households owned by ${m.full_name||m.email}`} title="Their households"><ArrowRight size={16}/></button>}</td>
   </tr>})}
   {!people.length&&<tr><td colSpan={10} className="emptyCell">{team.length?'Nobody matches these filters.':'Nobody has campaign access yet. Give a team member a campaign role.'}</td></tr>}
  </tbody></table></div>
  <p className={s.footNote}>Changing a role takes effect on the person&apos;s next page load. “Move their open households” is for when someone is on leave or leaves: the households, their follow-ups and documents go to the new owner.</p></section>
 </>
}
