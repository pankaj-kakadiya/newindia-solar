import {readPublic} from './seo'

export type MarketingSettings = {
  ga4Id: string | null
  googleAdsId: string | null
  /** send_to for the Google Ads lead conversion, e.g. AW-123/AbC. */
  googleAdsLeadSendTo: string | null
  metaPixelId: string | null
  googleVerification: string | null
  bingVerification: string | null
  metaDomainVerification: string | null
}

// Strict formats: these values end up inside <script> and <meta> tags.
const GA4 = /^G-[A-Z0-9]{4,20}$/
const ADS = /^AW-\d{6,15}$/
const ADS_SEND_TO = /^(AW-\d{6,15})\/([A-Za-z0-9_-]{6,40})$/
const PIXEL = /^\d{8,20}$/
const TOKEN = /^[A-Za-z0-9_\-]{8,120}$/

const pick = (value: unknown, pattern: RegExp) => {
  const text = typeof value === 'string' ? value.trim() : ''
  return pattern.test(text) ? text : null
}

/** Accept a bare verification code, "name=code" or the whole <meta ... content="code"> tag. */
export const pickToken = (value: unknown) => {
  let text = typeof value === 'string' ? value.trim() : ''
  const content = text.match(/content\s*=\s*["']([^"']+)["']/i)
  if (content) text = content[1]
  else if (/^[a-z0-9_.\-]+=/i.test(text)) text = text.slice(text.indexOf('=') + 1)
  return pick(text, TOKEN)
}

/** "AW-123" or "AW-123/label" (the send_to value from a conversion's event snippet). */
export const pickAds = (value: unknown) => {
  const text = typeof value === 'string' ? value.trim() : ''
  const full = text.match(ADS_SEND_TO)
  if (full) return {id: full[1], sendTo: text}
  return ADS.test(text) ? {id: text, sendTo: null} : null
}

/** Read Google/Meta IDs from Admin → Content → SEO, falling back to env vars. */
export async function marketingSettings(): Promise<MarketingSettings> {
  let seo: Record<string, unknown> = {}
  try {
    const rows = await readPublic<{value: Record<string, unknown> | null}>('cms_settings', {select: 'value', key: 'eq.seo', limit: '1'}, 300)
    seo = rows[0]?.value || {}
  } catch {/* fall back to environment values */}
  const ads = pickAds(seo.google_ads_id) || pickAds(process.env.NEXT_PUBLIC_GOOGLE_ADS_ID)
  return {
    ga4Id: pick(seo.ga4_id, GA4) || pick(process.env.NEXT_PUBLIC_GA4_ID, GA4),
    googleAdsId: ads?.id || null,
    googleAdsLeadSendTo: ads?.sendTo || null,
    metaPixelId: pick(seo.meta_pixel_id, PIXEL) || pick(process.env.NEXT_PUBLIC_META_PIXEL_ID, PIXEL),
    googleVerification: pickToken(seo.google_site_verification) || pickToken(process.env.GOOGLE_SITE_VERIFICATION),
    bingVerification: pickToken(seo.bing_site_verification) || pickToken(process.env.BING_SITE_VERIFICATION),
    metaDomainVerification: pickToken(seo.meta_domain_verification) || pickToken(process.env.META_DOMAIN_VERIFICATION),
  }
}
