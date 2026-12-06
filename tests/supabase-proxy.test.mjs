import test from 'node:test'
import assert from 'node:assert/strict'
import {createClient} from '@supabase/supabase-js'
import {SUPABASE_PROXY_PATH,proxySupabase,shouldUseSiteProxy,siteProxyFetch,toSiteUrl} from '../lib/supabaseProxy.ts'

const DIRECT='https://cdtbwuagqxkknkccpkcr.supabase.co'
const SITE='https://newindiasolar.com'

test('browser calls are rewritten to our own domain, other URLs untouched',()=>{
 assert.equal(SUPABASE_PROXY_PATH,'/sb')
 assert.equal(toSiteUrl(`${DIRECT}/rest/v1/profiles?select=role`,DIRECT,SITE),`${SITE}/sb/rest/v1/profiles?select=role`)
 assert.equal(toSiteUrl(`${DIRECT}/auth/v1/token?grant_type=password`,DIRECT+'/',SITE+'/'),`${SITE}/sb/auth/v1/token?grant_type=password`)
 assert.equal(toSiteUrl('https://api.open-meteo.com/v1/forecast',DIRECT,SITE),'https://api.open-meteo.com/v1/forecast')
 assert.equal(toSiteUrl('https://cdtbwuagqxkknkccpkcr.supabase.co.evil.com/x',DIRECT,SITE),'https://cdtbwuagqxkknkccpkcr.supabase.co.evil.com/x')
})

test('local development talks to Supabase directly; production goes through the site',()=>{
 assert.equal(shouldUseSiteProxy('newindiasolar.com'),true)
 assert.equal(shouldUseSiteProxy('www.newindiasolar.com'),true)
 assert.equal(shouldUseSiteProxy('newindia-solar-git-x.vercel.app'),true)
 assert.equal(shouldUseSiteProxy('localhost'),false)
 assert.equal(shouldUseSiteProxy('127.0.0.1'),false)
 assert.equal(shouldUseSiteProxy('newindiasolar.com','1'),false)
})

test('a real supabase-js client sends login, data and file calls through /sb and keeps its storage key',async()=>{
 const seen=[]
 const fake=async(input,init)=>{seen.push({url:typeof input==='string'?input:input.url,headers:new Headers(init?.headers||input.headers)});return new Response(JSON.stringify([]),{status:200,headers:{'content-type':'application/json'}})}
 const client=createClient(DIRECT,'sb_publishable_test',{auth:{persistSession:false},global:{fetch:siteProxyFetch(DIRECT,SITE,fake)}})
 await client.from('profiles').select('role').limit(1)
 await client.auth.signInWithPassword({email:'a@b.co',password:'not-a-real-password'}).catch(()=>{})
 await client.storage.from('product-assets').list('x').catch(()=>{})
 assert.ok(seen.length>=3)
 for(const s of seen)assert.ok(s.url.startsWith(`${SITE}/sb/`),s.url)
 assert.ok(seen.some(s=>s.url.startsWith(`${SITE}/sb/rest/v1/profiles`)))
 assert.ok(seen.some(s=>s.url.startsWith(`${SITE}/sb/auth/v1/token`)))
 assert.ok(seen.some(s=>s.url.startsWith(`${SITE}/sb/storage/v1/object/list/product-assets`)))
 assert.equal(seen[0].headers.get('apikey'),'sb_publishable_test')
 // Same storage key as before, so people stay signed in after the change; file links stay canonical.
 assert.equal(client.storageKey,'sb-cdtbwuagqxkknkccpkcr-auth-token')
 assert.ok(client.storage.from('product-assets').getPublicUrl('a.png').data.publicUrl.startsWith(DIRECT))
})

test('the server forwards to Supabase with the auth headers and body, and never caches data',async()=>{
 let sent
 const upstream=async(url,init)=>{sent={url,init};return new Response('{"access_token":"t"}',{status:200,headers:{'content-type':'application/json','content-encoding':'gzip','set-cookie':'__cf_bm=1','cache-control':'public, max-age=60'}})}
 const req=new Request(`${SITE}/sb/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:'k',authorization:'Bearer k','content-type':'application/json',cookie:'site=1',host:'newindiasolar.com','x-forwarded-for':'1.2.3.4, 10.0.0.1'},body:'{"email":"a@b.co"}'})
 const res=await proxySupabase(req,DIRECT+'/',upstream)
 assert.equal(sent.url,`${DIRECT}/auth/v1/token?grant_type=password`)
 assert.equal(sent.init.method,'POST')
 assert.equal(new TextDecoder().decode(sent.init.body),'{"email":"a@b.co"}')
 const h=new Headers(sent.init.headers)
 assert.equal(h.get('apikey'),'k');assert.equal(h.get('authorization'),'Bearer k');assert.equal(h.get('content-type'),'application/json')
 assert.equal(h.get('cookie'),null);assert.equal(h.get('host'),null);assert.equal(h.get('x-forwarded-for'),'1.2.3.4')
 assert.equal(sent.init.redirect,'manual')
 assert.equal(res.status,200)
 assert.equal(await res.text(),'{"access_token":"t"}')
 assert.equal(res.headers.get('cache-control'),'private, no-store, max-age=0')
 assert.equal(res.headers.get('set-cookie'),null)
 assert.equal(res.headers.get('content-encoding'),null)
})

test('public file downloads keep their cache headers; errors and other paths are handled',async()=>{
 const file=async()=>new Response('png',{status:200,headers:{'content-type':'image/png','cache-control':'public, max-age=3600'}})
 const img=await proxySupabase(new Request(`${SITE}/sb/storage/v1/object/public/product-assets/a%20b.png`),DIRECT,async(url)=>{assert.equal(url,`${DIRECT}/storage/v1/object/public/product-assets/a%20b.png`);return file()})
 assert.equal(img.headers.get('cache-control'),'public, max-age=3600')
 for(const p of ['/sb/','/sb/realtime/v1/websocket','/sb/pg/query','/sb/rest/v2/x','/sb/../admin','/sbx/rest/v1/x']){
  const r=await proxySupabase(new Request(`${SITE}${p}`),DIRECT,async()=>{throw Error('must not forward '+p)})
  assert.equal(r.status,404,p)
 }
 const down=await proxySupabase(new Request(`${SITE}/sb/rest/v1/x`),DIRECT,async()=>{throw Error('ECONNRESET')})
 assert.equal(down.status,502)
 const head=await proxySupabase(new Request(`${SITE}/sb/rest/v1/x`,{method:'HEAD'}),DIRECT,async()=>new Response(null,{status:200,headers:{'content-range':'0-0/5'}}))
 assert.equal(head.status,200);assert.equal(head.headers.get('content-range'),'0-0/5')
})
