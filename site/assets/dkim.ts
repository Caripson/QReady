import type {DkimProblem,DkimOutcome} from '../../core/dkim'
import type {State} from '../checks'
import {isLocal,normalizeHost} from '../domain'
import {base} from '../shared'
import sample from '../../fixtures/dkim.json'

export type DkimRow={selector:string;at:string} & (DkimOutcome|{issue:'dns'})
type Issue=DkimProblem|'dns'|'name'|'permission'|'busy'|'unavailable'|''
export type DkimState={
 mode?:'dns'|'txt';host:string;selector:string;txt:string;authorized:boolean;example:boolean
 rows:DkimRow[];issue:Issue
}
export const emptyDkim=():DkimState=>({host:'',selector:'',txt:'',authorized:false,example:false,rows:[],issue:''})
export const isLookup=(d:DkimState)=>d.mode?d.mode==='dns':isLocal()
export function dkimFields(host:string,selector:string){
 let h=host.trim().toLowerCase().replace(/^d\s*=\s*/,'').replace(/\.?;?$/,'')
 const raw=selector.trim().toLowerCase().replace(/^s\s*=\s*/,'').replace(/;$/,'')
 const terms=raw.split(/[\s,]+/).filter(Boolean)
 if(h.includes('._domainkey.')){terms.unshift(h);h=''}
 if(terms.length<1||terms.length>3)return
 const selectors:string[]=[]
 for(const term of terms){
  const pair=term.replace(/\.$/,'').split('._domainkey.')
  if(pair.length>2||pair.length===2&&(!pair[1]||h&&h!==pair[1]))return
  if(pair.length===2)h=pair[1]
  const s=pair[0]
  if(selectors.includes(s)||!s.split('.').every(v=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(v)))return
  selectors.push(s)
 }
 if(!normalizeHost(h))return
 const names=selectors.map(s=>s+'._domainkey.'+h)
 if(names.some(v=>v.length>253))return
 return {host:h,selectors,names}
}
let active:AbortController|undefined
export function cancelDkim(){active?.abort();active=undefined}
function parse(records:string[][],pasted:boolean,signal:AbortSignal){
 return new Promise<DkimOutcome[]>((resolve,reject)=>{
  const reader=new Worker(base+'assets/worker.js')
  const stop=()=>{reader.terminate();signal.removeEventListener('abort',cancel)}
  const cancel=()=>{stop();reject(Error('unavailable'))}
  reader.onmessage=e=>{stop();resolve(e.data)}
  reader.onerror=cancel
  signal.addEventListener('abort',cancel,{once:true})
  reader.postMessage({id:'dkim',records,pasted})
 })
}
export async function inspectMail(state:State,refresh:(focus?:string)=>void){
 if(state.reading)return
 const d=state.dkim
 d.rows=[];d.issue=''
 const live=isLookup(d)
 if(live){
  if(!isLocal())return
  const parsed=dkimFields(d.host,d.selector)
  if(!parsed||!d.authorized){
   d.issue=parsed?'permission':'name';refresh()
   document.getElementById(parsed?'dkim-permission':!normalizeHost(d.host)?'dkim-host':'dkim-selector')?.focus()
   return
  }
  d.host=parsed.host;d.selector=parsed.selectors.join('\n')
 }else if(!d.txt.trim()){
  d.issue='invalid';refresh()
  document.getElementById('dkim-txt')?.focus()
  return
 }
 const abort=active=new AbortController()
 const time=setTimeout(()=>abort.abort(),9000)
 state.reading=true;refresh()
 try{
  const selectors=live?d.selector.split('\n'):['']
  type Reply={records?:string[],observedAt:string,issue?:'dns'|'ambiguous'|'size'|'missing'}
  let data:Reply[]=[{records:[d.txt],observedAt:new Date().toISOString()}]
  if(live){
   const response=await fetch(base+'api/dkim',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:abort.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({host:d.host,selectors,authorized:true})})
   if(!response.ok){d.issue=response.status===429?'busy':response.status===400?'name':'unavailable';return}
   data=await response.json()
   if(!Array.isArray(data)||data.length!==selectors.length)throw Error('response')
   for(const reply of data){
    if(typeof reply.observedAt!=='string'||!Number.isFinite(Date.parse(reply.observedAt)))throw Error('time')
    if(reply.issue&&['ambiguous','size','missing','dns'].includes(reply.issue))continue
    if(reply.issue||!Array.isArray(reply.records)||reply.records.length>8||!reply.records.every(v=>typeof v==='string'&&v.length<=8192))throw Error('records')
   }
  }
  if(abort.signal.aborted)throw Error('aborted')
  const results=await parse(data.map(row=>row.records??[]),!live,abort.signal)
  if(active!==abort)return
  d.rows=data.map(({observedAt,issue},i)=>({
   selector:selectors[i],at:new Date(observedAt).toISOString(),
   ...(issue?{issue}:results[i])
  }))
 }catch{d.issue='unavailable'}
 finally{
  clearTimeout(time)
  if(active===abort){
   active=undefined;state.reading=false
   refresh()
   const result=document.getElementById('dkim-result')
   result?.focus({preventScroll:true})
   result?.scrollIntoView({block:'nearest'})
  }
 }
}
export function dkimAction(act:string,state:State,refresh:(focus?:string)=>void){
 if(act==='dkim-check'){void inspectMail(state,refresh);return}
 cancelDkim();state.reading=false
 const d=state.dkim
 d.issue='';d.rows=[]
 if(act==='dkim-example'){
  d.txt=sample.txt;d.example=true;d.mode='txt'
  void inspectMail(state,refresh)
  return
 }
 if(act==='dkim-clear'){state.dkim=emptyDkim();state.dkim.mode=d.mode}
 if(act==='dkim-dns'||act==='dkim-txt-mode'){
  d.authorized=false
  d.mode=act==='dkim-dns'?'dns':'txt'
 }
 refresh(act==='dkim-stop'?'dkim-check':act)
}
export function updateDkim(el:HTMLInputElement,d:DkimState){
 if(el.id==='dkim-permission'){
  d.authorized=el.checked
  if(d.issue==='permission'){d.issue='';document.getElementById('dkim-result')?.replaceChildren()}
  return
 }
 if(el.id==='dkim-host'||el.id==='dkim-selector'){
  if(el.id==='dkim-host')d.host=el.value
  else d.selector=el.value
  d.authorized=false
  const confirm=document.querySelector<HTMLInputElement>('#dkim-permission')
  if(confirm)confirm.checked=false
  const query=document.querySelector('#dkim-query')
  if(query)query.textContent=dkimFields(d.host,d.selector)?.names.join('\n')||'s._domainkey.d'
 }else if(el.id==='dkim-txt'){
  d.txt=el.value;d.example=d.txt.trim()===sample.txt
  const demo=document.querySelector<HTMLButtonElement>('[data-action=dkim-example]')
  if(demo)demo.hidden=!!d.txt&&!d.example
 }
 else return
 d.issue='';d.rows=[]
 document.getElementById('dkim-result')?.replaceChildren()
}
