import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'

const id=n=>`20000000-0000-4000-8000-${String(n).padStart(12,'0')}`
const ADMIN=id(1),SALES=id(2),GENERAL=id(3)
const migrations=new URL('../supabase/migrations/',import.meta.url)
const migration=async suffix=>readFile(new URL((await readdir(migrations)).find(name=>name.endsWith(suffix)),migrations),'utf8')

test('quotations: numbered per financial year, campaigns permission, no duplicates',async()=>{
 const db=new PGlite()
 try{
  await db.exec(await readFile(new URL('./fixtures/custom-pricing-schema.sql',import.meta.url),'utf8'))
  await db.exec(await readFile(new URL('./fixtures/catalogue-cost-permissions.sql',import.meta.url),'utf8'))
  await db.exec(`create table public.admin_modules(module_key text primary key,label text,description text,route text,sort_order int);
   alter table public.admin_role_permissions add primary key(role_key,module_key);
   insert into profiles values ('${ADMIN}','admin',null,'active'),('${SALES}','staff','sales','active'),('${GENERAL}','staff','general','active');`)
  await db.exec(await migration('_surya_ghar_village_campaign.sql'))
  await db.exec(await migration('_solar_quotations.sql'))
  await db.exec(await migration('_solar_quotations.sql')) // re-runnable
  const q=async(sql,args=[])=>(await db.query(sql,args)).rows
  async function as(who,fn){await db.exec('begin');try{await q("select set_config('request.jwt.claim.sub',$1,true)",[who]);await db.exec('set local role authenticated');const r=await fn();await db.exec('commit');return r}catch(e){await db.exec('rollback');throw e}}
  const fails=async(who,sql,args=[])=>{try{await as(who,()=>q(sql,args));return false}catch{return true}}
  const next=(who,date)=>as(who,async()=>(await q('select public.next_solar_quotation_no($1::date) n',[date]))[0].n)

  // Continues after the five quotations issued by hand; restarts each April.
  assert.equal(await next(SALES,'2026-12-06'),'NIS/RTS/2026-27/006')
  assert.equal(await next(SALES,'2027-03-31'),'NIS/RTS/2026-27/007')
  assert.equal(await next(SALES,'2027-04-01'),'NIS/RTS/2027-28/001')
  assert.equal(await fails(GENERAL,"select public.next_solar_quotation_no('2026-12-06')"),true,'staff without campaign rights cannot take numbers')

  const data=JSON.stringify({template:'village',customer:{name:'Ramesh Patel'}})
  const insert=(no,extra='')=>`insert into solar_quotations(quote_no,template,valid_until,quote_date,customer_name,mobile,kwp,price,subsidy,net,data${extra?','+extra.split('=')[0]:''}) values('${no}','village','2026-12-31','2026-12-06','Ramesh Patel','9876543210',2.18,108100,97290,10810,'${data}'${extra?','+extra.split('=')[1]:''})`
  await as(SALES,()=>q(insert('NIS/RTS/2026-27/006')))
  // A hand-typed number that already exists is skipped by the counter.
  await as(SALES,()=>q(insert('NIS/RTS/2026-27/008')))
  assert.equal(await next(SALES,'2026-12-07'),'NIS/RTS/2026-27/009','skips 008, which is already used')

  const row=(await as(SALES,()=>q("select label,status,lang,created_by from solar_quotations where quote_no='NIS/RTS/2026-27/006'")))[0]
  assert.deepEqual(row,{label:'NIS/RTS/2026-27/006 · Ramesh Patel',status:'draft',lang:'en',created_by:SALES})

  assert.equal(await fails(SALES,insert('NIS/RTS/2026-27/006')),true,'quote numbers are unique')
  assert.equal(await fails(SALES,insert('QUOTE-1')),true,'number format is enforced')
  assert.equal(await fails(SALES,"update solar_quotations set status='maybe'"),true,'known statuses only')
  assert.equal(await fails(SALES,"update solar_quotations set valid_until='2026-01-01'"),true,'valid-until cannot be before the date')
  assert.equal(await fails(SALES,"update solar_quotations set mobile='12345'"),true,'10-digit mobile')
  await as(SALES,()=>q("update solar_quotations set status='sent',lang='gu' where quote_no='NIS/RTS/2026-27/006'"))

  assert.equal(await as(GENERAL,async()=>(await q('select count(*)::int c from solar_quotations'))[0].c),0,'other staff see no quotations')
  assert.equal(await fails(GENERAL,insert('NIS/RTS/2026-27/020')),true,'other staff cannot create quotations')
  assert.equal(await as(SALES,async()=>(await q('delete from solar_quotations returning id')).length),0,'sales cannot delete quotations')
  assert.equal(await as(ADMIN,async()=>(await q("delete from solar_quotations where quote_no='NIS/RTS/2026-27/008' returning id")).length),1,'admin can delete')
  assert.equal(await fails(SALES,'select * from solar_quotation_counters'),true,'counters are not readable directly')

  // A household linked to a quotation can be deleted without losing the quotation.
  const [lead]=await q("insert into campaign_leads(full_name,district) values('Ramesh Patel','Amreli') returning id")
  await q("update solar_quotations set lead_id=$1 where quote_no='NIS/RTS/2026-27/006'",[lead.id])
  await q('delete from campaign_leads')
  assert.equal((await q("select lead_id from solar_quotations where quote_no='NIS/RTS/2026-27/006'"))[0].lead_id,null)
 }finally{await db.close()}
})
