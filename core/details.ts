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
