import test from 'node:test'
import assert from 'node:assert/strict'
import {readableText, clampText, isShouting} from '../lib/readable-text.ts'

test('all-caps product copy becomes sentence case with abbreviations and brands kept', () => {
  const out = readableText('NEW INDIA SOLAR ACDB IS AN AC DISTRIBUTION BOX WITH SCHUTZ SPD, SIEMENS C32 MCB,MCB, TERMINAL BLOCKS, 1 IN1 OUT, SHINGLE PHASE ACDB BOX, 1 TO 6 KW ACDB BOX')
  assert.equal(out, 'New India Solar ACDB is an AC distribution box with Schutz SPD, Siemens C32 MCB, MCB, terminal blocks, 1 in 1 out, single phase ACDB box, 1 to 6 kW ACDB box')
})

test('normal mixed-case text is left as written (apart from small typo fixes)', () => {
  assert.equal(readableText('Ready wired ACDB for 3kw rooftop systems.'), 'Ready wired ACDB for 3 kW rooftop systems.')
  assert.equal(readableText(''), '')
  assert.equal(readableText(null), '')
  assert.equal(isShouting('ACDB DCDB'), false)
})

test('every sentence starts with a capital letter', () => {
  assert.equal(readableText('FIRST SENTENCE ABOUT THE BOX. SECOND ONE HERE.'), 'First sentence about the box. Second one here.')
})

test('clampText cuts at a word and never exceeds the limit', () => {
  const long = 'ACDB DCDB Combo – Schutz SPD + Siemens MCB + Orbit DC Fuse | 1–6 kW Rooftop Solar'
  const out = clampText(long, 60)
  assert.ok(out.length <= 60)
  assert.ok(out.endsWith('…'))
  assert.equal(clampText('Short title', 60), 'Short title')
})
