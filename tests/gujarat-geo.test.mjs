import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {soundKey,searchPlaces,gujaratiToLatin} from '../lib/gujarat-geo.ts'

const index=JSON.parse(readFileSync(new URL('../public/geo/gujarat-index.json',import.meta.url),'utf8'))

test('geo data: all 34 districts, 304 talukas, 19,201 villages with Gujarati district and taluka names',()=>{
 assert.equal(index.districts.length,34)
 const talukas=index.districts.flatMap(d=>d.t)
 assert.equal(talukas.length,304)
 assert.equal(talukas.reduce((n,t)=>n+t.n,0),19201)
 for(const d of index.districts){assert.match(d.gu,/[઀-૿]/,d.en);for(const t of d.t)assert.match(t.gu,/[઀-૿]/,`${d.en}/${t.en}`)}
 assert.deepEqual(index.districts.slice(0,3).map(d=>d.en),['Rajkot','Jamnagar','Junagadh'],'Saurashtra first')
 for(const d of index.districts){const file=JSON.parse(readFileSync(new URL(`../public/geo/d/${d.c}.json`,import.meta.url),'utf8'));for(const t of d.t)assert.equal(file[t.c].length,t.n,`${d.en}/${t.en}`)}
})

test('Gujarati typing matches English names by sound',()=>{
 assert.equal(gujaratiToLatin('જૂનાગઢ'),'junagadha')
 for(const [gu,en] of [['ખાંભા','Khambha'],['સાવરકુંડલા','Savar Kundla'],['જૂનાગઢ','Junagadh'],['ગીર ગઢડા','Gir Gadhda'],['વિસાવદર','Visavadar']])assert.equal(soundKey(gu),soundKey(en),gu)
 const villages=[{en:'Bhad'},{en:'Barman Nana'},{en:'Umariya'},{en:'Dhari Nani'}]
 assert.equal(searchPlaces(villages,'ભાડ')[0].en,'Bhad')
 assert.equal(searchPlaces(villages,'ઉમરિયા')[0].en,'Umariya')
 assert.ok(searchPlaces(villages,'નાના').some(v=>v.en==='Barman Nana'))
 assert.equal(searchPlaces(villages,'dhari')[0].en,'Dhari Nani')
 const talukas=index.districts.flatMap(d=>d.t)
 assert.equal(searchPlaces(talukas,'ગોંડલ')[0].en,'Gondal')
 assert.equal(searchPlaces(talukas,'savar')[0].en,'Savar Kundla')
 assert.equal(searchPlaces(villages,'').length,4,'empty search keeps the list')
})
