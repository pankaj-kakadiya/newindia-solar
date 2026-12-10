import test from 'node:test'
import assert from 'node:assert/strict'
import {register} from 'node:module'
import {readFile,readdir} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!/\\.[a-z]+$/.test(s))return n(s+'.ts',c);throw e}}`))
const {parseKw,isListedSize,sourceLabel,sourceDetailLabel,campaignTaluka,saveLeadCompat,LEAD_SOURCES}=await import('../lib/campaign-lead-entry.ts')
const {metricActual}=await import('../lib/surya-ghar-campaign.ts')

test('typed system size: 0.5–10 kW, two decimals, kW suffix and comma accepted',()=>{
 assert.equal(parseKw('3.5'),3.5);assert.equal(parseKw('4,36 kW'),4.36);assert.equal(parseKw('2.185'),2.19);assert.equal(parseKw(' 10 '),10)
 for(const bad of ['','abc','0.2','10.5','-3','3..5'])assert.equal(parseKw(bad),null,bad)
 assert.ok(isListedSize('2.18'));assert.ok(isListedSize(3));assert.ok(!isListedSize('3.5'))
})

test('lead sources: labels, detail box, old keys still readable',()=>{
 assert.equal(sourceLabel('referral'),'Referral (customer / friend)');assert.equal(sourceLabel('instagram'),'Instagram');assert.equal(sourceLabel('xyz'),'xyz');assert.equal(sourceLabel(null),'—')
 assert.ok(sourceDetailLabel('agent'));assert.equal(sourceDetailLabel('website'),null)
 assert.equal(new Set(LEAD_SOURCES.map(s=>s.key)).size,LEAD_SOURCES.length)
})

test('LGD taluka spellings map to the campaign spelling in the 3 districts only',()=>{
 assert.equal(campaignTaluka('Amreli','Savar Kundla'),'Savarkundla');assert.equal(campaignTaluka('Rajkot','Gondal'),'Gondal')
})

test('metrics: "Other" counts every district outside the campaign districts',()=>{
 const leads=[{stage:'lead',district:'Amreli'},{stage:'lead',district:'Rajkot'},{stage:'lead',district:'Other'}]
 assert.equal(metricActual('leads',leads,[],'Other'),2);assert.equal(metricActual('leads',leads,[],'Amreli'),1)
})

const migrations=new URL('../supabase/migrations/',import.meta.url)
const migration=async suffix=>readFile(new URL((await readdir(migrations)).find(n=>n.endsWith(suffix)),migrations),'utf8')

test('database: before the update the save falls back; after it, any district and source details are kept',async()=>{
 const db=new PGlite()
 try{
  await db.exec(await readFile(new URL('./fixtures/custom-pricing-schema.sql',import.meta.url),'utf8'))
  await db.exec(await readFile(new URL('./fixtures/catalogue-cost-permissions.sql',import.meta.url),'utf8'))
  await db.exec(`create table public.admin_modules(module_key text primary key,label text,description text,route text,sort_order int);
   alter table public.admin_role_permissions add primary key(role_key,module_key);
   create table public.admin_role_definitions(role_key text primary key,name text,description text,sort_order int,is_system boolean);
   do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if; end $$;`)
  await db.exec(await migration('_surya_ghar_village_campaign.sql'))
  const exec=async p=>{const cols=Object.keys(p);try{const r=await db.query(`insert into campaign_leads(${cols.join(',')}) values(${cols.map((_,i)=>`$${i+1}`).join(',')}) returning *`,cols.map(c=>p[c]));return {data:r.rows[0],error:null}}catch(e){return {data:null,error:{message:e.message}}}}
  const p={full_name:'Ramesh',district:'Rajkot',taluka:'Gondal',village:'Bandra',lead_source:'referral',lead_source_detail:'Jayesh, Khambha',notes:null}
  const old=await saveLeadCompat(p,exec)
  assert.equal(old.error,null);assert.ok(old.fellBack);assert.equal(old.data.district,'Other');assert.match(old.data.notes,/District: Rajkot/);assert.match(old.data.notes,/Source: Jayesh, Khambha/)
  for(let i=0;i<2;i++)await db.exec(await migration('_campaign_lead_entry.sql'))
  const now=await saveLeadCompat(p,exec)
  assert.equal(now.error,null);assert.ok(!now.fellBack);assert.equal(now.data.district,'Rajkot');assert.equal(now.data.lead_source_detail,'Jayesh, Khambha');assert.equal(now.data.notes,null)
  assert.ok((await exec({full_name:'X',district:'  '})).error,'blank district still refused')
  assert.ok((await exec({full_name:'X',district:'Amreli',system_kw:12})).error,'over 10 kW refused')
 }finally{await db.close()}
})
