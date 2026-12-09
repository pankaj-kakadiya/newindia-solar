import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// marketing-settings.ts imports ./seo without an extension, so evaluate just the pure helpers.
const src = readFileSync(new URL('../lib/marketing-settings.ts', import.meta.url), 'utf8')
const body = src.slice(src.indexOf('// Strict formats'), src.indexOf('/** Read Google/Meta IDs'))
  .replace(/export const /g, 'const ').replace(/\(value: unknown, pattern: RegExp\)/, '(value, pattern)').replace(/\(value: unknown\)/g, '(value)')
const {pickAds, pickToken} = new Function(`${body}; return {pickAds, pickToken}`)()

test('Google Ads setting accepts a tag ID or a full send_to value', () => {
  assert.deepEqual(pickAds('AW-18626084317'), {id: 'AW-18626084317', sendTo: null})
  assert.deepEqual(pickAds(' AW-18626084317/vCNlCIv6_MgdEN37zbFF '), {id: 'AW-18626084317', sendTo: 'AW-18626084317/vCNlCIv6_MgdEN37zbFF'})
  assert.equal(pickAds('GTM-T3QH5HLN'), null)
  assert.equal(pickAds("AW-1/x';alert(1)//"), null)
})

test('verification codes are extracted from pasted name=code or meta tags', () => {
  const code = 'y-Fbc3l9Wsm-r4EWnrDqkiNjQpZ7c1tN6NsWLVMKe-c'
  assert.equal(pickToken(code), code)
  assert.equal(pickToken(`google-site-verification=${code}`), code)
  assert.equal(pickToken(`<meta name="google-site-verification" content="${code}" />`), code)
  assert.equal(pickToken('bad"><script>'), null)
})
