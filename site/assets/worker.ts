import {inspectDkim} from '../../core/dkim'
import {parseReport} from '../../core/files'
import {parseCertificate} from '../../core/cert'
import {inspectBytes} from '../../core/limits'
import sample from '../../fixtures/example.pem'
self.onmessage=async({data}:{data:{file?:File,id:string,records?:string[][],pasted?:boolean}})=>{
 if(data.id==='dkim'&&data.records){
  self.postMessage(await Promise.all(data.records.map(r=>inspectDkim(r,data.pasted))))
  return
 }
 const cert=data.id==='t1'
 try{
 const at=new Date().toISOString()
 if(data.file)inspectBytes(data.file.size,cert)
 const bytes=data.file?new Uint8Array(await data.file.arrayBuffer()):new TextEncoder().encode(sample)
 const r=cert?parseCertificate(bytes,at):parseReport(new TextDecoder('utf-8',{fatal:true}).decode(bytes),at,data.id==='t4')
 if(data.id==='t3'&&!['demo','tls'].includes(r.scope))throw Error('scope')
 self.postMessage({report:r})
 }catch(err){
 const code=err instanceof Error?err.message:''
 self.postMessage({issue:['empty','size','version','cert','limit','scope'].includes(code)?code:'format'})
 }
}
