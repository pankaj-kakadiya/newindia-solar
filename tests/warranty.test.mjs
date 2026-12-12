import test from 'node:test'
import assert from 'node:assert/strict'
const W=await import('../lib/warranty.ts')
const now=Date.parse('2026-12-13T12:00:00+05:30')
const h=n=>new Date(now+n*3600_000).toISOString()
const rows=[
 {id:'a',claim_no:'WAAAAAA',customer_name:'Ramesh Patel',mobile:'9876543210',district:'Amreli',village:'Khambha',product_type:'inverter',issue_category:'no_power',status:'new',priority:'urgent',sla_due:h(-2),created_at:h(-26),brand:'Growatt'},
 {id:'b',claim_no:'WBBBBBB',customer_name:'Kanta Ben',mobile:'9123456789',district:'Rajkot',product_type:'solar_panel',issue_category:'low_generation',status:'visit_scheduled',priority:'normal',sla_due:h(30),visit_at:h(2),created_at:h(-40),assigned_to:'me',first_response_at:h(-38)},
 {id:'c',claim_no:'WCCCCCC',customer_name:'Bharat Vala',mobile:'9000000001',district:'Amreli',product_type:'acdb_dcdb',issue_category:'tripping',status:'resolved',priority:'normal',sla_due:h(-100),created_at:h(-170),resolved_at:h(-50),first_response_at:h(-160),rating:4},
 {id:'d',claim_no:'WDDDDDD',customer_name:'Hiren Joshi',mobile:'9000000002',product_type:'inverter',issue_category:'error_code',status:'with_manufacturer',priority:'high',sla_due:h(5),created_at:h(-60),first_response_at:h(-10),reopen_count:1,manufacturer_ticket:'GRW-778'},
]
const codes=(f)=>W.filterClaims(rows,{...W.DEFAULT_CLAIM_FILTERS,...f},'me',now).map(r=>r.claim_no)

test('views, filters, search and urgent-first sort',()=>{
 assert.deepEqual(codes({}),['WAAAAAA','WDDDDDD','WBBBBBB'])
 assert.deepEqual(codes({view:'overdue'}),['WAAAAAA'])
 assert.deepEqual(codes({view:'today_visits'}),['WBBBBBB'])
 assert.deepEqual(codes({view:'manufacturer'}),['WDDDDDD'])
 assert.deepEqual(codes({view:'resolved'}),['WCCCCCC'])
 assert.deepEqual(codes({view:'reopened'}),['WDDDDDD'])
 assert.deepEqual(codes({view:'all',product:'inverter',sort:'newest'}),['WAAAAAA','WDDDDDD'])
 assert.deepEqual(codes({owner:'me'}),['WBBBBBB']);assert.deepEqual(codes({owner:'none'}),['WAAAAAA','WDDDDDD'])
 assert.deepEqual(codes({view:'all',q:'grw-778'}),['WDDDDDD']);assert.deepEqual(codes({view:'all',q:'3456789'}),['WBBBBBB'])
 assert.deepEqual(codes({view:'all',district:'Amreli',sort:'oldest'}),['WCCCCCC','WAAAAAA'])
})
test('counts and SLA text',()=>{
 const k=W.claimCounts(rows,now)
 assert.equal(k.open,3);assert.equal(k.new,1);assert.equal(k.overdue,1);assert.equal(k.todayVisits,1);assert.equal(k.manufacturer,1);assert.equal(k.avgRating,4);assert.equal(k.reopened,1)
 assert.equal(k.medianResolveDays,5);assert.equal(k.onTimePct,100)
 assert.equal(W.slaText(rows[0],now),'2 h late');assert.equal(W.slaText(rows[1],now),'30 h left');assert.equal(W.slaText(rows[2],now),'')
})
test('claim number and mobile helpers, products and WhatsApp text',()=>{
 assert.equal(W.normalizeClaimNo('wk7m 2q9'),'WK7M2Q9');assert.equal(W.normalizeClaimNo('k7m2q9'),'WK7M2Q9')
 assert.ok(W.CLAIM_NO_RE.test('WK7M2Q9'));assert.ok(!W.CLAIM_NO_RE.test('WO0I1L2'))
 assert.equal(W.normalizeMobile10('+91 98765-43210'),'9876543210');assert.ok(W.isMobile('9876543210'));assert.ok(!W.isMobile('5876543210'))
 for(const p of W.PRODUCTS)for(const i of p.issues)assert.ok(W.ISSUES[i],`${p.key}:${i}`)
 assert.equal(new Set(W.PRODUCTS.map(p=>p.key)).size,W.PRODUCTS.length)
 const t=W.customerUpdateText(rows[1]);assert.match(t,/WBBBBBB/);assert.match(t,/warranty\?claim=WBBBBBB/);assert.match(t,/વિઝિટ નક્કી/)
})
