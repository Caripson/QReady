import {demo,secondDemo,type Report} from './model'

// AJV covers shape and size. Check links between the evidence, scope, TLS
// handshake and leaf. Consistency does not authenticate a report's issuer.
function same(a:unknown,b:unknown):boolean{
 if(a===b)return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 const left=Object.entries(a)
 return left.length===Object.keys(b).length&&left.every(([k,v])=>Object.hasOwn(b,k)&&same(v,(b as Record<string,unknown>)[k]))
}
function check(condition:unknown):asserts condition{
 if(!condition)throw Error('format')
}
export function checkConsistency(r:Report){
 const c=r.client, h=c.handshake, chain=c.chain??[], leaf=chain[0]
 const obs=r.observations
 const at=Date.parse(r.measuredAt)
 check(Number.isFinite(at)&&Number.isFinite(Date.parse(r.assessedAt))&&at<=Date.parse(r.assessedAt))
 check(Math.max(...obs.map(o=>Date.parse(o.observedAt)))===at)
 const item=(control:string)=>obs.find(o=>o.control===control)
 const g=item('tls-group')
 const sig=item(r.scope==='file'?'cert-signature':'tls-signature')
 if(r.scope==='demo'){
  check([demo(),secondDemo()].some(x=>same(x.client,c)&&same(x.observations,obs)&&same(x.excluded,r.excluded)&&x.assessedAt===r.assessedAt))
  return
 }
 if(r.scope==='cbom'||r.scope==='inventory'){
  check(same(c,{group:false})&&obs.every(o=>o.source==='component'||r.scope==='inventory'&&o.source==='configuration'))
  return
 }
 check(obs.every(o=>o.observedAt===r.measuredAt&&o.asset===obs[0].asset))
 check(new Set(obs.map(x=>x.control)).size===obs.length)
 for(const cert of chain){
  check(Date.parse(cert.notBefore)<=Date.parse(cert.notAfter)&&cert.wildcards<=cert.dnsNames)
 }
 if(leaf){
  check(c.key===leaf.key&&c.notAfter===leaf.notAfter&&c.notBefore===leaf.notBefore)
  const family=leaf.signature.includes('RSA')?'RSA':leaf.signature.startsWith('ECDSA')?'ECDSA':leaf.signature.startsWith('DSA-')?'DSA':leaf.signature
  check(c.signature===family&&c.signature===sig?.value&&sig.use==='signature'&&sig.source==='certificate')
 }
 if(r.scope==='file'){
  const key=item('cert-key')
  check(leaf&&chain.length===1&&!c.group&&!h&&!c.error&&!c.protocol&&!c.validation&&obs.length===2&&key?.source==='certificate'&&key.use==='key'&&key.value===c.key)
  return
 }
 check(g?.use==='agreement'&&sig?.use==='signature')
 if(c.validation!=='valid'){
  check(c.error&&!h&&!c.protocol&&!chain.length&&!c.key&&!c.signature&&!c.notBefore&&!c.notAfter)
  check(obs.length===2&&obs.every(o=>o.source==='unknown'&&!!o.reason&&!o.value))
  check((c.validation==='invalid')===['invalid','authority','hostname','validity'].includes(c.error))
  return
 }
 check(!c.error&&c.protocol&&h&&h.presented>0&&leaf&&g.source==='session'&&(!g.value||c.group))
 check(chain.every(cert=>Date.parse(cert.notBefore)<=at&&at<=Date.parse(cert.notAfter)))
 check((c.protocol==='TLS 1.3')===/^TLS_(AES|CHACHA20)/.test(h.cipher))
 if(g.value.includes('MLKEM'))check(c.protocol==='TLS 1.3')
 check(obs.every(o=>['tls-group','tls-signature','session-cipher','session-hash'].includes(o.control)))
 for(const [id,use] of [['session-cipher','symmetric'],['session-hash','hash']]){
  const o=item(id)
  if(o){
   const fragment=use==='hash'?o.value.replace('-',''):o.value.replaceAll('-','_')
   check(o.source==='session'&&o.use===use&&!!o.value&&h.cipher.includes('_'+fragment))
  }
 }
}
