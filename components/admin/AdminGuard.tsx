'use client'
import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {usePathname,useRouter} from 'next/navigation'
import {supabase} from '../../lib/supabase'
import {AdminAccess,canAdmin,moduleForAdminPath} from '../../lib/adminAccess'
import {adminSecurityRedirect,readMfaState,type MfaState} from '../../lib/mfa'
import {adminAccessRpc,clearAdminAccessCache,primeAdminAccess} from '../../lib/admin-access-cache'
import AdminSessionWatch from './AdminSessionWatch'

type Profile={role:string|null;staff_status:string|null;must_change_password?:boolean;mfa_required?:boolean}
type Snapshot={userId:string;profile:Profile;mfa:MfaState;access:AdminAccess;idle:number;track:boolean;at:number}

const STORE_KEY='nis-admin-verified-v1'
// A verified session is reused when switching pages and for a quick reload; it is
// re-checked in the background every few minutes and whenever the tab comes back.
// The database still checks every request (RLS, admin_session_heartbeat every minute).
const REUSE_MS=15*60_000
const RECHECK_MS=5*60_000

function readStored():Snapshot|null{
  try{const s=JSON.parse(window.sessionStorage.getItem(STORE_KEY)||'null');return s&&Date.now()-s.at<REUSE_MS?s:null}catch{return null}
}
function store(s:Snapshot|null){
  try{if(s)window.sessionStorage.setItem(STORE_KEY,JSON.stringify(s));else window.sessionStorage.removeItem(STORE_KEY)}catch{}
}

/** What the guard should do for `path` with a verified snapshot. */
function decide(s:Snapshot,path:string):{allow:true}|{allow:false;to:string}{
  const redirect=adminSecurityRedirect(s.profile,s.mfa,path)
  if(redirect)return {allow:false,to:redirect}
  const moduleKey=moduleForAdminPath(path)
  if(moduleKey&&!canAdmin(s.access,moduleKey,'view'))return {allow:false,to:'/admin?access=denied'}
  return {allow:true}
}

