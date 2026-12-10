import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

const id=n=>`50000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const ADMIN=id(1),MANAGER=id(2),SALES=id(3),CALLER=id(4),CALLER2=id(5),PLANNER=id(6),PARTNER=id(7),FIELD=id(8)
const migrations=new URL('../supabase/migrations/',import.meta.url)
const migration=async suffix=>readFile(new URL((await readdir(migrations)).find(name=>name.endsWith(suffix)),migrations),'utf8')

test('staff workspace: own work only, partner sees only handed-over households, documents follow the household',async()=>{
 const db=new PGlite()
 try{
  await db.exec(await readFile(new URL('./fixtures/custom-pricing-schema.sql',import.meta.url),'utf8'))
  await db.exec(await readFile(new URL('./fixtures/catalogue-cost-permissions.sql',import.meta.url),'utf8'))
  await db.exec(`create table public.admin_modules(module_key text primary key,label text,description text,route text,sort_order int);
   alter table public.admin_role_permissions add primary key(role_key,module_key);
   create table public.admin_role_definitions(role_key text primary key,name text,description text,sort_order int,is_system boolean);
   insert into public.admin_modules(module_key) values('dashboard'),('search'),('notifications'),('finance');
   do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if; end $$;`)
  for(const m of ['_surya_ghar_village_campaign.sql','_campaign_installation_process.sql','_campaign_team_roles.sql','_campaign_web_registrations.sql','_campaign_staff_workspace.sql','_campaign_staff_workspace.sql'])await db.exec(await migration(m))
  await db.exec(`insert into profiles values ('${ADMIN}','admin',null,'active'),('${MANAGER}','staff','campaign_manager','active'),('${SALES}','staff','sales','active'),
   ('${CALLER}','staff','tele_caller','active'),('${CALLER2}','staff','tele_caller','active'),('${PLANNER}','staff','camp_planner','active'),('${PARTNER}','staff','registration_partner','active'),('${FIELD}','staff','field_executive','active');`)
  const q=async(sql,args=[])=>(await db.query(sql,args)).rows
  async function as(who,fn){await db.exec('begin');try{await q("select set_config('request.jwt.claim.sub',$1,true)",[who]);await db.exec('set local role authenticated');const r=await fn();await db.exec('commit');return r}catch(e){await db.exec('rollback');throw e}}
  const fails=async(who,sql,args=[])=>{try{await as(who,()=>q(sql,args));return false}catch(e){return e.message||true}}
  const names=async who=>(await as(who,()=>q('select full_name from campaign_leads order by full_name'))).map(r=>r.full_name)

  const camp=(await q(`insert into campaign_camps(camp_code,village,district,planner_id) values('C01','Khambha','Amreli','${PLANNER}') returning id`))[0].id
  await q(`insert into campaign_leads(full_name,district,assigned_to,created_by) values('A caller',  'Amreli','${CALLER}',null),('B other','Amreli','${CALLER2}',null),('C nobody','Amreli',null,null),('E partner','Amreli',null,null)`)
  await q(`insert into campaign_leads(full_name,district,camp_id,created_by) values('D camp','Amreli','${camp}',null)`)
  const partnerLead=(await q(`update campaign_leads set partner_user_id='${PARTNER}' where full_name='E partner' returning id,partner_assigned_at`))[0]
  assert.ok(partnerLead.partner_assigned_at,'hand-over time is stamped')

  assert.equal((await names(ADMIN)).length,5);assert.equal((await names(MANAGER)).length,5);assert.equal((await names(SALES)).length,5,'sales (export right) still sees all')
  assert.deepEqual(await names(CALLER),['A caller'],'tele-caller sees only assigned households')
  assert.deepEqual(await names(PLANNER),['D camp'],'camp planner sees households of own camps')
  assert.deepEqual(await names(PARTNER),['E partner'],'partner sees only handed-over households')
  assert.deepEqual(await names(FIELD),[],'field executive sees own work only')

  // Adding a household: the creator keeps seeing it.
  await as(FIELD,()=>q(`insert into campaign_leads(full_name,district) values('F field','Amreli')`))
  assert.deepEqual(await names(FIELD),['F field'])
  assert.equal(await as(CALLER,async()=>(await q("update campaign_leads set stage='registered' returning id")).length),1,'updates only own households')
  assert.equal(await as(CALLER,async()=>(await q('delete from campaign_leads returning id')).length),0,'tele-caller cannot delete')

  // Partner: registration work yes, reassigning / money / identity no; cannot add households.
  await as(PARTNER,()=>q(`update campaign_leads set portal_application_no='NP-123',portal_registered=true where full_name='E partner'`))
  assert.match(String(await fails(PARTNER,`update campaign_leads set assigned_to='${PARTNER}' where full_name='E partner'`)),/partner_cannot_change_field/)
  assert.match(String(await fails(PARTNER,`update campaign_leads set quoted_price=1 where full_name='E partner'`)),/partner_cannot_change_field/)
  assert.ok(await fails(PARTNER,`insert into campaign_leads(full_name,district) values('X','Amreli')`),'partner cannot add households')

  // Activities and documents follow household visibility.
  const leadA=(await q(`select id from campaign_leads where full_name='A caller'`))[0].id
  const leadB=(await q(`select id from campaign_leads where full_name='B other'`))[0].id
  await as(CALLER,()=>q(`insert into campaign_lead_activities(lead_id,activity_type,message) values($1,'document','Uploaded Aadhaar')`,[leadA]))
  assert.ok(await fails(CALLER,`insert into campaign_lead_activities(lead_id,activity_type,message) values($1,'note','x')`,[leadB]),'cannot write activity on someone else household')
  await as(CALLER,()=>q(`insert into campaign_lead_documents(lead_id,doc_type,file_path,file_name,mime_type,size_bytes) values($1::uuid,'aadhaar',$1::text||'/a1.jpg','aadhaar.jpg','image/jpeg',1000)`,[leadA]))
  assert.ok(await fails(CALLER,`insert into campaign_lead_documents(lead_id,doc_type,file_path) values($1::uuid,'aadhaar',$1::text||'/b1.jpg')`,[leadB]),'cannot upload to someone else household')
  assert.ok(await fails(CALLER,`insert into campaign_lead_documents(lead_id,doc_type,file_path) values($1::uuid,'aadhaar','other/'||$1::text||'.jpg')`,[leadA]),'file path must sit under the household folder')
  assert.ok(await fails(CALLER,`insert into campaign_lead_documents(lead_id,doc_type,file_path,mime_type) values($1::uuid,'aadhaar',$1::text||'/x.exe','application/x-msdownload')`,[leadA]),'images and PDFs only')
  assert.equal(await as(CALLER2,async()=>(await q('select count(*)::int c from campaign_lead_documents'))[0].c),0,'other tele-caller sees no documents')
  assert.equal(await as(MANAGER,async()=>(await q('select count(*)::int c from campaign_lead_documents'))[0].c),1)
  assert.equal(await as(PARTNER,async()=>(await q('select count(*)::int c from campaign_lead_documents'))[0].c),0)
  await as(MANAGER,()=>q(`update campaign_lead_documents set status='verified',verified_by='${MANAGER}',verified_at=now()`))
  assert.equal(await q("select public.campaign_doc_lead('not-a-uuid/file.jpg') is null as ok").then(r=>r[0].ok),true)

  // Website registrations: unassigned queue + own; partner none.
  await q(`insert into campaign_web_registrations(reg_type,full_name,mobile,village,district,assigned_to) values('home','Queue Q','9876500001','V','Amreli',null),('home','Mine M','9876500002','V','Amreli','${CALLER}'),('home','Theirs T','9876500003','V','Amreli','${CALLER2}')`)
  const regs=async who=>(await as(who,()=>q('select full_name from campaign_web_registrations order by full_name'))).map(r=>r.full_name)
  assert.deepEqual(await regs(CALLER),['Mine M','Queue Q'])
  assert.deepEqual(await regs(PARTNER),[])
  assert.equal((await regs(MANAGER)).length,3)
  assert.equal(await as(CALLER,async()=>(await q(`update campaign_web_registrations set assigned_to='${CALLER}' where full_name='Queue Q' returning id`)).length),1,'tele-caller can take a registration from the queue')
  assert.ok(await fails(CALLER,`update campaign_web_registrations set assigned_to='${CALLER2}' where full_name='Mine M'`),'cannot push own registration onto someone else')

  // Roles exist with the agreed rights.
  const perms=async role=>(await q("select concat(can_view::int,can_create::int,can_edit::int,can_delete::int,can_export::int) p from admin_role_permissions where role_key=$1 and module_key='campaigns'",[role]))[0].p
  assert.equal(await perms('tele_caller'),'11100');assert.equal(await perms('camp_planner'),'11100');assert.equal(await perms('registration_partner'),'10100')
 }finally{await db.close()}
})
