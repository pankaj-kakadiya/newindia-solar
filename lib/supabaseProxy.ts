/**
 * Supabase through our own domain.
 *
 * Indian internet providers (Jio, Airtel, ACT…) have blocked the *.supabase.co addresses before
 * (Feb 2026, and again since). When that happens a browser on those networks cannot reach the
 * database at all: logins fail with "Failed to fetch" and the store cannot load products.
 *
 * So the browser never talks to supabase.co directly. Every HTTP call goes to
 * https://newindiasolar.com/sb/… and our server (hosted outside India, never blocked) forwards it
 * to Supabase and streams the answer back. Realtime (websocket) updates still go direct: they only
 * power live support chat, which keeps working by reloading when they are unreachable.
 */

export const SUPABASE_PROXY_PATH = '/sb'

/** API families the proxy forwards. Anything else under /sb is refused. */
const ALLOWED = /^(rest|auth|storage|functions|graphql)\/v1(\/|\?|$)/

const strip = (url: string) => url.replace(/\/+$/, '')

/** Should this browser send database calls through the site? Not on local development. */
export function shouldUseSiteProxy(hostname: string, direct?: string | null) {
  if (direct === '1' || direct === 'true') return false
  return !/^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(hostname) && !hostname.endsWith('.localhost')
}

/** https://<project>.supabase.co/rest/v1/x → https://newindiasolar.com/sb/rest/v1/x; other URLs unchanged. */
export function toSiteUrl(input: string, directUrl: string, origin: string) {
  const base = strip(directUrl)
  if (input !== base && !input.startsWith(base + '/') && !input.startsWith(base + '?')) return input
  return strip(origin) + SUPABASE_PROXY_PATH + input.slice(base.length)
}

/** A fetch for supabase-js that sends its requests through the site instead of supabase.co. */
export function siteProxyFetch(directUrl: string, origin: string, baseFetch: typeof fetch = (...args) => fetch(...args)): typeof fetch {
  return (input: any, init?: any) => {
    if (typeof input === 'string') return baseFetch(toSiteUrl(input, directUrl, origin), init)
    if (input instanceof URL) return baseFetch(toSiteUrl(input.href, directUrl, origin), init)
    if (input && typeof input.url === 'string') {
      const next = toSiteUrl(input.url, directUrl, origin)
      return baseFetch(next === input.url ? input : new Request(next, input), init)
    }
    return baseFetch(input, init)
  }
}

const DROP_REQUEST = new Set([
  'host', 'connection', 'keep-alive', 'content-length', 'transfer-encoding', 'te', 'trailer', 'upgrade',
  'proxy-authorization', 'proxy-connection', 'cookie', 'accept-encoding', 'forwarded',
  'x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-port', 'x-real-ip', 'cf-connecting-ip', 'true-client-ip'
])
const DROP_RESPONSE = new Set([
  'content-encoding', 'content-length', 'transfer-encoding', 'connection', 'keep-alive', 'set-cookie',
  'alt-svc', 'trailer', 'upgrade'
])

/** Forward one browser request (arriving at /sb/…) to Supabase and return its answer. */
export async function proxySupabase(req: Request, upstreamUrl: string, fetchImpl: typeof fetch = (...args) => fetch(...args)): Promise<Response> {
  const incoming = new URL(req.url)
  const sub = incoming.pathname.startsWith(SUPABASE_PROXY_PATH + '/') ? incoming.pathname.slice(SUPABASE_PROXY_PATH.length + 1) : ''
  if (!ALLOWED.test(sub) || sub.split('/').includes('..')) {
    return new Response(JSON.stringify({ message: 'Not found' }), { status: 404, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
  }
  const headers = new Headers()
  req.headers.forEach((value, key) => { if (!DROP_REQUEST.has(key.toLowerCase())) headers.set(key, value) })
  const client = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || ''
  if (client) headers.set('x-forwarded-for', client)
  const method = req.method.toUpperCase()
  const body = method === 'GET' || method === 'HEAD' ? undefined : await req.arrayBuffer()
  let upstream: Response
  try {
    upstream = await fetchImpl(`${strip(upstreamUrl)}/${sub}${incoming.search}`, { method, headers, body, redirect: 'manual', cache: 'no-store' } as RequestInit)
  } catch {
    return new Response(JSON.stringify({ message: 'The database could not be reached. Please retry.' }), { status: 502, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
  }
  const out = new Headers()
  upstream.headers.forEach((value, key) => { if (!DROP_RESPONSE.has(key.toLowerCase())) out.set(key, value) })
  // Public file downloads may be cached like any image; everything else (data, logins) never is.
  const publicFile = method === 'GET' && sub.startsWith('storage/v1/object/public/') && upstream.ok
  if (!publicFile) out.set('cache-control', 'private, no-store, max-age=0')
  out.set('x-robots-tag', 'noindex, nofollow')
  return new Response(method === 'HEAD' || upstream.status === 204 || upstream.status === 304 ? null : upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out })
}
