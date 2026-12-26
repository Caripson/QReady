import * as asn1 from 'asn1js'
import {AlgorithmIdentifier,PublicKeyInfo} from 'pkijs'

export type DkimProblem='empty'|'missing'|'ambiguous'|'size'|'invalid'|'unsupported'|'revoked'|'service'
export type DkimObservation={key:'RSA'|'Ed25519';bits:number;testing:boolean;sha256:boolean}
export type DkimOutcome={issue:DkimProblem}|{observation:DkimObservation}

// Restrict quoted presentation format to consecutive fragments of a single TXT RR.
// Preserve record boundaries. Separate DNS answers must not be joined together.
function txtValue(input:string){
 const s=input.trim()
 if(!s.startsWith('"'))return s
 const parts=s.match(/"[^"\r\n]*"/g)
 if(!parts||s.replace(/"[^"\r\n]*"/g,'').trim())throw Error('format')
 return parts.map(part=>part.slice(1,-1)).join('')
}
function readTags(value:string){
 const tags=new Map<string,string>()
 const fields=value.trim().replace(/;$/,'').split(';')
 for(const field of fields){
  const pair=/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*([\x20-\x7e\t\r\n]*)$/.exec(field.trim())
  if(!pair||tags.has(pair[1]))throw Error('tag')
  if(pair[1]==='v'&&(tags.size||pair[2]!=='DKIM1'))throw Error('version')
  tags.set(pair[1],pair[2])
 }
 return tags
}
function derSequence(bytes:Uint8Array){
 const d=asn1.fromBER(Uint8Array.from(bytes).buffer)
 if(d.offset!==bytes.length||d.result.error||d.result.lenBlock.isIndefiniteForm||!(d.result instanceof asn1.Sequence))throw Error('der')
 return d.result
}
async function rsaBits(der:Uint8Array){
 const seq=derSequence(der)
 let spki:PublicKeyInfo
 if(seq.valueBlock.value[0] instanceof asn1.Integer){
  // RFC 6376 also describes the PKCS #1 public-key representation.
  spki=new PublicKeyInfo({
   algorithm:new AlgorithmIdentifier({algorithmId:'1.2.840.113549.1.1.1',algorithmParams:new asn1.Null()}),
   subjectPublicKey:new asn1.BitString({valueHex:Uint8Array.from(der).buffer})
  })
 }else spki=new PublicKeyInfo({schema:seq})
 if(spki.algorithm.algorithmId!=='1.2.840.113549.1.1.1'||spki.subjectPublicKey.valueBlock.unusedBits)throw Error('type')
 const values=derSequence(spki.subjectPublicKey.valueBlock.valueHexView).valueBlock.value
 if(values.length!==2||!values.every(v=>v instanceof asn1.Integer&&v.valueBlock.valueHexView.length>0&&v.valueBlock.valueHexView[0]<128))throw Error('public key')
 const pub=await crypto.subtle.importKey('spki',spki.toSchema().toBER(false),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
 const bits=(pub.algorithm as RsaKeyAlgorithm).modulusLength
 if(!Number.isInteger(bits)||bits<1)throw Error('length')
 return bits
}

export async function inspectDkim(records:string[],pasted=false):Promise<DkimOutcome>{
 if(records.length>8 || records.some(v=>typeof v!=='string'||v.length>8192) || records.reduce((s,v)=>s+v.length,0)>16384)return {issue:'size'}
 try{
  if(!pasted&&records.length===1&&records[0].trim()==='')return {issue:'empty'}
  const candidates=pasted?records.map(txtValue):records.filter(v=>/(?:^|;)\s*(?:v\s*=\s*DKIM1|p\s*=)/.test(v))
  if(!candidates.length)return {issue:'missing'}
  if(candidates.length!==1)return {issue:'ambiguous'}
  const tags=readTags(candidates[0])
  if(!tags.has('p'))return {issue:'invalid'}
  const value=tags.get('p')!.replace(/[ \r\n\t]/g,'')
  if(!value)return {issue:'revoked'}
  const key=tags.get('k')??'rsa'
  if(!['rsa','ed25519'].includes(key))return {issue:'unsupported'}
  const list=(k:string,fallback='')=>(tags.get(k)??fallback).split(':').map(v=>v.trim())
  if(!list('s','*').some(s=>s==='email'||s==='*'))return {issue:'service'}
  const binary=atob(value)
  if(btoa(binary)!==value)throw Error('base64')
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0))
  const flags={testing:list('t').includes('y'),sha256:list('h','sha256').includes('sha256')}
  if(key==='ed25519'){
   if(bytes.length!==32)return {issue:'invalid'}
   return {observation:{key:'Ed25519',bits:256,...flags}}
  }
  return {observation:{key:'RSA',bits:await rsaBits(bytes),...flags}}
 }catch{return {issue:'invalid'}}
}
