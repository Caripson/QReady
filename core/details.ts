export type ChainItem={
 key:string;parameter:string;signature:string;notBefore:string;notAfter:string;isCA:boolean;version:number;
 dnsNames:number;wildcards:number;ipNames:number;usage:string[];ocsp:boolean;crl:boolean;embeddedScts:boolean
}
export type Handshake={
 cipher:string;alpn:string;family:string;presented:number;ocspStapled:boolean;tlsScts:number;
 helloRetry:boolean;resumed:boolean;dnsMs:number;tcpMs:number;tlsMs:number
}
export function validity(c:Pick<ChainItem,'notAfter'|'notBefore'>,at:string){
 const start=Date.parse(c.notBefore),end=Date.parse(c.notAfter),now=Date.parse(at)
 const days=Math.ceil((end-now)/86400000)
 const state=now<start?'future':end<now?'expired':days<=30?'renew':'current'
 return {days,state}
}

export const hybridGroups = ['X25519MLKEM768','SecP256r1MLKEM768','SecP384r1MLKEM1024'] as const
export const profileIds = ['default',...hybridGroups,'classic13','classic12'] as const
export type Profile = {
 id: typeof profileIds[number]
 status: 'ok'|'alert'|'timeout'|'certificate'|'failed'|'skipped'
 protocol: ''|'TLS 1.2'|'TLS 1.3'
 group: string
 cipher: string
 alpn: ''|'h2'|'http/1.1'
 certificate: ''|'same'|'different'
 retry:boolean
 sent:number
 received:number
 ms:number
}
export type Advanced = {
 profiles: Profile[]
 nameMatch:'exact'|'wildcard'|'other'
 certificateBytes:number
 ordered:boolean
 anchorSent:boolean
 extra:number
 missing:number
 ocsp:'absent'|'good'|'revoked'|'unknown'|'invalid'|'stale'
}
