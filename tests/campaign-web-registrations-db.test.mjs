import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

const id=n=>`30000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const ADMIN=id(1),SALES=id(2),GENERAL=id(3)
const migrations=new URL('../supabase/migrations/',import.meta.url)
const migration=async suffix=>readFile(new URL((await readdir(migrations)).find(name=>name.endsWith(suffix)),migrations),'utf8')

test('website registrations: public submit only through the function, campaign staff work them',async()=>{
 const db=new PGlite()
 try{
  await db.exec(await readFile(new URL('./fixtures/custom-pricing-schema.sql',import.meta.url),'utf8'))
  await db.exec(await readFile(new URL('./fixtures/catalogue-cost-permissions.sql',import.meta.url),'utf8'))
  await db.exec(`create table public.admin_modules(module_key text primary key,label text,description text,route text,sort_order int);
   alter table public.admin_role_permissions add primary key(role_key,module_key);
   do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if; end $$;
   insert into profiles values ('${ADMIN}','admin',null,'active'),('${SALES}','staff','sales','active'),('${GENERAL}','staff','general','active');`)
  await db.exec(await migration('_surya_ghar_village_campaign.sql'))
  await db.exec(await migration('_campaign_web_registrations.sql'))
  await db.exec(await migration('_campaign_web_registrations.sql')) // re-runnable
  await db.exec(await migration('_web_registration_village_codes.sql'))
  await db.exec(await migration('_web_registration_village_codes.sql')) // re-runnable
  const q=async(sql,args=[])=>(await db.query(sql,args)).rows
  async function as(who,fn){await db.exec('begin');try{if(who==='anon'){await db.exec('set local role anon')}else{await q("select set_config('request.jwt.claim.sub',$1,true)",[who]);await db.exec('set local role authenticated')}const r=await fn();await db.exec('commit');return r}catch(e){await db.exec('rollback');throw e}}
  const fails=async(who,sql,args=[])=>{try{await as(who,()=>q(sql,args));return false}catch(e){return e.message||true}}
  const submit=(p)=>as('anon',async()=>(await q('select public.submit_campaign_registration($1::jsonb) r',[JSON.stringify(p)]))[0].r)
  const base={reg_type:'home',full_name:'Ramesh Patel',mobile:'98765 43210',village:'Khambha',taluka:'Khambha',district:'Amreli',consent:true,monthly_bill:'1500',system_kw:'2.18',category:'sc',utm:{utm_source:'facebook',utm_campaign:'reel12'}}

  const first=await submit(base)
  assert.equal(first.ok,true);assert.equal(first.duplicate,false)
  const again=await submit(base)
  assert.equal(again.id,first.id,'a double tap returns the same registration');assert.equal(again.duplicate,true)
  const village=await submit({...base,reg_type:'village',role:'sarpanch',homes_estimate:'50–100',district_code:'447',taluka_code:'3812',village_code:'516101',village_gu:'ખાંભા',village_custom:true})
  assert.notEqual(village.id,first.id)

  for(const [bad,code] of [[{mobile:'12345'},'invalid_mobile'],[{full_name:'R'},'invalid_name'],[{village:''},'invalid_village'],[{consent:false},'consent_required'],[{reg_type:'shop'},'invalid_type']]){
   const msg=await fails('anon','select public.submit_campaign_registration($1::jsonb)',[JSON.stringify({...base,...bad})])
   assert.match(String(msg),new RegExp(code))
  }
  assert.ok(await fails('anon','select * from campaign_web_registrations'),'visitors cannot read registrations')
  assert.ok(await fails('anon',"insert into campaign_web_registrations(reg_type,full_name,mobile,village,district) values('home','X Y','9876543210','A','B')"),'visitors cannot insert directly')

  const row=(await as(SALES,()=>q('select * from campaign_web_registrations where id=$1',[first.id])))[0]
  assert.equal(row.mobile,'9876543210');assert.equal(row.category,'sc');assert.equal(row.monthly_bill,1500);assert.equal(row.utm.utm_source,'facebook');assert.equal(row.status,'new')
  assert.equal(await as(GENERAL,async()=>(await q('select count(*)::int c from campaign_web_registrations'))[0].c),0,'staff without campaign rights see nothing')
  await as(SALES,()=>q("update campaign_web_registrations set status='contacted' where id=$1",[first.id]))
  assert.ok(await fails(SALES,"update campaign_web_registrations set status='maybe'"),'known statuses only')
  assert.equal(await as(SALES,async()=>(await q('delete from campaign_web_registrations returning id')).length),0,'sales cannot delete')

  const vrow=(await as(SALES,()=>q('select district_code,taluka_code,village_code,village_gu,village_custom from campaign_web_registrations where id=$1',[village.id])))[0]
  assert.deepEqual(vrow,{district_code:'447',taluka_code:'3812',village_code:'516101',village_gu:'ખાંભા',village_custom:false},'LGD codes stored; a picked village is never marked custom')
  const typed=await submit({...base,village:'Navu Gam',village_custom:true,village_code:'abc'})
  assert.equal((await as(SALES,()=>q('select village_custom,village_code from campaign_web_registrations where id=$1',[typed.id])))[0].village_custom,true,'typed village is flagged')

  // Five per mobile per day.
  for(let i=0;i<2;i++)await submit({...base,village:`V${i}`})
  assert.match(String(await fails('anon','select public.submit_campaign_registration($1::jsonb)',[JSON.stringify({...base,village:'V9'})])),/too_many/)
 }finally{await db.close()}
})
