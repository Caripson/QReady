import {base} from '../shared'
import {isLocal} from '../domain'
import type {State} from '../checks'
export type Offer={available:boolean;tls13:boolean;groups:string[]}
let active:AbortController|undefined
export function cancelBrowser(){active?.abort();active=undefined}
export async function inspectBrowser(state:State,refresh:(focus?:string)=>void){
 if(!isLocal()||state.reading||!state.browserView)return
 const abort=active=new AbortController()
 const time=setTimeout(()=>abort.abort(),8000)
 state.offer=undefined;state.reading=true;state.issue='';refresh()
 const options={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:abort.signal} as const
 const call=async(body:unknown)=>{
  const reply=await fetch(base+'api/browser',{...options,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!reply.ok)throw Error(reply.status===429?'busy':'browser')
  return reply.json()
 }
 try{
  const {port,key}=await call({start:true})
  if(!Number.isInteger(port)||port<1024||port>65535||typeof key!=='string')throw Error('browser')
  // The ephemeral loopback listener closes after ClientHello. It does not
  // issue a certificate, accept application data or contact an outside site.
  const connection=fetch('https://127.0.0.1:'+port+'/',{...options,mode:'cors',method:'HEAD'}).catch(()=>{})
  const data:Offer=await call({key})
  await connection
  if(!data.available||!Array.isArray(data.groups)||data.groups.some(x=>typeof x!=='string'))throw Error('browser')
  state.offer=data
 }catch(err){
  state.issue=err instanceof Error&&err.message==='busy'?'busy':'browser'
 }finally{
  clearTimeout(time)
  if(active===abort){active=undefined;state.reading=false;refresh('browser-test')}
 }
}
