import {inspect} from './inspect'
import * as asn1js from 'asn1js'
import {Certificate} from 'pkijs'
import {makeReport} from './model'
import {inspectBytes} from './limits'
const keyTypes:Record<string,string>={'1.2.840.113549.1.1.1':'RSA','1.2.840.113549.1.1.10':'RSA','1.2.840.10045.2.1':'EC','1.3.101.112':'Ed25519','1.3.101.113':'Ed448','1.2.840.10040.4.1':'DSA'}
function signatureName(oid:string){
 if(/^1\.2\.840\.113549\.1\.1\.(4|5|10|11|12|13|14)$/.test(oid))return 'RSA'
 if(/^1\.2\.840\.10045\.4\.(1|3\.[1-4])$/.test(oid))return 'ECDSA'
 if(oid==='1.3.101.112'||oid==='1.3.101.113')return keyTypes[oid]
 if(/^2\.16\.840\.1\.101\.3\.4\.3\.(17|18|19)$/.test(oid))return 'ML-DSA'
 if(/^2\.16\.840\.1\.101\.3\.4\.3\.(2[0-9]|3[01])$/.test(oid))return 'SLH-DSA'
 return 'unknown'
}
function singleDER(bytes:Uint8Array){
 if(bytes[0]===0x30)return Uint8Array.from(bytes)
 const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
 const match=/^\s*-----BEGIN CERTIFICATE-----\r?\n([a-zA-Z0-9+/=\r\n]+)-----END CERTIFICATE-----\s*$/.exec(text)
 if(!match)throw Error('cert')
 const clean=match[1].replace(/[\r\n]/g,'')
 const bin=atob(clean)
 if(btoa(bin)!==clean)throw Error('cert')
 return Uint8Array.from(bin,c=>c.charCodeAt(0))
}
export function parseCertificate(bytes:Uint8Array,at:string){
 inspectBytes(bytes.length,true)
 try{
 const der=singleDER(bytes)
 const sequence=asn1js.fromBER(der.buffer)
 if(sequence.offset!==der.length||sequence.result.error||sequence.result.lenBlock.isIndefiniteForm)throw Error('cert')
 const cert=new Certificate({schema:sequence.result})
 if(cert.signature.algorithmId!==cert.signatureAlgorithm.algorithmId||!cert.signatureValue.valueBlock.valueHexView.length||!cert.subjectPublicKeyInfo.subjectPublicKey.valueBlock.valueHexView.length)throw Error('cert')
 const keyOid=cert.subjectPublicKeyInfo.algorithm.algorithmId
 const key=keyTypes[keyOid]??signatureName(keyOid)
 const signature=signatureName(cert.signatureAlgorithm.algorithmId)
 const notBefore=cert.notBefore.value.toISOString(),notAfter=cert.notAfter.value.toISOString()
 if(notBefore>notAfter)throw Error('cert')
 const common={asset:'A',source:'certificate' as const,observedAt:at}
 return makeReport([{...common,control:'cert-key',use:'key',value:key},{...common,control:'cert-signature',use:'signature',value:signature}],at,'file',{group:false,key,signature,notBefore,notAfter,chain:[inspect(cert,key,signature,notBefore,notAfter)]},['trust','connection'])
 }catch{throw Error('cert')}
}
