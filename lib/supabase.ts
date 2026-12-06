import { createClient } from '@supabase/supabase-js'
import { siteProxyFetch, shouldUseSiteProxy } from './supabaseProxy'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cdtbwuagqxkknkccpkcr.supabase.co'
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_M81dfHhhhIn5jIUkSlDNVg_ml07slT-'

// In the browser every database call goes through our own domain (/sb/…), so a provider that
// blocks supabase.co cannot stop logins or the store. The client keeps the real project URL, so
// saved logins, file links and realtime are unchanged.
const viaSite = typeof window !== 'undefined' && shouldUseSiteProxy(window.location.hostname, process.env.NEXT_PUBLIC_SUPABASE_DIRECT)

export const supabase = createClient(url, key, viaSite ? { global: { fetch: siteProxyFetch(url, window.location.origin) } } : undefined)
