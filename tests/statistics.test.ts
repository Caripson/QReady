import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../site/content/measurements.json'
import {studies} from '../site/content/statistics'
test('QR-04 statistics preserve denominators, precision, dates and primary sources',()=>{
 const {hostinger:h,pluto:p}=data
 assert.equal(h.httpsMillions,247.1)
 assert.equal(h.domainsMillions,365.8)
 assert.equal(h.share,72.4)
 assert.ok(Math.abs((h.offeringMillions+h.otherMillions)-h.httpsMillions)<.11)
 assert.deepEqual([p.rsaCertificate,p.missingExchange,p.publishedDKIM].map(x=>Math.round(x/p.companies*100)),[97,84,78])
 for(const lang of ['sv','en'] as const){
  const block=studies(lang)
  for(const x of [h.url,p.url,h.completedBy,h.published,p.published,data.checked,'.au','.uk','.nl','.de','482','415','388','495'])assert.ok(block.includes(x))
  assert.ok(block.includes(lang==='sv'?'72,4':'72.4'))
 }
})
