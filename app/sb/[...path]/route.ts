import {proxySupabase} from '../../../lib/supabaseProxy'

// Browsers reach the database through newindiasolar.com/sb/… because some Indian internet
// providers block *.supabase.co. See lib/supabaseProxy.ts.
export const runtime='nodejs'
export const dynamic='force-dynamic'

const upstream=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL||'https://cdtbwuagqxkknkccpkcr.supabase.co'
const handle=(req:Request)=>proxySupabase(req,upstream)

export {handle as GET,handle as POST,handle as PUT,handle as PATCH,handle as DELETE,handle as HEAD,handle as OPTIONS}
