import test from 'node:test'
import assert from 'node:assert/strict'
import {QUOTE_PRESETS,addDays,benchmarkCost,centralSubsidy,defaultInverterKw,emptyQuote,financialYear,formatQuoteNo,inr,kwpLabel,longDate,quoteFigures,quoteFileName,quoteRow,quoteWarnings,shortDate,stateTopUp,systemKwp} from '../lib/quotations.ts'

const preset=k=>JSON.parse(JSON.stringify(QUOTE_PRESETS.find(p=>p.key===k).data))

test('subsidy matches the quotations already sent',()=>{
 // [preset, kWp label, price, benchmark, central, state, subsidy, net] — from the PDFs
 const expected=[
  ['village-218','2.18',108100,108100,63240,34050,97290,10810],
  ['retail-218','2.18',113000,108100,63240,34050,97290,15710],
  ['society-218','2.18',120000,108100,63240,34050,97290,22710],
  ['society-2175','2.175',120000,107875,63150,33938,97088,22912],
  ['society-144','1.44',85000,72000,43200,21600,64800,20200],
 ]
 for(const [k,kw,price,bench,central,state,sub,net] of expected){
  const f=quoteFigures(preset(k))
  assert.deepEqual([f.kwpLabel,f.price,f.benchmark,f.central,f.state,f.subsidy,f.net],[kw,price,bench,central,state,sub,net],k)
 }
 assert.equal(quoteFigures(preset('village-218')).govtShare,90)
 assert.equal(quoteFigures(preset('retail-218')).govtShare,86)
 assert.equal(quoteFigures(preset('society-144')).govtShare,76)
})

test('subsidy rules: slabs, caps and the 2.18 kWp state limit',()=>{
 assert.equal(centralSubsidy(1),30000)
 assert.equal(centralSubsidy(3),78000)
 assert.equal(centralSubsidy(5),78000,'central is capped at 3 kW')
 assert.equal(benchmarkCost(3),145000)
 assert.equal(stateTopUp(2.18),34050)
 assert.equal(stateTopUp(2.2),0,'no state top-up above 2.18 kWp')
 assert.equal(stateTopUp(0),0)
 assert.equal(systemKwp(545,4),2.18)
 assert.equal(systemKwp(725,3),2.175)
 assert.equal(kwpLabel(2.175),'2.175');assert.equal(kwpLabel(3),'3');assert.equal(kwpLabel(2.5),'2.50');assert.equal(kwpLabel(1.44),'1.44')
 assert.equal(defaultInverterKw(2.18),2);assert.equal(defaultInverterKw(1.44),2);assert.equal(defaultInverterKw(3.27),3);assert.equal(defaultInverterKw(1.09),1)
})

test('overrides and savings',()=>{
 const d=preset('retail-218')
 d.pricing.central=60000;d.pricing.state=30000
 const f=quoteFigures(d)
 assert.equal(f.subsidy,90000);assert.equal(f.net,23000)
 const v=quoteFigures(preset('village-218'))
 assert.deepEqual(v.units,{day:9,monthLo:275,monthHi:285,yearLo:3300,yearHi:3400})
 assert.equal(v.saving.month,1600);assert.equal(v.saving.year,19500)
 assert.equal(v.paybackMonths,7)
 assert.equal(quoteFigures(preset('retail-218')).paybackMonths,10)
 const s=preset('society-218');s.customer.flats=12
 assert.deepEqual(quoteFigures(s).society,{flats:12,total:1440000,subsidy:1167480,net:272520})
})

test('warnings flag what needs fixing before sending',()=>{
 const d=emptyQuote('village')
 const w=quoteWarnings(d)
 assert.ok(w.some(x=>/customer name/.test(x)))
 d.customer.name='Ramesh';d.customer.mobile='98765'
 assert.ok(quoteWarnings(d).some(x=>/10 digits/.test(x)))
 d.customer.mobile='9876543210'
 assert.deepEqual(quoteWarnings(d),[])
 d.system.panelCount=6
 assert.ok(quoteWarnings(d).some(x=>/only up to 2.18 kWp/.test(x)))
 assert.ok(quoteWarnings(d).some(x=>/benchmark price/.test(x)),'village price no longer equals the benchmark')
 d.pricing.price=10000
 assert.ok(quoteWarnings(d).some(x=>/more than the price/.test(x)))
})

test('numbers, dates and file names',()=>{
 assert.equal(financialYear('2026-12-05'),'2026-27')
 assert.equal(financialYear('2027-03-31'),'2026-27')
 assert.equal(financialYear('2027-04-01'),'2027-28')
 assert.equal(formatQuoteNo('2026-27',6),'NIS/RTS/2026-27/006')
 assert.equal(addDays('2026-12-05',7),'2026-12-12')
 assert.equal(addDays('2026-12-25',26),'2027-01-20')
 assert.equal(longDate('2026-12-05'),'5 December 2026')
 assert.equal(longDate('2026-12-05','gu'),'5 ડિસેમ્બર 2026')
 assert.equal(shortDate('2026-12-05','gu'),'5 ડિસે. 2026')
 assert.equal(shortDate('2026-12-05'),'5 Dec 2026')
 assert.equal(inr(108100),'₹1,08,100');assert.equal(inr(-500),'−₹500')
 assert.equal(quoteFileName({quote_no:'x',customer_name:'Park Avenue Society',template:'society'},'gu'),'NewIndia Solar Quotation Gujarati - Park Avenue Society')
 assert.equal(quoteFileName({quote_no:'x',customer_name:null,template:'village'},'en','2.18'),'NewIndia Solar Quotation - Village 2.18 kW')
 assert.equal(quoteFileName({quote_no:'x',customer_name:'A/B: C',template:'retail'},'en'),'NewIndia Solar Quotation - A B C')
})

test('saved row carries the summary columns',()=>{
 const d=preset('village-218');d.customer.name=' Ramesh Patel ';d.customer.mobile='+91 98765 43210';d.customer.place='Kodinar'
 const r=quoteRow({quote_no:'NIS/RTS/2026-27/006',template:'village',lang:'gu',status:'draft',quote_date:'2026-12-06',valid_until:'2026-12-31',data:d,lead_id:null})
 assert.deepEqual([r.customer_name,r.mobile,r.place,r.kwp,r.price,r.subsidy,r.net],['Ramesh Patel','9876543210','Kodinar',2.18,108100,97290,10810])
})
