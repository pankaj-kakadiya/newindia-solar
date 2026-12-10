import test from 'node:test'
import assert from 'node:assert/strict'
import {register} from 'node:module'
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!/\\\\.[a-z]+$/.test(s))return n(s+'.ts',c);throw e}}`))
const A=await import('../lib/campaign-analytics.ts')

const now=Date.parse('2026-12-10T12:00:00+05:30')
const leads=[
 {id:'a',stage:'lead',created_at:'2026-12-10T09:00:00+05:30',district:'Amreli',assigned_to:'s1',created_by:'s1',category:'general',system_kw:2.18},
 {id:'b',stage:'registered',created_at:'2026-12-01T09:00:00+05:30',district:'Amreli',assigned_to:'s1',partner_user_id:'p1',partner_assigned_at:'2026-12-02T10:00:00+05:30',process:{eligibility:{done_at:'2026-12-01'},registration:{done_at:'2026-12-05'}},system_kw:5,next_follow_up_at:'2026-12-08T10:00:00+05:30'},
 {id:'c',stage:'installed',created_at:'2026-11-01T09:00:00+05:30',district:'Bhavnagar',assigned_to:'s2'},
 {id:'d',stage:'lost',created_at:'2026-11-20T09:00:00+05:30',district:'Bhavnagar'},
]
const docs=new Map([['a',['light_bill','aadhaar','bank_proof','photo','roof_photo','property_proof'].map(doc_type=>({lead_id:'a',doc_type,status:'uploaded'}))]])
const web=[
 {id:'w1',created_at:'2026-12-10T08:00:00+05:30',status:'converted',source:'facebook',utm:{utm_campaign:'reel12'},district:'Amreli',reg_type:'home',lead_id:'a'},
 {id:'w2',created_at:'2026-12-09T08:00:00+05:30',status:'new',source:'facebook',utm:{utm_campaign:'reel12'},district:'Amreli',reg_type:'home'},
 {id:'w3',created_at:'2026-12-09T09:00:00+05:30',status:'spam',source:'google',utm:{},district:'Rajkot',reg_type:'village'},
]

test('ranges are in India time and include today',()=>{
 const r=A.rangeFor('7d',now)
 assert.equal(A.istDay(r.from),'2026-12-04');assert.equal(A.istDay(r.to-1),'2026-12-10')
 assert.ok(A.inRange('2026-12-10T23:30:00+05:30',r));assert.ok(!A.inRange('2026-12-03T23:59:00+05:30',r))
 const c=A.rangeFor('custom',now,'2026-11-01','2026-11-30');assert.ok(A.inRange('2026-11-30T22:00:00+05:30',c));assert.ok(!A.inRange('2026-12-01T00:10:00+05:30',c))
})
test('daily series counts both sources per India day',()=>{
 const rows=A.dailySeries(web,leads,A.rangeFor('7d',now))
 assert.equal(rows.length,7);assert.deepEqual(rows.at(-1),{day:'2026-12-10',web:1,households:1});assert.equal(rows.at(-2).web,2)
})
test('source breakdown with conversion and spam',()=>{
 const b=A.breakdown(web,w=>w.source)
 assert.deepEqual(b.map(r=>[r.key,r.regs,r.converted,r.spam]),[['facebook',2,1,0],['google',1,0,1]])
 assert.equal(b[0].rate,0.5)
})
test('funnel stages count households that reached them (lost excluded)',()=>{
 const f=A.funnel(leads,docs)
 assert.deepEqual(f.map(r=>r.n),[4,1,2,1,1,1,0,0])
 assert.equal(f[2].ofTotal,0.5)
})
test('step durations, waiting and stuck',()=>{
 const st=A.stepStats(leads,now)
 assert.equal(st[0].waiting,1,'household a waits at step 1');assert.equal(st[0].stuck,0)
 assert.equal(st[1].avgDays,4,'registration took 4 days after eligibility');assert.equal(st[2].waiting,1,'b waits at step 3')
 assert.equal(st[2].stuck,0,'5 days since registration is not stuck');assert.equal(A.stepStats(leads,now,3)[2].stuck,1)
})
test('groups, staff and partner',()=>{
 const g=A.groupLeads(leads,docs,l=>l.district);assert.deepEqual(g.map(x=>[x.key,x.households,x.registered,x.lost]),[['Amreli',2,1,0],['Bhavnagar',2,1,1]])
 const acts=[{lead_id:'a',activity_type:'call',created_by:'s1',created_at:'2026-12-10T10:00:00+05:30'},{lead_id:'a',activity_type:'call',created_by:'s1',created_at:'2026-10-01T10:00:00+05:30'}]
 const s=A.staffStats(['s1','s2','s3'],leads,acts,[],A.rangeFor('7d',now),now)
 assert.deepEqual(s.map(x=>[x.id,x.assigned,x.added,x.calls,x.overdue]),[['s1',2,1,1,1],['s2',1,0,0,0]],'staff with nothing are left out; old calls are outside the range')
 const p=A.partnerStats(['p1'],leads,docs)[0];assert.equal(p.handed,1);assert.equal(p.registered,1);assert.ok(Math.abs(p.avgDays-2.9)<0.2)
})
