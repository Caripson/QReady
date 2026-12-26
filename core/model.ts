import exampleClient from '../fixtures/session.json'
import type {ChainItem,Handshake,Advanced} from './details'
import rules from '../rules/assessment.json'
import example from '../fixtures/demo.json'
import {checksum} from '../.generated/checksum'
import {version} from '../package.json'

export const ruleHash=checksum
export const rulesVersion=rules.version
export const toolVersion=version

export type Use='agreement'|'signature'|'symmetric'|'hash'|'key'|'storage'|'integration'|'dependency'
export type Source='session'|'certificate'|'configuration'|'component'|'supplier'|'self'|'unknown'
export type Status='verified'|'migrate'|'partial'|'unknown'|'na'
export type Reason='missing'|'unsupported'|'stale'|'future'|'limited'|'timeout'|'invalid'|'failed'|'outside'|'unmeasured'|'conflict'
export interface Observation {
 asset:string; control:string; source:Source; use:Use; value:string; observedAt:string
 reason?:Reason
}
export interface Assessment extends Observation {
 status:Status; rule:string; reference:string
}
export type Scope='demo'|'tls'|'file'|'inventory'|'cbom'
export interface Client {
 chain?:ChainItem[];handshake?:Handshake;advanced?:Advanced;error?:string;
 group:boolean; protocol?:string; validation?:'valid'|'invalid'|'unknown'; 
 key?:string; signature?:string; notBefore?:string; notAfter?:string
}
export interface Report {
 schemaVersion:string; toolVersion:string; rulesetVersion:string; rulesetChecksum:string
 measuredAt:string; assessedAt:string; scope:Scope; client:Client; excluded:string[]
 observations:Observation[]; assessments:Assessment[]
}
export const identity=(o:Observation)=>[o.asset,o.control,o.use].join('/')
const order=(a:Observation,b:Observation)=>identity(a)<identity(b)?-1:identity(a)>identity(b)?1:0

export function assess(observations:Observation[],at:string):Assessment[]{
 const seen=new Set<string>()
 return [...observations].sort(order).map((o):Assessment=>{
  const id=identity(o)
  if(seen.has(id)) throw Error('duplicate')
  seen.add(id)
  const elapsed=Date.parse(at)-Date.parse(o.observedAt)
  const found=rules.rules.find(r=>r.use===o.use&&r.values.includes(o.value)&&r.sources.includes(o.source))
  const reason=o.reason??(!o.value?'missing':!Number.isFinite(elapsed)?'invalid':elapsed<0?'future':
   elapsed>rules.maxAgeDays*86400000?'stale':!['session','certificate'].includes(o.source)?'limited':!found?'unsupported':undefined)
  if(reason || !found)return {...o,reason,rule:'EVID-01',status:reason==='outside'?'na':'unknown',reference:'inventory'}
  return {...o,rule:found.id,status:found.status as Status,reference:found.reference}
 })
}
export function makeReport(observations:Observation[],at:string,scope:Scope,client:Client={group:false},excluded:string[]=[]):Report{
 return {schemaVersion:'1.0',toolVersion:version,rulesetVersion:rules.version,rulesetChecksum:ruleHash,
  measuredAt:observations.map(o=>o.observedAt).sort().at(-1)??at,assessedAt:at,scope,client,excluded,
  observations:[...observations].sort(order),assessments:assess(observations,at)}
}
export function demo(){
 return makeReport(example as Observation[],example[0].observedAt,'demo',structuredClone(exampleClient) as Client)
}
export function secondDemo(){
 const a=demo()
 const time='2026-12-24T10:00:00Z'
 return makeReport([...a.observations.filter(o=>o.control!=='legacy').map(o=>({...o,observedAt:time,value:o.control==='tls-signature'?'ML-DSA':o.value})),
 {control:'session-hash',source:'session',use:'hash',asset:'A',value:'SHA-384',observedAt:time}],time,'demo',
 {group:true,protocol:'TLS 1.3',validation:'valid',key:'EC',signature:'ML-DSA'})
}
export function coverage(r:Report){
 const total=r.assessments.filter(o=>o.status!=='na').length
 const remaining=r.assessments.filter(o=>o.status==='unknown').length
 return {total,remaining,reviewed:total-remaining,excluded:r.assessments.length-total}
}
export function compare(a:Report,b:Report){
 const scopeChanged=a.scope!==b.scope||[...a.excluded].sort().join('/')!==[...b.excluded].sort().join('/')
 const rulesChanged=a.rulesetChecksum!==b.rulesetChecksum||a.rulesetVersion!==b.rulesetVersion
 const oldItems=new Map(a.assessments.map(o=>[identity(o),o]))
 const newItems=new Map(b.assessments.map(o=>[identity(o),o]))
 const rows=[...new Set([...oldItems.keys(),...newItems.keys()])].sort().map(id=>{
  const before=oldItems.get(id),after=newItems.get(id)
  const change=!before?'added':!after?'untested':scopeChanged||rulesChanged?'incomparable':
  (after.reason&&['failed','timeout','unmeasured'].includes(after.reason))?'untested':
  (before.value!==after.value||before.source!==after.source||before.status!==after.status||before.reason!==after.reason)?'changed':'same'
  return {id,control:(before??after)!.control,change,before,after}
 })
 return {scopeChanged,rulesChanged,rows}
}

export type Answer='yes'|'no'|'unknown'|'internal'|'skip'
export type Quick={answers:(Answer|undefined)[],period?:'brief'|'medium'|'long'}
export type Task='owner'|'lifetime'|'map'|'inventory'|'supplier'|'internal'|'pilot'|'verify'|'archive'|'review'|'repeat'|'issuer'|'clients'
export const blank=():Quick=>({answers:Array(6).fill(undefined)})
export function answer(a:Quick,i:number,choice:Answer){
 a.answers[i]=choice
 if(i===1&&choice!=='yes')delete a.period
}
export function plan(q:Quick):Task[]{
 const tasks:Task[]=[]
 const yes=(n:number)=>q.answers[n]==='yes'
 if(!yes(0))tasks.push('owner')
 if(!yes(1)||!q.period)tasks.push('lifetime')
 const ask=()=>{if(!yes(4))tasks.push(q.answers[4]==='internal'?'internal':'supplier')}
 if(q.period==='long')ask()
 if(!yes(2))tasks.push('map')
 if(!yes(3))tasks.push('inventory')
 if(q.period!=='long')ask()
 if(!yes(5))tasks.push('pilot')
 if(tasks.length<3)tasks.push('verify')
 return tasks.slice(0,3)
}
export function technicalPlan(report:Report):Task[]{
 if(report.scope==='demo')return ['archive','review','repeat']
 const tasks:Task[]=[]
 if(report.assessments.some(x=>x.status==='unknown'))tasks.push('inventory')
 if(report.assessments.some(x=>x.status==='migrate'&&x.use==='agreement'))tasks.push('review')
 if(report.assessments.some(x=>x.status==='migrate'&&x.use==='signature'))tasks.push('issuer')
 if(report.scope==='tls'&&report.client.validation==='valid'&&tasks.length<2)tasks.push('clients')
 if(report.scope==='file') tasks.push('map')
 tasks.push('repeat')
 return tasks.slice(0,3)
}
