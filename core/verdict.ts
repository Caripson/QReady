import type {Report} from './model'

// A negotiated group is evidence about one key exchange, independent of
// the issuer signature, certificate subject key, cipher and suite hash.
export function keyAgreement(r:Report){
 const item=r.assessments.find(o=>o.use==='agreement'&&o.control==='tls-group'&&o.source==='session')
 if(!item||!['tls','demo'].includes(r.scope)||!r.client.group||r.client.validation!=='valid'||r.client.error)return 'unknown'
 if(item.status==='verified'&&r.client.protocol==='TLS 1.3')return 'hybrid'
 if(item.status==='migrate')return 'traditional'
 return 'unknown'
}
