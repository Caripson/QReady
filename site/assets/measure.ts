import type {State} from '../checks'
import {normalizeHost,isLocal} from '../domain'
import {base} from '../shared'
import configuration from '../service.json'
import {postOnline,signIn,signedIn,signOut} from './auth'

type Result={issue?:string,challenge?:string,expires?:number,reset?:number}
let controller:AbortController|undefined
export function cancelCheck(){controller?.abort();controller=undefined}
export async function scan(s:State,refresh:(focus?:string)=>void){
 if(s.reading)return
 const host=normalizeHost(s.host)
 const local=isLocal()
 const enabled=local||!!configuration.endpoint
 if(!host||enabled&&!s.authorized){
  s.issue=host?'permission':'blocked'
  refresh()
  document.getElementById(host?'consent':'domain-input')?.focus()
  return
 }
 s.host=host
 if(!enabled){
  s.issue='local';refresh('handoff')
  document.querySelector('#scan-result')?.scrollIntoView({block:'nearest'});return
 }
 const login=!local&&!signedIn(s)
 if(login&&s.session){signOut(s);s.issue='login';refresh('scan');return}
 s.issue='';s.reading=true;refresh()
 const abort=controller=new AbortController()
 const timer=setTimeout(()=>abort.abort(),login?180000:12500)
 try{
  if(login){await signIn(s,abort.signal);if(abort.signal.aborted)s.issue='login';return}
  const verify=!local&&s.challenge!==''
  const response=local?await fetch(base+'api/check',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',credentials:'omit',body:JSON.stringify({host,authorized:true}),signal:abort.signal}):
   await postOnline('/check',{host,authorized:true,action:verify?'verify':'challenge',token:s.challenge},s.session,abort.signal)
  const raw=await response.text()
  if(controller!==abort)return
  if(response.status===429&&!raw){s.issue='busy';return}
  if(!response.ok||!local&&!verify){
   const reply:Result=JSON.parse(raw)
   if(response.ok&&reply.challenge&&/^qready=[a-zA-Z0-9._-]{20,128}$/.test(reply.challenge)&&typeof reply.expires==='number'){
    s.challenge=reply.challenge;s.expires=reply.expires;return
   }
   s.issue=reply.issue&&['login','weekly','domain','dns','blocked','busy','limit','proof','expired','paused'].includes(reply.issue)?reply.issue:'failed'
   if(s.issue==='login')signOut(s)
   if(s.issue==='expired'||s.issue==='weekly')s.challenge=''
   if(s.issue==='weekly'){s.remaining=0;s.resetAt=reply.reset||0}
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
   refresh(s.report?'step':login?'scan':undefined)
   if(!s.report)document.querySelector('#scan-result')?.scrollIntoView({block:'nearest'})
  }
 }
}
