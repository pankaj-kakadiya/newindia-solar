'use client'

import {useEffect,useState,type ReactNode} from 'react'
import Link from 'next/link'
import {ArrowDown,ArrowUp,Copy,ExternalLink,Link2,Plus,RotateCcw,Save,Trash2} from 'lucide-react'
import {supabase} from '../../lib/supabase'
import {DEFAULT_ABHIYAN_CONTENT,abhiyanFiller,mergeAbhiyanContent,type AbhiyanContent,type Pair} from '../../lib/abhiyan-content'

const clone=<T,>(v:T):T=>JSON.parse(JSON.stringify(v))
const SECTION_LABELS:Record<keyof AbhiyanContent['sections'],string>={stats:'Key numbers strip',steps:'4 camp steps',price:'Price breakdown',offer:'50 = 50 street-light offer',calculator:'Calculator link',included:'What is included',documents:'Documents to bring',faq:'FAQ',final:'Final call to action'}

const slug=(t:string)=>`abh-${t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}`
function Box({title,hint,children}:{title:string;hint?:string;children:ReactNode}){
 return <section className="adminPanel abhEdBox" id={slug(title)}><div className="cmsSectionHead"><div><h2>{title}</h2>{hint&&<p>{hint}</p>}</div></div><div className="abhEdBody">{children}</div></section>
}
function Text({label,value,onChange,area,full=true,hint}:{label:string;value:string;onChange:(v:string)=>void;area?:boolean;full?:boolean;hint?:string}){
 return <label className={`abhEdField${full?' full':''}`}><span>{label}</span>{area?<textarea rows={3} value={value} onChange={e=>onChange(e.target.value)}/>:<input value={value} onChange={e=>onChange(e.target.value)}/>}{hint&&<small>{hint}</small>}</label>
}
function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:(v:boolean)=>void}){
 return <label className="abhEdToggle"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span>{label}</span></label>
}
function move<T>(list:T[],i:number,d:number){const n=[...list];const j=i+d;if(j<0||j>=n.length)return n;[n[i],n[j]]=[n[j],n[i]];return n}
function ListEdit({items,onChange,placeholder}:{items:string[];onChange:(v:string[])=>void;placeholder?:string}){
 return <div className="abhEdList">{items.map((x,i)=><div key={i} className="abhEdRow"><input value={x} placeholder={placeholder} onChange={e=>{const n=[...items];n[i]=e.target.value;onChange(n)}}/><RowTools i={i} n={items.length} onMove={d=>onChange(move(items,i,d))} onDelete={()=>onChange(items.filter((_,k)=>k!==i))}/></div>)}<button type="button" className="adminBtn ghost" onClick={()=>onChange([...items,''])}><Plus size={14}/>Add</button></div>
}
function PairEdit({items,onChange,titleLabel='Title',bodyLabel='Text'}:{items:Pair[];onChange:(v:Pair[])=>void;titleLabel?:string;bodyLabel?:string}){
 return <div className="abhEdList">{items.map((x,i)=><div key={i} className="abhEdPair"><div className="abhEdPairFields"><input value={x.title} placeholder={titleLabel} onChange={e=>{const n=clone(items);n[i].title=e.target.value;onChange(n)}}/><textarea rows={2} value={x.body} placeholder={bodyLabel} onChange={e=>{const n=clone(items);n[i].body=e.target.value;onChange(n)}}/></div><RowTools i={i} n={items.length} onMove={d=>onChange(move(items,i,d))} onDelete={()=>onChange(items.filter((_,k)=>k!==i))}/></div>)}<button type="button" className="adminBtn ghost" onClick={()=>onChange([...items,{title:'',body:''}])}><Plus size={14}/>Add</button></div>
}
function RowTools({i,n,onMove,onDelete}:{i:number;n:number;onMove:(d:number)=>void;onDelete:()=>void}){
 return <div className="abhEdTools"><button type="button" className="iconBtn" aria-label="Move up" disabled={i===0} onClick={()=>onMove(-1)}><ArrowUp size={14}/></button><button type="button" className="iconBtn" aria-label="Move down" disabled={i===n-1} onClick={()=>onMove(1)}><ArrowDown size={14}/></button><button type="button" className="iconBtn" aria-label="Remove" onClick={onDelete}><Trash2 size={14}/></button></div>
}

