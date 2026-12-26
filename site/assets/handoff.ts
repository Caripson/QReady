import {host as pagesOrigin,url,type Lang} from '../shared'
import {normalizeHost,isLocal} from '../domain'
import type {State} from '../checks'

const localOrigin='http://127.0.0.1:4173'
const ready='qready:ready:1'
let cleanup=()=>{}
export function cancelHandoff(){cleanup()}

// Only transfer the explicit, public DNS name. No permissions, answers, reports,
// query parameters or storage are used to carry data between the two pages.
export function handoff(lang:Lang,state:State,refresh:()=>void){
 cleanup()
 const host=normalizeHost(state.host)
 if(isLocal()||location.origin!==pagesOrigin||state.reading)return
 if(!host){state.issue='blocked';refresh();document.getElementById('domain-input')?.focus();return}
 state.issue='local'
 const client=window.open(localOrigin+url(lang,'home')+'?handoff=1','_blank')
 if(!client){state.issue='popup';refresh();return}
 const listener=(e:MessageEvent)=>{
  if(e.source!==client||e.origin!==localOrigin||e.data!==ready)return
  if(host===normalizeHost(state.host)){
   client.postMessage({type:'qready:host:1',host},localOrigin)
   state.issue='sent'
   refresh()
  }
  cleanup()
 }
 const timer=setTimeout(()=>{
   cleanup()
   if(state.issue==='local'){state.issue='offline';refresh()}
 },8000)
 window.addEventListener('message',listener)
 cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',listener);cleanup=()=>{}}
}

export function receiveHost(lang:Lang,state:State,refresh:()=>void){
 if(location.origin!==localOrigin||location.search!=='?handoff=1'||!window.opener)return
 history.replaceState(null,'',url(lang,'home'))
 const sender=window.opener
 // A host from another page is a draft only. Local, explicit consent is required.
 const listener=(e:MessageEvent)=>{
  if(e.source!==sender||e.origin!==pagesOrigin||e.data?.type!=='qready:host:1'||typeof e.data.host!=='string')return
  const domain=normalizeHost(e.data.host)
  cleanup()
  if(!domain||state.host||state.reading||state.report)return
  state.host=domain
  state.authorized=false
  refresh()
  document.getElementById('consent')?.focus()
 }
 const timer=setTimeout(()=>cleanup(),8000)
 cleanup=()=>{
   window.removeEventListener('message',listener);clearTimeout(timer)
   window.opener=null
   cleanup=()=>{}
 }
 window.addEventListener('message',listener)
 sender.postMessage(ready,pagesOrigin)
}
