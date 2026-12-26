import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {demo,coverage,secondDemo} from '../core/model'
import {parseReport,cbom,inspectBytes} from '../core/files'
import {parseCertificate} from '../core/cert'
import {advancedEvidence} from '../site/advanced'
const at='2026-12-27T00:00:00Z'
const pem=readFileSync('fixtures/example.pem')
const der=Buffer.from(pem.toString().split('-----')[2],'base64')
const parse=(r:unknown,compare=false)=>parseReport(JSON.stringify(r),at,compare)
test('QR-17 one public certificate only, no identifiers',()=>{
 const a=parseCertificate(pem,at)
 assert.deepEqual(a,parseCertificate(der,at))
 assert.equal(a.client.key,'EC')
 assert.equal(a.client.signature,'ECDSA')
 assert.equal(a.assessments.find(o=>o.use==='signature')?.status,'migrate')
 assert.ok(!JSON.stringify(a).includes('demo.invalid'))
 for(const val of [Buffer.concat([pem,pem]),Buffer.concat([der,der]),Buffer.concat([pem,Buffer.from('PRIVATE KEY')]),Buffer.from('-----BEGIN PRIVATE KEY-----\nAQID\n-----END PRIVATE KEY-----'),Buffer.alloc(65537),Buffer.alloc(0),der.subarray(0,20)])assert.throws(()=>parseCertificate(val,at))
})
test('QR-18 rules and evidence must agree',()=>{
 const d=demo()
 assert.deepEqual(parse(d),d)
 const bad=structuredClone(d)
 bad.assessments[0].status='verified'
 assert.throws(()=>parse(bad))
 assert.throws(()=>parse({...d,extra:'leak'}))
 assert.throws(()=>parse({...d,schemaVersion:'9'}))
 assert.throws(()=>parse({...d,rulesetChecksum:'a'.repeat(64)}))
 assert.throws(()=>parseReport('['.repeat(60)+']'.repeat(60),at))
 assert.throws(()=>parseReport('{}',at))
 assert.throws(()=>inspectBytes(5*1024*1024+1,false))
 assert.throws(()=>parse({...d,observations:[d.observations[0],...d.observations]}))
 assert.equal(parse({...d,rulesetVersion:'1.0'},true).rulesetVersion,'1.0')
 assert.throws(()=>parse({...d,rulesetVersion:'1.0'}))
 assert.deepEqual(parse(secondDemo()),secondDemo())
})
test('QR-18 QR-26 official local CycloneDX schema, references and evidence loss',()=>{
 const b=cbom(demo())
 const r=parse(b)
 assert.deepEqual(coverage(r),{total:2,remaining:2,reviewed:0,excluded:0})
 assert.ok(r.observations.every(o=>o.source==='component'))
 assert.throws(()=>parse({...b,components:[{}]}))
 assert.throws(()=>parse({...b,dependencies:[{ref:'ghost',dependsOn:[]}]}))
 assert.throws(()=>parse({...b,specVersion:'1.5'}))
 assert.throws(()=>parse({...b,components:Array(513).fill(b.components[1])}))
 assert.ok(!JSON.stringify(parse({...b,components:b.components.map(x=>({...x,name:'Secret-Example'}))})).includes('Secret-Example'))
})
test('QR-18 QR-31 reject contradictory or relabelled evidence',()=>{
 const d=demo()
 const tls={...d,scope:'tls' as const,observations:d.observations.filter(o=>o.control.startsWith('tls-')),assessments:d.assessments.filter(o=>o.control.startsWith('tls-'))}
 assert.deepEqual(parse(tls),tls)
 for(const client of [{...tls.client,validation:'invalid'},{...tls.client,protocol:'TLS 1.2'},{...tls.client,signature:'ML-DSA'},{...tls.client,error:'hostname'},{...tls.client,notAfter:'2025-01-01T00:00:00Z'},{...tls.client,chain:[{...tls.client.chain![0],wildcards:10}]},{...tls.client,handshake:{...tls.client.handshake,cipher:'TLS_SECRET_DATA'}}]){
  assert.throws(()=>parse({...tls,client}))
 }
 assert.throws(()=>parse({...tls,scope:'inventory'}))
 assert.throws(()=>parse({...tls,scope:'demo'}))
 assert.throws(()=>parse({...d,client:{...d.client,group:false}}))
 assert.throws(()=>parse({...d,client:{...d.client,chain:[{...d.client.chain![0],signature:'private.marker'}]}}))
 assert.deepEqual(parse(parseCertificate(pem,at)),parseCertificate(pem,at))
})

test('QR-38 the six profile results are separate from the default handshake and reject mixed evidence',()=>{
 const d=demo()
 const tls={...d,scope:'tls' as const,observations:d.observations.filter(o=>o.control.startsWith('tls-')),assessments:d.assessments.filter(o=>o.control.startsWith('tls-'))}
 const advanced=JSON.parse(readFileSync('fixtures/advanced.json','utf8'))
 const load=(extra:unknown)=>parse({...tls,client:{...tls.client,advanced:extra}})
 const r=load(advanced)
 assert.deepEqual(r.assessments,tls.assessments)
 const summary=advancedEvidence('sv',r)!
 assert.equal(summary.hybrid,2)
 assert.equal(summary.profiles[0].selected,'TLS 1.3 · X25519MLKEM768 · HTTP/2')
 assert.equal(summary.profiles[1].selected,'TLS 1.3 · HTTP/2')
 const interrupted=structuredClone(advanced)
 interrupted.profiles[1]={...interrupted.profiles[3],id:interrupted.profiles[1].id,status:'timeout'}
 assert.equal(advancedEvidence('en',load(interrupted))!.hybrid,2)
 assert.equal(r.client.advanced?.profiles[5].cipher,'TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256')
 for(const invalid of [{nameMatch:'wildcard'},{missing:8},{extra:1},{ocsp:'absent'},{ocsp:'marker'},{anchorSent:true},{certificateBytes:999999},{profiles:[]},{hostname:'private.marker'}]){
  assert.throws(()=>load({...advanced,...invalid}))
 }
 for(const [index,patch] of [[0,{group:'X25519'}],[0,{certificate:'different'}],[1,{id:'classic13'}],[2,{group:'X25519MLKEM768'}],[3,{status:'ok'}],[3,{status:'skipped'}],[3,{protocol:'TLS 1.3'}],[4,{group:'X25519MLKEM768'}],[5,{protocol:'TLS 1.3'}],[5,{cipher:'unscoped'}]] as const){
  const copy=structuredClone(advanced)
  Object.assign(copy.profiles[index],patch)
  assert.throws(()=>load(copy))
 }
 assert.throws(()=>parse({...d,client:{...d.client,advanced}}))
 const cert=parseCertificate(pem,at)
 assert.throws(()=>parse({...cert,client:{...cert.client,advanced}}))
})
