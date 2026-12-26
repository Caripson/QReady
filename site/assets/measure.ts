import type {State} from '../checks'
import {normalizeHost,isLocal} from '../domain'
import {base} from '../shared'
import configuration from '../service.json'
export type Result={issue?:string,challenge?:string,expires?:number}
let controller:AbortController|undefined
export function cancelCheck(){controller?.abort();controller=undefined}
export async function scan(s:State,refresh:(focus?:string)=>void){
 if(s.reading)return
 const host=normalizeHost(s.host)
 const local=isLocal()
 const endpoint=local?base+'api/check':configuration.endpoint
 if(!host||!!endpoint&&!s.authorized){
 s.issue=host?'permission':'blocked'
 refresh()
 document.getElementById(host?'consent':'domain-input')?.focus()
 return
 }
 if(!endpoint){s.issue='local';s.host=host;refresh('handoff');document.querySelector('#scan-result')?.scrollIntoView({block:'nearest'});return}
 s.issue='';s.host=host;s.reading=true;refresh()
 const abort=controller=new AbortController()
 const timer=setTimeout(()=>abort.abort(),12500)
 try{
 const verify=!local&&s.challenge!==''
 const payload=local?{host,authorized:true}:{host,authorized:true,action:verify?'verify':'challenge',token:s.challenge}
 const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',credentials:'omit',body:JSON.stringify(payload),signal:abort.signal})
 const raw=await response.text()
 if(controller!==abort)return
 if(response.status===429){s.issue='busy';return}
 if(!response.ok||!local&&!verify){
 const reply:Result=JSON.parse(raw)
 if(response.ok&&reply.challenge&&/^qready=[a-zA-Z0-9._-]{20,128}$/.test(reply.challenge)&&typeof reply.expires==='number'){
 s.challenge=reply.challenge;s.expires=reply.expires;return
 }
 s.issue=reply.issue&&['dns','blocked','busy','limit','proof','expired','paused'].includes(reply.issue)?reply.issue:'failed'
 if(s.issue==='expired')s.challenge=''
 return
 }
 const {parseReport}=await import('../../core/files')
 if(controller!==abort)return
 const report=parseReport(raw,new Date().toISOString())
 if(report.scope!=='tls')throw Error('format')
 s.report=report
 s.challenge=''
 }catch(err){
 if(controller===abort)s.issue=abort.signal.aborted?'limit':err instanceof Error&&err.message==='version'?'version':'failed'
 }finally{
 clearTimeout(timer)
 if(controller===abort){
 controller=undefined
 s.reading=false
 refresh(s.report?'step':undefined)
 if(!s.report)document.querySelector('#scan-result')?.scrollIntoView({block:'nearest'})
 }
 }
}
