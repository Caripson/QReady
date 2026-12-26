import validBom from '../.generated/inventory.cjs'
import validReport from '../.generated/report.cjs'
import {type Report,type Observation,type Use,identity,assess,makeReport,ruleHash,rulesVersion} from './model'
import {inspectBytes} from './limits'
export {inspectBytes}
function bound(x:unknown,depth=0,budget={left:30000}){
 if(depth>32||--budget.left<0||typeof x==='string'&&x.length>16384||Array.isArray(x)&&x.length>512)throw Error('limit')
 if(x&&typeof x==='object'){
 for(const [k,v] of Object.entries(x)){
  if(['__proto__','prototype','constructor'].includes(k))throw Error('format')
  bound(v,depth+1,budget)
 }
 }
}
const primitive:Record<Use,string>={agreement:'key-agree',signature:'signature',hash:'hash',symmetric:'ae',key:'other',storage:'other',integration:'other',dependency:'unknown'}
type Component={type:string;name:string;'bom-ref'?:string;cryptoProperties?:{assetType:string;algorithmProperties?:{primitive?:string}};components?:unknown[]}
type Bom={bomFormat:string;specVersion:string;version:number;components:Component[];dependencies?:{ref:string;dependsOn?:string[];provides?:string[]}[]}
const knownAlgorithms=new Set(['RSA','ECDSA','Ed25519','Ed448','DSA','EC','ML-DSA','SLH-DSA','ML-KEM','X25519','P-256','P-384','P-521','X25519MLKEM768','SecP256r1MLKEM768','SecP384r1MLKEM1024','AES-128-GCM','AES-256-GCM','AES-256','CHACHA20-POLY1305','SHA-256','SHA-384','SHA-512','OpenSSL','LibreSSL','BoringSSL','Go TLS','OpenSSH','WireGuard','strongSwan'])
function decodeBom(b:Bom,at:string){
 if(b.specVersion!=='1.6')throw Error('version')
 if(!validBom(b)||!b.components?.length)throw Error('format')
 const refs=new Set<string>()
 for(const c of b.components){
 const r=c['bom-ref']
 if(c.components?.length||r&&refs.has(r))throw Error('format')
 if(r)refs.add(r)
 }
 for(const dep of b.dependencies??[]){
 if([dep.ref,...dep.dependsOn??[],...dep.provides??[]].some(ref=>!refs.has(ref)))throw Error('format')
 }
 const obs:Observation[]=[]
 for(const c of b.components){
 const props=c.cryptoProperties
 if(c.type!=='cryptographic-asset'||props?.assetType!=='algorithm')continue
 const p=props.algorithmProperties?.primitive??'unknown'
 const use:Use=['key-agree','kem'].includes(p)?'agreement':p==='signature'?'signature':p==='hash'?'hash':['ae','block-cipher','stream-cipher'].includes(p)?'symmetric':'dependency'
 obs.push({asset:'A',control:'component-'+(obs.length+1),source:'component',use,value:knownAlgorithms.has(c.name)?c.name:'unknown',observedAt:at})
 }
 if(!obs.length)throw Error('format')
 return makeReport(obs,at,'cbom',{group:false},['non-algorithm-data','actual-use'])
}
export function cbom(r:Report):Bom{
 const parts=r.observations.filter(o=>knownAlgorithms.has(o.value)&&['agreement','signature','symmetric','hash'].includes(o.use))
 if(!parts.length)throw Error('empty')
 const components:Component[]=parts.map((o,i)=>({type:'cryptographic-asset',name:o.value,'bom-ref':'algorithm-'+(i+1),cryptoProperties:{assetType:'algorithm',algorithmProperties:{primitive:primitive[o.use]}}}))
 const b={bomFormat:'CycloneDX',specVersion:'1.6',version:1,components:[{type:'application',name:'Service A','bom-ref':'service-A'},...components],dependencies:[{ref:'service-A',dependsOn:components.map(c=>c['bom-ref']!)}]}
 if(!validBom(b))throw Error('format')
 return b
}
export function parseReport(text:string,at:string,comparison=false):Report{
 inspectBytes(new TextEncoder().encode(text).length,false)
 let data
 try{data=JSON.parse(text)}catch{throw Error('format')}
 bound(data)
 if(data?.bomFormat==='CycloneDX'&&!comparison)return decodeBom(data,at)
 if(data?.schemaVersion&&data.schemaVersion!=='1.0')throw Error('version')
 if(!validReport(data))throw Error('format')
 const r:Report=data
 const same=r.rulesetVersion===rulesVersion&&r.rulesetChecksum===ruleHash
 if(!same&&(!comparison||r.rulesetVersion===rulesVersion))throw Error('version')
 const items=assess(r.observations,r.assessedAt)
 if(items.length!==r.assessments.length||new Set(r.assessments.map(identity)).size!==items.length)throw Error('format')
 for(const item of items){
 const original=r.assessments.find(a=>identity(a)===identity(item))
 if(!original||original.source!==item.source||original.value!==item.value||original.observedAt!==item.observedAt)throw Error('format')
 if(same&&(original.status!==item.status||original.rule!==item.rule||original.reason!==item.reason||original.reference!==item.reference))throw Error('format')
 if(!same&&item.status==='unknown'&&original.status==='verified')throw Error('format')
 if(item.source==='session'&&item.use==='agreement'&&item.status!=='unknown'&&(!r.client.group||r.client.validation!=='valid'))throw Error('format')
 }
 if(r.scope==='demo'&&!comparison&&r.observations.length!==4)throw Error('format')
 if(same)r.assessments=items
 return r
}
