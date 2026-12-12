import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

const dir=new URL('../supabase/migrations/',import.meta.url)
async function setup(){
 const db=new PGlite()
 await db.exec(await readFile(new URL('./fixtures/custom-pricing-schema.sql',import.meta.url),'utf8'))
 await db.exec(await readFile(new URL('./fixtures/catalogue-cost-permissions.sql',import.meta.url),'utf8'))
 await db.exec(`create table if not exists public.admin_modules(module_key text primary key,label text,description text,route text,sort_order int);
  do $$ begin begin alter table public.admin_role_permissions add primary key(role_key,module_key); exception when others then null; end; end $$;
  create table if not exists public.admin_role_definitions(role_key text primary key,name text,description text,sort_order int,is_system boolean);
  do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if; end $$;`)
 const names=await readdir(dir)
 const sql=await readFile(new URL(names.find(n=>n.endsWith('_warranty_service.sql')),dir),'utf8')
 await db.exec(sql);await db.exec(sql) // runs twice cleanly
 return db
}
const call=async(db,fn,args)=>{try{const r=await db.query(`select public.${fn} as r`,args);return {data:r.rows[0].r}}catch(e){return {error:e.message}}}
const base={customer_name:'Ramesh Patel',mobile:'9876543210',product_type:'inverter',issue_category:'no_power',description:'Inverter shows error and no generation since 2 days',consent:true,village:'Khambha',district:'Amreli'}

test('submit → track → staff update → reply/reopen → rate',async()=>{
 const db=await setup()
 try{
  const sub=await call(db,'submit_warranty_claim($1::jsonb)',[JSON.stringify(base)])
  assert.ok(sub.data.ok);assert.match(sub.data.claim_no,/^W[A-Z0-9]{6}$/)
  const no=sub.data.claim_no
  const dup=await call(db,'submit_warranty_claim($1::jsonb)',[JSON.stringify(base)]);assert.equal(dup.data.claim_no,no);assert.equal(dup.data.duplicate,true)
  const row=(await db.query(`select priority,status,sla_due-created_at as sla from warranty_claims where claim_no=$1`,[no])).rows[0]
  assert.equal(row.priority,'urgent');assert.equal(row.status,'new')
  // wrong mobile → not found
  assert.match((await call(db,'track_warranty_claim($1,$2)',[no,'9999999999'])).error,/not_found/)
  let t=(await call(db,'track_warranty_claim($1,$2)',[no.toLowerCase(),'+91 98765 43210'])).data
  assert.equal(t.status,'new');assert.equal(t.events.length,1);assert.equal(t.customer_name,'Ramesh')
  // staff moves it on: visit + resolved → timeline shows to customer, first response set
  await db.query(`update warranty_claims set status='visit_scheduled',visit_at=now()+interval '1 day' where claim_no=$1`,[no])
  await db.query(`update warranty_claims set status='resolved',resolution='Replaced inverter fuse',coverage='covered' where claim_no=$1`,[no])
  const r2=(await db.query(`select first_response_at,resolved_at from warranty_claims where claim_no=$1`,[no])).rows[0];assert.ok(r2.first_response_at&&r2.resolved_at)
  t=(await call(db,'track_warranty_claim($1,$2)',[no,'9876543210'])).data
  assert.equal(t.status,'resolved');assert.equal(t.resolution,'Replaced inverter fuse');assert.ok(t.can_reopen)
  assert.deepEqual(t.events.map(e=>e.type),['created','status','visit','status'])
  // customer says it is not fixed → reopened, priority raised
  assert.ok((await call(db,'reply_warranty_claim($1,$2,$3,$4)',[no,'9876543210','Problem came back',true])).data.ok)
  const r3=(await db.query(`select status,reopen_count from warranty_claims where claim_no=$1`,[no])).rows[0];assert.equal(r3.status,'acknowledged');assert.equal(r3.reopen_count,1)
  assert.match((await call(db,'rate_warranty_claim($1,$2,$3,$4)',[no,'9876543210',5,'ok'])).error,/not_resolved/)
  await db.query(`update warranty_claims set status='closed' where claim_no=$1`,[no])
  assert.ok((await call(db,'rate_warranty_claim($1,$2,$3,$4)',[no,'9876543210',5,'Very good service'])).data.ok)
  assert.equal((await db.query(`select rating from warranty_claims where claim_no=$1`,[no])).rows[0].rating,5)
 }finally{await db.close()}
})

test('validation and limits',async()=>{
 const db=await setup()
 try{
  for(const [patch,code] of [[{mobile:'12345'},'invalid_mobile'],[{customer_name:'A'},'invalid_name'],[{product_type:'tv'},'invalid_product'],[{description:'x'},'invalid_description'],[{consent:false},'consent_required']])
   assert.match((await call(db,'submit_warranty_claim($1::jsonb)',[JSON.stringify({...base,...patch})])).error,new RegExp(code))
  const products=['solar_panel','acdb_dcdb','structure','cable_wiring','earthing_la']
  for(const p of products)assert.ok((await call(db,'submit_warranty_claim($1::jsonb)',[JSON.stringify({...base,mobile:'9123456789',product_type:p,issue_category:'other'})])).data.ok)
  assert.match((await call(db,'submit_warranty_claim($1::jsonb)',[JSON.stringify({...base,mobile:'9123456789',product_type:'battery'})])).error,/too_many/)
  const pr=(await db.query(`select distinct priority from warranty_claims where mobile='9123456789'`)).rows.map(r=>r.priority);assert.deepEqual(pr,['normal'])
 }finally{await db.close()}
})
