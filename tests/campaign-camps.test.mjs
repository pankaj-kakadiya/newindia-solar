import test from 'node:test'
import assert from 'node:assert/strict'
import {register} from 'node:module'
import {readFile,readdir} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!/\\.[a-z]+$/.test(s))return n(s+'.ts',c);throw e}}`))
const {filterCamps,DEFAULT_CAMP_FILTERS:D,campPrep,campCounts,relDay,daysTo,activeCampFilters,CHECKLIST}=await import('../lib/campaign-camp-filters.ts')

const now=new Date('2026-12-10T06:00:00Z') // 11:30 IST
const all=Object.fromEntries(CHECKLIST.map(([k])=>[k,true]))
const camps=[
 {id:'a',camp_code:'C01',camp_date:'2026-12-10',village:'Khambha',taluka:'Khambha',district:'Amreli',status:'announced',planner_id:'p1',checklist:all,sarpanch_phone:'9876543210'},
 {id:'b',camp_code:'C02',camp_date:'2026-12-14',village:'Dhari',taluka:'Dhari',district:'Amreli',status:'planned',planner_id:null,checklist:{sarpanch:true}},
 {id:'c',camp_code:'C03',camp_date:'2026-12-01',village:'Una',taluka:'Una',district:'Gir Somnath',status:'completed',planner_id:'p1',attendance:80},
 {id:'d',camp_code:'C04',camp_date:null,village:'Gondal',taluka:'Gondal',district:'Rajkot',status:'planned',planner_id:'p2'},
 {id:'e',camp_code:'C05',camp_date:'2026-12-11',village:'Lathi',taluka:'Lathi',district:'Amreli',status:'cancelled'},
]
const leads={a:3,c:40}
const stats=id=>({leads:leads[id]||0,registered:id==='c'?25:0,commissioned:0})
const codes=f=>filterCamps(camps,{...D,...f},{me:'p1',stats,now}).map(c=>c.camp_code)

test('smart order: today, upcoming soonest, undated, past, cancelled last',()=>{
 assert.deepEqual(codes({}),['C01','C02','C04','C03','C05'])
})
test('filters: when, status, planner, prep, households, district, search',()=>{
 assert.deepEqual(codes({when:'today'}),['C01'])
 assert.deepEqual(codes({when:'week'}),['C01','C02','C05'])
 assert.deepEqual(codes({when:'upcoming'}),['C01','C02','C04'])
 assert.deepEqual(codes({when:'past'}),['C03'])
 assert.deepEqual(codes({when:'nodate'}),['C04'])
 assert.deepEqual(codes({when:'custom',from:'2026-12-11',to:'2026-12-31'}),['C02','C05'])
 assert.deepEqual(codes({status:'active'}),['C01','C02','C04'])
 assert.deepEqual(codes({planner:'me'}),['C01','C03'])
 assert.deepEqual(codes({planner:'none'}),['C02','C05'])
 assert.deepEqual(codes({prep:'complete'}),['C01'])
 assert.deepEqual(codes({leads:'with'}),['C01','C03'])
 assert.deepEqual(codes({district:'Rajkot'}),['C04'])
 assert.deepEqual(codes({q:'dhari'}),['C02']);assert.deepEqual(codes({q:'54321'}),['C01'])
 assert.deepEqual(codes({sort:'leads'}).slice(0,2),['C03','C01'])
 assert.equal(activeCampFilters({...D,status:'active',when:'week'}),2)
})
test('counts, preparation and relative dates',()=>{
 const k=campCounts(camps,stats,now)
 assert.deepEqual({today:k.today,week:k.week,upcoming:k.upcoming,prep:k.prepMissing,noPlanner:k.noPlanner,completed:k.completed,leads:k.leads},{today:1,week:2,upcoming:3,prep:2,noPlanner:1,completed:1,leads:43})
 assert.deepEqual(campPrep(camps[1]),{done:1,total:CHECKLIST.length,complete:false})
 assert.equal(relDay(camps[0],now),'Today');assert.equal(relDay(camps[1],now),'In 4 days');assert.equal(relDay(camps[2],now),'9 days ago');assert.equal(daysTo(camps[3],now),null)
})

test('database: camps, venues and villages accept any district after the update',async()=>{
 const db=new PGlite()
 try{
  await db.exec(await readFile(new URL('./fixtures/custom-pricing-schema.sql',import.meta.url),'utf8'))
  await db.exec(await readFile(new URL('./fixtures/catalogue-cost-permissions.sql',import.meta.url),'utf8'))
  await db.exec(`create table public.admin_modules(module_key text primary key,label text,description text,route text,sort_order int);
   alter table public.admin_role_permissions add primary key(role_key,module_key);
   create table public.admin_role_definitions(role_key text primary key,name text,description text,sort_order int,is_system boolean);
   do $$ begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if; end $$;`)
  const dir=new URL('../supabase/migrations/',import.meta.url),names=await readdir(dir)
  const m=async suffix=>db.exec(await readFile(new URL(names.find(n=>n.endsWith(suffix)),dir),'utf8'))
  await m('_surya_ghar_village_campaign.sql');await m('_campaign_villages_venues.sql')
  await assert.rejects(db.query(`insert into campaign_camps(camp_code,village,district) values('R1','Gondal','Rajkot')`))
  await m('_campaign_any_district.sql');await m('_campaign_any_district.sql')
  await db.query(`insert into campaign_camps(camp_code,village,district) values('R1','Gondal','Rajkot')`)
  await db.query(`insert into campaign_venues(district,village,name) values('Rajkot','Gondal','Prathmik Shala')`)
  await db.query(`insert into geo_villages(district,taluka,name_en) values('Rajkot','Gondal','Bandra')`)
  await assert.rejects(db.query(`insert into campaign_camps(camp_code,village,district) values('R2','X',' ')`))
 }finally{await db.close()}
})

test('next camp IDs continue the highest Cnn and skip used ones',async()=>{
 const {nextCampCodes}=await import('../lib/campaign-camp-filters.ts')
 assert.deepEqual(nextCampCodes([],2),['C01','C02'])
 assert.deepEqual(nextCampCodes([{camp_code:'C01'},{camp_code:'C07'},{camp_code:'AMR-1'}],3),['C08','C09','C10'])
 assert.deepEqual(nextCampCodes([{camp_code:'c99'}],1),['C100'])
})

test('target pace: on track, behind, overdue, achieved, no date',async()=>{
 const {targetPace}=await import('../lib/campaign-targets.ts')
 const now=new Date('2026-12-10T12:00:00+05:30')
 const t={target_value:100,due_date:'2027-01-09',created_at:'2026-11-10T00:00:00+05:30'} // half-way in time
 assert.equal(targetPace(t,50,now).status,'on_track');assert.equal(targetPace(t,30,now).status,'behind')
 assert.equal(targetPace(t,30,now).daysLeft,31);assert.equal(targetPace(t,30,now).perDay,2.3)
 assert.equal(targetPace(t,100,now).status,'done');assert.equal(targetPace({...t,due_date:'2026-12-01'},10,now).status,'overdue')
 assert.equal(targetPace({target_value:10},3,now).status,'no_date');assert.equal(targetPace({target_value:10},3,now).pct,30)
})

test('days at current step',async()=>{
 const {daysAtCurrentStep}=await import('../lib/campaign-analytics.ts')
 const now=Date.parse('2026-12-10T12:00:00+05:30')
 assert.equal(daysAtCurrentStep({id:'a',stage:'lead',created_at:'2026-12-01T10:00:00+05:30'},now),9)
})
