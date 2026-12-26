import {type Certificate} from 'pkijs'
import {type ChainItem} from './details'

const signing:Record<string,string>={
 '1.2.840.10045.4.3.2':'ECDSA-SHA256','1.2.840.10045.4.3.3':'ECDSA-SHA384','1.2.840.10045.4.3.4':'ECDSA-SHA512',
 '1.2.840.113549.1.1.11':'SHA256-RSA','1.2.840.113549.1.1.12':'SHA384-RSA','1.2.840.113549.1.1.13':'SHA512-RSA','1.2.840.113549.1.1.10':'RSA-PSS'
}
const extUsage:Record<string,string>={'2.5.29.37.0':'anyUsage','1.3.6.1.5.5.7.3.1':'serverAuth','1.3.6.1.5.5.7.3.2':'clientAuth','1.3.6.1.5.5.7.3.3':'codeSigning','1.3.6.1.5.5.7.3.9':'ocspSigning'}
export function inspect(cert:Certificate,key:string,signature:string,notBefore:string,notAfter:string):ChainItem{
 const ext=(oid:string)=>cert.extensions?.find(e=>e.extnID===oid)?.parsedValue
 const has=(oid:string)=>!!cert.extensions?.some(e=>e.extnID===oid)
 const parsed=cert.subjectPublicKeyInfo.parsedKey
 let parameter=''
 if(parsed&&'namedCurve' in parsed&&/^P-\d{3}$/.test(parsed.namedCurve))parameter=parsed.namedCurve
 if(parsed&&'modulus' in parsed){
 const m=parsed.modulus.valueBlock.valueHexView
 const i=m.findIndex(x=>x!==0)
 if(i>=0)parameter=String((m.length-i-1)*8+32-Math.clz32(m[i]))
 }
 const names:{type:number,value:unknown}[]=ext('2.5.29.17')?.altNames??[]
 const dns=names.filter(x=>x.type===2)
 const bits:Uint8Array=ext('2.5.29.15')?.valueBlock?.valueHexView??new Uint8Array()
 const usage=['digitalSignature','contentCommitment','keyEncipherment','dataEncipherment','keyAgreement','certSign','crlSign','encipherOnly','decipherOnly'].filter((_,i)=>bits[Math.floor(i/8)]&(0x80>>(i%8)))
 for(const oid of ext('2.5.29.37')?.keyPurposes??[])if(extUsage[oid])usage.push(extUsage[oid])
 return {key,signature:signing[cert.signatureAlgorithm.algorithmId]??signature,parameter,notBefore,notAfter,isCA:!!ext('2.5.29.19')?.cA,version:cert.version+1,
 dnsNames:dns.length,wildcards:dns.filter(x=>String(x.value).startsWith('*.')).length,ipNames:names.filter(x=>x.type===7).length,
 usage,ocsp:!!ext('1.3.6.1.5.5.7.1.1')?.accessDescriptions?.some((d:{accessMethod:string})=>d.accessMethod==='1.3.6.1.5.5.7.48.1'),crl:has('2.5.29.31'),embeddedScts:has('1.3.6.1.4.1.11129.2.4.2')}
}
