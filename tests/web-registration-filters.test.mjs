import test from 'node:test'
import assert from 'node:assert/strict'
import {filterRegistrations,DEFAULT_REG_FILTERS as D,systemSize,activeFilterCount,countBy,chunk} from '../lib/web-registration-filters.ts'

const now=new Date('2026-12-10T12:00:00+05:30')
const rows=[
 {id:'a',reg_type:'home',full_name:'Ramesh Patel',mobile:'9876543210',village:'Gondal',taluka:'Gondal',district:'Rajkot',status:'new',source:'website',utm:{utm_campaign:'abhiyan_yt_leads'},bill_band:'₹3,000+',created_at:'2026-12-10T09:00:00+05:30'},
 {id:'b',reg_type:'village',full_name:'Bhikhabhai Sarpanch',mobile:'9988776655',village:'Talala',taluka:'Talala',district:'Gir Somnath',status:'contacted',source:'website',utm:{},created_at:'2026-12-05T09:00:00+05:30',village_custom:true},
 {id:'c',reg_type:'home',full_name:'Asha Ben',mobile:'9123456780',village:'Amreli',taluka:'Amreli',district:'Amreli',status:'spam',source:'share',utm:{utm_campaign:'abhiyan_yt_leads'},system_kw:2.18,lead_id:'L1',category:'sc',created_at:'2026-11-01T09:00:00+05:30',notes:'called twice'},
]
const ids=f=>filterRegistrations(rows,{...D,...f},now).map(r=>r.id)

test('default view shows open registrations, newest first',()=>{assert.deepEqual(ids({}),['a','b'])})
test('every filter narrows the list',()=>{
 assert.deepEqual(ids({status:'all',type:'village'}),['b'])
 assert.deepEqual(ids({status:'spam'}),['c'])
 assert.deepEqual(ids({status:'all',district:'Rajkot'}),['a'])
 assert.deepEqual(ids({status:'all',taluka:'Talala'}),['b'])
 assert.deepEqual(ids({status:'all',source:'share'}),['c'])
 assert.deepEqual(ids({status:'all',campaign:'abhiyan_yt_leads'}),['a','c'])
 assert.deepEqual(ids({status:'all',campaign:'__none'}),['b'])
 assert.deepEqual(ids({status:'all',category:'sc'}),['c'])
 assert.deepEqual(ids({status:'all',size:'big'}),['a'])
 assert.deepEqual(ids({status:'all',size:'standard'}),['c'])
 assert.deepEqual(ids({status:'all',size:'unknown'}),['b'])
 assert.deepEqual(ids({status:'all',lead:'converted'}),['c'])
 assert.deepEqual(ids({status:'all',lead:'not_converted'}),['a','b'])
 assert.deepEqual(ids({status:'all',village:'typed'}),['b'])
 assert.deepEqual(ids({status:'all',date:'today'}),['a'])
 assert.deepEqual(ids({status:'all',date:'7d'}),['a','b'])
 assert.deepEqual(ids({status:'all',date:'custom',from:'2026-11-01',to:'2026-11-30'}),['c'])
})
test('search matches names, villages, notes and partial mobile numbers',()=>{
 assert.deepEqual(ids({status:'all',q:'asha'}),['c'])
 assert.deepEqual(ids({status:'all',q:'twice'}),['c'])
 assert.deepEqual(ids({status:'all',q:'98765'}),['a'])
 assert.deepEqual(ids({status:'all',q:'talala'}),['b'])
})
test('sorting',()=>{
 assert.deepEqual(ids({status:'all',sort:'oldest'}),['c','b','a'])
 assert.deepEqual(ids({status:'all',sort:'name'}),['c','b','a'])
})
test('helpers',()=>{
 assert.equal(systemSize({system_kw:3}),'big')
 assert.equal(systemSize({monthly_bill:1800}),'big')
 assert.equal(systemSize({bill_band:'₹500–1,500'}),'standard')
 assert.equal(activeFilterCount(D),0)
 assert.equal(activeFilterCount({...D,q:'x',district:'Rajkot',size:'big'}),2)
 assert.deepEqual(countBy(rows,r=>r.utm?.utm_campaign),[['abhiyan_yt_leads',2]])
 assert.deepEqual(chunk([1,2,3,4,5],2),[[1,2],[3,4],[5]])
})