/** Admin → Content → Solar Abhiyan: everything on /saurashtra-solar-abhiyan, /solar-subsidy-calculator and the homepage block. */
export default function AbhiyanContentEditor({canEdit=true}:{canEdit?:boolean}){
 const [c,setC]=useState<AbhiyanContent>(clone(DEFAULT_ABHIYAN_CONTENT)),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[dirty,setDirty]=useState(false)

 const [adSrc,setAdSrc]=useState('facebook'),[adType,setAdType]=useState('home'),[adName,setAdName]=useState('abhiyan_dec'),[adPage,setAdPage]=useState('/camp'),[copied,setCopied]=useState(false)
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty])
 useEffect(()=>{(async()=>{const {data,error}=await supabase.from('cms_settings').select('value').eq('key','abhiyan').maybeSingle();if(error)setErr(error.message);setC(mergeAbhiyanContent(data?.value));setLoading(false)})()},[])
 const up=(fn:(d:AbhiyanContent)=>void)=>{setC(prev=>{const n=clone(prev);fn(n);return n});setDirty(true);setMsg('')}

 async function save(){
  setSaving(true);setErr('');setMsg('')
  const value=mergeAbhiyanContent(c)
  const {data:{user}}=await supabase.auth.getUser()
  const {error}=await supabase.from('cms_settings').upsert({key:'abhiyan',value,updated_by:user?.id||null},{onConflict:'key'})
  setSaving(false)
  if(error){setErr(error.message);return}
  setC(value);setDirty(false);setMsg('Saved. The website shows the change within about a minute.')
 }
 function reset(){if(confirm('Replace every field with the original default content? Nothing is saved until you press Save.')){setC(clone(DEFAULT_ABHIYAN_CONTENT));setDirty(true)}}

 if(loading)return <section className="adminPanel"><p className="emptyCell">Loading Solar Abhiyan content…</p></section>
 const f=abhiyanFiller(c)

 return <div className="abhEd">
  <div className="abhEdBar">
   <div><b>Solar Abhiyan page, calculator & homepage block</b><small>{dirty?'Unsaved changes':'All changes saved'} · Subsidy amounts are calculated from the Gujarat GR and are not typed here.</small></div>
   <div className="abhEdBarActions">
    <Link className="adminBtn ghost" href="/saurashtra-solar-abhiyan" target="_blank"><ExternalLink size={14}/>Abhiyan page</Link>
    <Link className="adminBtn ghost" href="/solar-subsidy-calculator" target="_blank"><ExternalLink size={14}/>Calculator</Link>
    <button type="button" className="adminBtn ghost" onClick={reset} disabled={!canEdit}><RotateCcw size={14}/>Defaults</button>
    <button type="button" className="adminBtn" onClick={save} disabled={!canEdit||saving||!dirty}><Save size={15}/>{saving?'Saving…':'Save & Publish'}</button>
   </div>
  </div>
  <nav className="abhEdNav" aria-label="Jump to section">{['Ad link builder','Contact & switches','Page sections','Top of the page (hero)','Registration form','Camp steps','Price breakdown','Village offer','What is included','Documents to bring','FAQ','Final call to action','Homepage block','Subsidy calculator','Google & social sharing'].map(t=><a key={t} href={`#${slug(t)}`}>{t.replace(' (hero)','')}</a>)}</nav>
  {(()=>{const medium={facebook:'paid_social',instagram:'paid_social',youtube:'video',google:'cpc',whatsapp:'share',poster:'qr',sms:'sms'}[adSrc]||'referral';const camp=adName.trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'_')||'abhiyan';const url=`https://newindiasolar.com${adPage}?${adPage==='/camp'?`type=${adType}&`:''}utm_source=${adSrc}&utm_medium=${medium}&utm_campaign=${camp}`
   return <section className="adminPanel abhEdBox" id={slug('Ad link builder')}><div className="cmsSectionHead"><div><h2><Link2 size={16}/> Ad link builder</h2><p>Make the link for an ad, post or poster. Registrations from it show the source and campaign in Website registrations and Analytics.</p></div></div>
    <div className="abhEdBody abhLinkGrid">
     <label className="abhEdField"><span>Where the link goes</span><select value={adSrc} onChange={e=>setAdSrc(e.target.value)}><option value="facebook">Facebook ad</option><option value="instagram">Instagram ad</option><option value="youtube">YouTube ad</option><option value="google">Google ad</option><option value="whatsapp">WhatsApp group / status</option><option value="poster">Poster / pamphlet (QR)</option><option value="sms">SMS</option></select></label>
     <label className="abhEdField"><span>Page</span><select value={adPage} onChange={e=>setAdPage(e.target.value)}><option value="/camp">Abhiyan registration (/camp)</option><option value="/calculator">Subsidy calculator</option></select></label>
     {adPage==='/camp'&&<label className="abhEdField"><span>Form opens on</span><select value={adType} onChange={e=>setAdType(e.target.value)}><option value="home">My home</option><option value="village">Camp in my village</option></select></label>}
     <label className="abhEdField"><span>Campaign name</span><input value={adName} onChange={e=>setAdName(e.target.value)} placeholder="e.g. amreli_reel3_dec"/></label>
     <div className="abhLinkOut"><code>{url}</code><button type="button" className="adminBtn ghost" onClick={async()=>{try{await navigator.clipboard.writeText(url);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{}}}><Copy size={14}/>{copied?'Copied':'Copy link'}</button><a className="adminBtn ghost" href={url} target="_blank" rel="noreferrer"><ExternalLink size={14}/>Test</a></div>
    </div></section>})()}
  {msg&&<p className="abhEdMsg">{msg}</p>}{err&&<p className="abhEdErr" role="alert">{err}</p>}
  <p className="abhEdHelp">Placeholders you can use in any text: <code>{'{pay}'}</code> = {f('{pay}')}, <code>{'{pay_sc}'}</code> = {f('{pay_sc}')}, <code>{'{benchmark}'}</code> = {f('{benchmark}')}, <code>{'{subsidy}'}</code> = {f('{subsidy}')}, <code>{'{central}'}</code>, <code>{'{state}'}</code>, <code>{'{kw}'}</code>, <code>{'{phone}'}</code>, <code>{'{camps_until}'}</code>.</p>

  <fieldset disabled={!canEdit} className="abhEdGrid">
   <Box title="Contact & switches" hint="Phone and WhatsApp are used on every button, the form and the homepage block.">
    <Toggle label="Show the Abhiyan block on the homepage and the links in the header" checked={c.enabled} onChange={v=>up(d=>{d.enabled=v})}/>
    <div className="abhEdTwo"><Text full={false} label="Phone number (shown)" value={c.phone} onChange={v=>up(d=>{d.phone=v})}/><Text full={false} label="WhatsApp number (with 91)" value={c.whatsapp} onChange={v=>up(d=>{d.whatsapp=v.replace(/\D/g,'')})}/></div>
    <Text label="Camps run until (used by {camps_until})" value={c.campsUntil} onChange={v=>up(d=>{d.campsUntil=v})}/>
   </Box>

   <Box title="Page sections" hint="Untick a section to hide it from the Abhiyan page.">
    <div className="abhEdChecks">{(Object.keys(SECTION_LABELS) as (keyof AbhiyanContent['sections'])[]).map(k=><Toggle key={k} label={SECTION_LABELS[k]} checked={c.sections[k]} onChange={v=>up(d=>{d.sections[k]=v})}/>)}</div>
   </Box>

   <Box title="Top of the page (hero)">
    <Text label="Small label above the headline" value={c.hero.eyebrow} onChange={v=>up(d=>{d.hero.eyebrow=v})}/>
    <Text label="Headline" value={c.hero.title} onChange={v=>up(d=>{d.hero.title=v})}/>
    <Text label="Highlighted words (orange, must be part of the headline)" value={c.hero.highlight} onChange={v=>up(d=>{d.hero.highlight=v})}/>
    <Text label="Intro text" area value={c.hero.lead} onChange={v=>up(d=>{d.hero.lead=v})}/>
    <span className="abhEdLabel">Benefit chips</span><ListEdit items={c.hero.chips} onChange={v=>up(d=>{d.hero.chips=v})}/>
    <div className="abhEdTwo"><Text full={false} label="Price card label" value={c.hero.priceLabel} onChange={v=>up(d=>{d.hero.priceLabel=v})}/><Text full={false} label="Price card small text" value={c.hero.priceNote} onChange={v=>up(d=>{d.hero.priceNote=v})}/></div>
   </Box>

   <Box title="Registration form">
    <div className="abhEdTwo"><Text full={false} label="Form title" value={c.form.title} onChange={v=>up(d=>{d.form.title=v})}/><Text full={false} label="Form subtitle" value={c.form.subtitle} onChange={v=>up(d=>{d.form.subtitle=v})}/></div>
    <Text label="Success title" value={c.form.successTitle} onChange={v=>up(d=>{d.form.successTitle=v})}/>
    <Text label="Success message — village camp" area value={c.form.successVillage} onChange={v=>up(d=>{d.form.successVillage=v})}/>
    <Text label="Success message — individual home" area value={c.form.successHome} onChange={v=>up(d=>{d.form.successHome=v})}/>
    <p className="abhEdHelp">Village list: the form uses the full government list of Gujarat (34 districts, 304 talukas, 19,201 villages), searchable in Gujarati and English. People can also type a village that is missing.</p>
      </Box>

   <Box title="Camp steps"><PairEdit items={c.steps} onChange={v=>up(d=>{d.steps=v})} titleLabel="Step title" bodyLabel="Step text"/></Box>

   <Box title="Price breakdown" hint="The ₹ table itself is calculated automatically.">
    <Text label="Section title" value={c.priceTitle} onChange={v=>up(d=>{d.priceTitle=v})}/>
    <span className="abhEdLabel">Points (payment model)</span><ListEdit items={c.pricePoints} onChange={v=>up(d=>{d.pricePoints=v})}/>
    <Text label="Small text under the table" value={c.priceFootnote} onChange={v=>up(d=>{d.priceFootnote=v})}/>
   </Box>

   <Box title="Village offer">
    <div className="abhEdTwo"><Text full={false} label="Badge" value={c.offer.badge} onChange={v=>up(d=>{d.offer.badge=v})}/><Text full={false} label="Big text" value={c.offer.big} onChange={v=>up(d=>{d.offer.big=v})}/></div>
    <Text label="Title" value={c.offer.title} onChange={v=>up(d=>{d.offer.title=v})}/>
    <Text label="Text" area value={c.offer.body} onChange={v=>up(d=>{d.offer.body=v})}/>
    <Text label="Terms" area value={c.offer.terms} onChange={v=>up(d=>{d.offer.terms=v})}/>
   </Box>

   <Box title="What is included"><PairEdit items={c.included} onChange={v=>up(d=>{d.included=v})} titleLabel="Item" bodyLabel="Detail"/></Box>

   <Box title="Documents to bring">
    <ListEdit items={c.documents} onChange={v=>up(d=>{d.documents=v})}/>
    <Text label="Note under the list" area value={c.documentsNote} onChange={v=>up(d=>{d.documentsNote=v})}/>
   </Box>

   <Box title="FAQ"><PairEdit items={c.faq} onChange={v=>up(d=>{d.faq=v})} titleLabel="Question" bodyLabel="Answer"/></Box>

   <Box title="Final call to action">
    <Text label="Title" value={c.final.title} onChange={v=>up(d=>{d.final.title=v})}/>
    <Text label="Deadline line" value={c.final.note} onChange={v=>up(d=>{d.final.note=v})}/>
    <Text label="Small print" area value={c.final.footnote} onChange={v=>up(d=>{d.final.footnote=v})}/>
   </Box>

   <Box title="Homepage block">
    <Toggle label="Show on the homepage" checked={c.home.show} onChange={v=>up(d=>{d.home.show=v})}/>
    <Text label="Badge" value={c.home.badge} onChange={v=>up(d=>{d.home.badge=v})}/>
    <Text label="Title" value={c.home.title} onChange={v=>up(d=>{d.home.title=v})}/>
    <Text label="Text" area value={c.home.body} onChange={v=>up(d=>{d.home.body=v})}/>
    <span className="abhEdLabel">Points</span><ListEdit items={c.home.points} onChange={v=>up(d=>{d.home.points=v})}/>
   </Box>

   <Box title="Subsidy calculator" hint="Changing the rate or the units per kW changes every result.">
    <div className="abhEdTwo">
     <label className="abhEdField"><span>Average ₹ per unit</span><input type="number" min={1} max={20} step={0.1} value={c.calculator.ratePerUnit} onChange={e=>up(d=>{d.calculator.ratePerUnit=Number(e.target.value)})}/></label>
     <label className="abhEdField"><span>Units per kW per day</span><input type="number" min={2} max={6} step={0.1} value={c.calculator.unitsPerKwPerDay} onChange={e=>up(d=>{d.calculator.unitsPerKwPerDay=Number(e.target.value)})}/></label>
    </div>
    <Text label="Quick bill buttons (₹, separate with commas)" value={c.calculator.quickBills.join(', ')} onChange={v=>up(d=>{d.calculator.quickBills=v.split(',').map(x=>Number(x.replace(/\D/g,''))).filter(n=>n>0)})}/>
    <div className="abhEdTwo"><Text full={false} label="Title" value={c.calculator.title} onChange={v=>up(d=>{d.calculator.title=v})}/><Text full={false} label="Highlighted words" value={c.calculator.highlight} onChange={v=>up(d=>{d.calculator.highlight=v})}/></div>
    <Text label="Intro text" area value={c.calculator.lead} onChange={v=>up(d=>{d.calculator.lead=v})}/>
    <Text label="Disclaimer" area value={c.calculator.disclaimer} onChange={v=>up(d=>{d.calculator.disclaimer=v})}/>
   </Box>

   <Box title="Google & social sharing" hint="Title and description shown in Google results and WhatsApp / Facebook link previews.">
    <Text label="Abhiyan page title" value={c.seo.pageTitle} onChange={v=>up(d=>{d.seo.pageTitle=v})}/>
    <Text label="Abhiyan page description" area value={c.seo.pageDescription} onChange={v=>up(d=>{d.seo.pageDescription=v})}/>
    <Text label="Calculator title" value={c.seo.calcTitle} onChange={v=>up(d=>{d.seo.calcTitle=v})}/>
    <Text label="Calculator description" area value={c.seo.calcDescription} onChange={v=>up(d=>{d.seo.calcDescription=v})}/>
   </Box>
  </fieldset>
 </div>
}
