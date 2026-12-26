import {reportList} from '../site/report'
import {diagnostics} from '../site/diagnostics'
import {keyAgreement} from '../core/verdict'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {demo,assess,coverage,compare,plan,answer,blank,ruleHash,makeReport} from '../core/model'
import {escapeHTML,csv} from '../core/export'

test('QR-02 Service A, only two of four can be assessed',()=>{
 const r=demo()
 assert.deepEqual(coverage(r),{total:4,reviewed:2,remaining:2,excluded:0})
 assert.deepEqual(r.assessments.map(x=>[x.control,x.status]),[
  ['archive','unknown'],['legacy','unknown'],['tls-group','verified'],['tls-signature','migrate']])
 assert.ok(r.assessments.filter(x=>x.status==='unknown').every(x=>x.reason==='missing'))
})
test('QR-02, QR-14 I don’t know, self-hosted, skipped and changed answers',()=>{
 const a=blank()
 assert.deepEqual(plan(a).slice(0,2),['owner','lifetime'])
 for(let i=0;i<6;i++) answer(a,i,'unknown')
 assert.ok(plan(a).length<=3)
 for(const i of [0,1,2,3]) answer(a,i,'yes')
 a.period='long'
 assert.equal(plan(a)[0],'supplier')
 answer(a,4,'internal')
 assert.equal(plan(a)[0],'internal')
 answer(a,1,'skip')
 assert.equal(a.period,undefined)
 assert.equal(plan(a)[0],'lifetime')
 assert.equal(a.answers[1],'skip')
})
test('QR-04 rule bytes, stable order and case file',()=>{
 assert.equal(createHash('sha256').update(readFileSync('rules/assessment.json')).digest('hex'),ruleHash)
 assert.deepEqual(demo(),demo())
 const r=demo()
 assert.deepEqual(assess([...r.observations].reverse(),r.assessedAt),r.assessments)
})
test('QR-04 no positive result from configured, component, supplier, self, missing, stale or future evidence',()=>{
 const r=demo(),group=r.observations.find(x=>x.control==='tls-group')!
 for (const source of ['configuration','component','supplier','self','unknown'] as const)
   assert.equal(assess([{...group,source}],r.assessedAt)[0].status,'unknown')
 for (const at of ['2025-01-01T12:00:00Z','2028-01-01T12:00:00Z'])
   assert.equal(assess([group],at)[0].status,'unknown')
 assert.equal(assess([{...group, value:'AES-256'}],r.assessedAt)[0].status,'unknown')
 assert.equal(assess([{...group,reason:'timeout'}],r.assessedAt)[0].status,'unknown')
})
test('QR-19 missing results cannot be improvements, rule & scope changes are separate',()=>{
 const a=demo()
 const b=makeReport(a.observations.filter(o=>o.control!=='archive'),a.assessedAt,'demo')
 assert.equal(compare(a,b).rows.find(x=>x.control==='archive')?.change,'untested')
 assert.equal(compare(a,{...b,scope:'tls'}).scopeChanged,true)
 assert.equal(compare(a,{...b,rulesetVersion:'2.0'}).rulesChanged,true)
})
test('QR-21 exports render passive text and neutralise spreadsheet formulas',()=>{
 assert.equal(escapeHTML('<i>"&'), '&lt;i&gt;&quot;&amp;')
 for(const v of ['=1+2','+SUM(1)','  -1','@a','\t=9','\r@x']) assert.ok(csv([[v]]).includes('"\''))
 assert.ok(csv([['a"b']]).includes('a""b'))
})
test('QR-23 hybrid session and conventional issuer signature give separate results',()=>{
 const r=demo()
 assert.equal(keyAgreement(r),'hybrid')
 assert.equal(r.assessments.find(o=>o.control==='tls-signature')?.status,'migrate')
 assert.match(reportList('sv',r),/Klassisk signatur/)
 assert.doesNotMatch(reportList('sv',r),/Migrationsbehov/)
 assert.match(diagnostics('sv',r),/HTTP-version.*HTTP\/2/)
 assert.match(diagnostics('sv',r),/X25519MLKEM768.*Postkvantstöd/)
 assert.match(diagnostics('en',r),/X25519MLKEM768.*Post-quantum/)
 const group=r.assessments.find(a=>a.control==='tls-group')!
 group.value='X25519';group.status='migrate'
 assert.equal(keyAgreement(r),'traditional')
 r.client.validation='invalid'
 assert.equal(keyAgreement(r),'unknown')
})
