import test from 'node:test'
import assert from 'node:assert/strict'
import {register} from 'node:module'
// lib files import each other without the .ts extension (Next.js style); add it for Node's loader.
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!/\\.[a-z]+$/.test(s))return n(s+'.ts',c);throw e}}`))
const {docSummary,requiredRegistrationDocs,docPath,docsByLead}=await import('../lib/campaign-documents.ts')
const {filterLeads,DEFAULT_LEAD_FILTERS:D,followState,leadSize,activeLeadFilters}=await import('../lib/campaign-lead-filters.ts')

test('required documents depend on category; rejected counts as missing',()=>{
 assert.equal(requiredRegistrationDocs({category:'general'}).length,6)
 assert.ok(requiredRegistrationDocs({category:'sc'}).includes('caste_certificate'))
 const all=['light_bill','aadhaar','bank_proof','photo','roof_photo','property_proof'].map(doc_type=>({doc_type,status:'uploaded'}))
 assert.equal(docSummary({category:'general'},all).state,'complete')
 assert.equal(docSummary({category:'st'},all).state,'partial','ST also needs the certificate')
 const rej=all.map(d=>d.doc_type==='aadhaar'?{...d,status:'rejected'}:d)
 const s=docSummary({category:'general'},rej);assert.deepEqual(s.missing,['aadhaar']);assert.deepEqual(s.rejected,['aadhaar'])
 assert.equal(docSummary({category:'general'},[]).state,'none')
 assert.deepEqual(docSummary({category:'general',stage:'installed'},all).installMissing.length,5,'installation photos expected once installed')
 assert.match(docPath('11111111-1111-4111-8111-111111111111','aadhaar','image/jpeg','abc'),/^11111111-1111-4111-8111-111111111111\/aadhaar-abc\.jpg$/)
 assert.equal(docsByLead([{lead_id:'a'},{lead_id:'b'},{lead_id:'a'}]).get('a').length,2)
})

test('household filters: owner, partner, step, documents, follow-up, size, dates',()=>{
 const now=new Date('2026-12-10T12:00:00+05:30')
 const rows=[
  {id:'1',full_name:'Asha',mobile:'9876543210',district:'Amreli',taluka:'Khambha',stage:'lead',assigned_to:'me',created_at:'2026-12-10T09:00:00+05:30',next_follow_up_at:'2026-12-09T10:00:00+05:30',system_kw:2.18,lead_source:'village_camp',camp_id:'c1'},
  {id:'2',full_name:'Bharat',mobile:'9988776655',district:'Bhavnagar',stage:'registered',assigned_to:'x',partner_user_id:'p',created_at:'2026-12-01T09:00:00+05:30',next_follow_up_at:'2026-12-10T15:00:00+05:30',system_kw:5,lead_source:'website',portal_application_no:'NP-77'},
  {id:'3',full_name:'Chetan',district:'Amreli',stage:'lost',created_at:'2026-11-01T09:00:00+05:30'},
 ]
 const docs=new Map([['1',['light_bill','aadhaar','bank_proof','photo','roof_photo','property_proof'].map(doc_type=>({doc_type,status:'uploaded'}))]])
 const ids=f=>filterLeads(rows,{...D,...f},{me:'me',docs,now}).map(r=>r.id)
 assert.deepEqual(ids({}),['1','2','3'])
 assert.deepEqual(ids({owner:'me'}),['1']);assert.deepEqual(ids({owner:'none'}),['3'])
 assert.deepEqual(ids({partner:'any'}),['2']);assert.deepEqual(ids({partner:'p'}),['2'])
 assert.deepEqual(ids({stage:'open'}),['1','2'])
 assert.deepEqual(ids({step:'1'}),['1']);assert.deepEqual(ids({step:'3'}),['2'],'a registered household is at step 3 (application)')
 assert.deepEqual(ids({docs:'complete'}),['1']);assert.deepEqual(ids({docs:'none'}),['2','3'])
 assert.deepEqual(ids({follow:'overdue'}),['1']);assert.deepEqual(ids({follow:'today'}),['2'])
 assert.deepEqual(ids({size:'big'}),['2']);assert.deepEqual(ids({size:'unknown'}),['3'])
 assert.deepEqual(ids({source:'website'}),['2']);assert.deepEqual(ids({camp:'none'}),['2','3'])
 assert.deepEqual(ids({date:'7d'}),['1']);assert.deepEqual(ids({date:'custom',from:'2026-11-01',to:'2026-11-30'}),['3'])
 assert.deepEqual(ids({q:'np-77'}),['2']);assert.deepEqual(ids({q:'98765'}),['1'])
 assert.deepEqual(ids({sort:'follow'}),['1','2','3'])
 assert.equal(followState(rows[2],now),'closed');assert.equal(leadSize(rows[0]),'standard')
 assert.equal(activeLeadFilters({...D,q:'x',owner:'me',docs:'none'}),2)
})