export default function AdminGuard({children}:{children:React.ReactNode}){
  const router=useRouter(),path=usePathname()
  const isLogin=path==='/admin/login'
  const [snap,setSnap]=useState<Snapshot|null>(null),[error,setError]=useState('')
  const lastCheck=useRef(0),checking=useRef<Promise<void>|null>(null),pathRef=useRef(path),snapRef=useRef<Snapshot|null>(null)
  pathRef.current=path
  snapRef.current=snap

  const signOutTo=useCallback(async(to:string,local=false)=>{
    setSnap(null);store(null);clearAdminAccessCache()
    if(local)await supabase.auth.signOut({scope:'local'});else await supabase.auth.signOut()
    router.replace(to)
  },[router])

  // Full check: who is signed in, staff status, MFA level and module permissions.
  // Runs once per visit, then only in the background — never on every click.
  const verify=useCallback(()=>{
    if(checking.current)return checking.current
    const run=(async()=>{
      try{
        const {data:{user},error:userError}=await supabase.auth.getUser()
        if(userError||!user){setSnap(null);store(null);clearAdminAccessCache();router.replace('/admin/login');return}
        const [profileRes,mfa,accessRes]=await Promise.all([
          supabase.from('profiles').select('role,staff_status,must_change_password,mfa_required').eq('id',user.id).maybeSingle(),
          readMfaState(supabase),
          adminAccessRpc(true),
        ])
        if(profileRes.error)throw profileRes.error
        const profile=(profileRes.data||{role:null,staff_status:null}) as Profile
        if(!['admin','staff'].includes(profile.role||'')||profile.staff_status!=='active'){await signOutTo('/admin/login?access=denied');return}
        if(accessRes.error)throw accessRes.error
        const access=(accessRes.data||null) as (AdminAccess&{session_status?:string;idle_timeout_minutes?:number;track_page_views?:boolean})|null
        if(!access){router.replace('/admin?access=denied');return}
        if(access.session_ready===false){
          const reason=access.session_status&&access.session_status!=='ok'?access.session_status:'missing'
          await signOutTo(`/admin/login?reason=${encodeURIComponent(reason)}`,true);return
        }
        try{
          const key=`nis-admin-session-${user.id}`
          if(!window.sessionStorage.getItem(key)){await supabase.rpc('record_admin_session');window.sessionStorage.setItem(key,'1')}
        }catch{}
        const next:Snapshot={userId:user.id,profile,mfa,access,idle:Number(access.idle_timeout_minutes)||30,track:access.track_page_views!==false,at:Date.now()}
        lastCheck.current=Date.now()
        primeAdminAccess(access)
        store(next);setSnap(next);setError('')
        const now=decide(next,pathRef.current)
        if(!now.allow)router.replace(now.to)
      }catch(e:any){
        // With a verified session already on screen a network blip is ignored (the next check retries);
        // on first load the person gets the error and a Retry button.
        if(!snapRef.current)setError(e?.message||'Could not verify account security.')
      }
    })().finally(()=>{checking.current=null})
    checking.current=run
    return run
  },[router,signOutTo])

  // First load (and coming back from the login page): reuse this tab's verified session so the
  // panel opens instantly, and confirm it in the background.
  useEffect(()=>{
    if(isLogin)return
    let alive=true
    ;(async()=>{
      const stored=readStored()
      if(stored){
        const {data:{session}}=await supabase.auth.getSession()
        if(alive&&session?.user?.id===stored.userId){primeAdminAccess(stored.access);setSnap(s=>s||stored)}
      }
      if(alive)void verify()
    })()
    return()=>{alive=false}
  },[isLogin,verify])

  // Background re-checks: every 5 minutes, when the tab becomes visible again, and on auth changes.
  useEffect(()=>{
    if(isLogin)return
    const recheckIfStale=()=>{if(Date.now()-lastCheck.current>RECHECK_MS)void verify()}
    const onVisible=()=>{if(document.visibilityState==='visible')recheckIfStale()}
    document.addEventListener('visibilitychange',onVisible)
    const timer=window.setInterval(recheckIfStale,60_000)
    const {data}=supabase.auth.onAuthStateChange(event=>{
      // Do not await another Auth call inside the auth event lock.
      if(event==='SIGNED_OUT'){setSnap(null);store(null);clearAdminAccessCache();if(pathRef.current!=='/admin/login')router.replace('/admin/login')}
      else if(event==='MFA_CHALLENGE_VERIFIED'||event==='USER_UPDATED')window.setTimeout(()=>void verify(),0)
      // supabase-js also fires SIGNED_IN when a tab regains focus; only re-check if the last check is old.
      else if(event==='SIGNED_IN'&&Date.now()-lastCheck.current>30_000)window.setTimeout(()=>void verify(),0)
    })
    return()=>{document.removeEventListener('visibilitychange',onVisible);window.clearInterval(timer);data.subscription.unsubscribe()}
  },[isLogin,verify,router])

  // Page changes are checked instantly against the verified permissions — no network round trip.
  const decision=useMemo(()=>snap&&!isLogin?decide(snap,path):null,[snap,path,isLogin])
  useEffect(()=>{if(decision&&!decision.allow)router.replace(decision.to)},[decision,router])

  if(isLogin)return <>{children}</>
  if(!snap){
    if(error)return <div className="adminLoading" role="alert">{error} <button onClick={()=>{setError('');void verify()}}>Retry</button></div>
    return <div className="adminLoading">Checking secure access…</div>
  }
  if(decision&&!decision.allow)return <div className="adminLoading">Opening…</div>
  return <><AdminSessionWatch userId={snap.userId} idleMinutes={snap.idle} trackPages={snap.track}/>{children}</>
}
