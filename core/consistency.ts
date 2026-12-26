import {profileIds} from './details'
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
 if(c.advanced)check(r.scope==='tls'&&h&&c.validation==='valid')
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
 if(c.advanced){
  const a=c.advanced,first=a.profiles[0]!
  check(first.status==='ok'&&first.certificate==='same'&&first.group===g.value&&first.protocol===c.protocol&&first.alpn===h.alpn&&first.cipher===h.cipher&&first.retry===h.helloRetry)
  check(a.nameMatch!=='wildcard'||leaf.wildcards>0)
  check(a.nameMatch!=='exact'||leaf.dnsNames>leaf.wildcards)
  check(a.certificateBytes<=first.received&&(a.ocsp!=='absent')===h.ocspStapled)
  check(a.missing<=Math.max(0,chain.length-2)&&(!a.anchorSent||chain.length>1))
  check(h.presented===Math.max(1,chain.length-1)-a.missing+Number(a.anchorSent)+a.extra)
  for(const [i,p] of a.profiles.entries()){
   check(p.id===profileIds[i])
   if(p.status!=='ok'){
    check(!p.protocol&&!p.group&&!p.cipher&&!p.alpn&&!p.certificate&&!p.retry)
    if(p.status==='skipped')check(!p.ms&&!p.sent&&!p.received)
    continue
   }
   check(p.protocol&&p.cipher&&p.certificate&&p.sent&&p.received)
   check((p.protocol==='TLS 1.3')===/^TLS_(AES|CHACHA20)/.test(p.cipher))
   if(i>0)check(p.protocol===(p.id==='classic12'?'TLS 1.2':'TLS 1.3'))
   if(i>0&&i<4)check(p.group===p.id)
   if(i>=4)check(p.group&&!p.group.includes('MLKEM'))
  }
 }
 check(obs.every(o=>['tls-group','tls-signature','session-cipher','session-hash'].includes(o.control)))
 for(const [id,use] of [['session-cipher','symmetric'],['session-hash','hash']]){
  const o=item(id)
  if(o){
   const fragment=use==='hash'?o.value.replace('-',''):o.value.replaceAll('-','_')
   check(o.source==='session'&&o.use===use&&!!o.value&&h.cipher.includes('_'+fragment))
  }
 }
}
