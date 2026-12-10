'use client'
// One shared get_my_admin_access() call for the whole admin panel.
// The guard, the shell and the pages all used to ask the database for the same
// permissions on every click (each a round trip through the /sb proxy). Now the
// answer is reused for a minute and parallel callers share one request.
// Permissions are still enforced by the database (RLS / RPC checks) on every
// data call; this only stops the UI asking the same question again and again.
import {supabase} from './supabase'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- same shape as supabase.rpc()
type AccessResult = {data: any; error: {message: string} | null}

const TTL_MS = 60_000
let cached: {at: number; result: AccessResult} | null = null
let inflight: Promise<AccessResult> | null = null

export function adminAccessRpc(force = false): Promise<AccessResult> {
  if (!force && cached && Date.now() - cached.at < TTL_MS) return Promise.resolve(cached.result)
  if (!force && inflight) return inflight
  const request = Promise.resolve(supabase.rpc('get_my_admin_access')).then(
    ({data, error}) => {
      const result: AccessResult = {data, error: error ? {message: error.message} : null}
      if (!error) cached = {at: Date.now(), result}
      return result
    },
    (error: unknown) => ({data: null, error: {message: error instanceof Error ? error.message : 'Could not load admin access.'}}),
  ).finally(() => { if (inflight === request) inflight = null })
  inflight = request
  return request
}

export function primeAdminAccess(data: unknown) {
  cached = {at: Date.now(), result: {data, error: null}}
}

export function clearAdminAccessCache() {
  cached = null
  inflight = null
}
