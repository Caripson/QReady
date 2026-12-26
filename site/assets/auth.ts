import config from '../service.json'
import {base,host} from '../shared'
import type {State} from '../checks'

const bytes=(text:string)=>new TextEncoder().encode(text)
const encode=(buf:Uint8Array)=>btoa(String.fromCharCode(...buf)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const random=()=>encode(crypto.getRandomValues(new Uint8Array(32)))
const digest=async(text:string)=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(text)))
const clock=()=>Math.floor(Date.now()/1000)

export function signedIn(s:State){return !!s.session&&s.sessionUntil>clock()}
export function signOut(s:State){
 s.session='';s.sessionUntil=0;s.challenge='';s.remaining=0;s.resetAt=0
}
export async function postOnline(path:'/session'|'/check',body:unknown,token:string,signal:AbortSignal){
 if(!config.endpoint||location.origin!==host||path==='/check'&&!token)throw Error('login')
 const data=JSON.stringify(body)
 const headers:Record<string,string>={'Content-Type':'application/json','x-amz-content-sha256':Array.from(await digest(data),x=>x.toString(16).padStart(2,'0')).join('')}
 if(token)headers['X-QReady-Session']=token
 return fetch(config.endpoint+path,{method:'POST',headers,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal,body:data})
}

// Invoked only by an explicit sign-in click. No session checks on page load.
// Browser state, verifier, code and session stay in memory, separately per tab.
export async function signIn(s:State,signal:AbortSignal){
 if(!config.clientId||!config.endpoint||location.origin!==host||!globalThis.BroadcastChannel){s.issue='login';return}
 signOut(s)
 const state=random(),verifier=random()
 const channel=new BroadcastChannel('qready-'+state)
 const popup=window.open('about:blank','_blank')
 if(!popup){channel.close();s.issue='popup';return}
 popup.opener=null
 let timer:number|undefined
 try{
  const args=new URLSearchParams({client_id:config.clientId,redirect_uri:host+base+'auth/',state,code_challenge:encode(await digest(verifier)),code_challenge_method:'S256',scope:'',allow_signup:'false'})
  if(signal.aborted)return
  const code=await new Promise<string>(resolve=>{
   channel.onmessage=({data})=>{
    if(data?.state!==state)return
    channel.postMessage('received')
    resolve(typeof data.code==='string'?data.code:'')
   }
   timer=window.setInterval(()=>{if(popup.closed)resolve('')},750)
   signal.addEventListener('abort',()=>resolve(''),{once:true})
   popup.location.replace('https://github.com/login/oauth/authorize?'+args)
  })
  if(signal.aborted)return
  if(!/^[a-zA-Z0-9_-]{10,128}$/.test(code)){s.issue='login';return}
  const response=await postOnline('/session',{code,verifier},'',signal)
  const reply=await response.json()
  if(signal.aborted)return
  if(response.ok&&typeof reply.session==='string'&&/^v1\.[a-zA-Z0-9_-]{43}\.\d{10}\.[a-zA-Z0-9_-]{43}$/.test(reply.session)&&Number.isSafeInteger(reply.expires)&&reply.expires>clock()&&Number.isInteger(reply.remaining)&&reply.remaining>0&&reply.remaining<=5){
   s.session=reply.session;s.sessionUntil=reply.expires;s.remaining=reply.remaining
  }else{
   if(Number.isSafeInteger(reply.reset))s.resetAt=reply.reset
   s.issue=['weekly','paused'].includes(reply.issue)?reply.issue:'login'
  }
 }finally{
  clearInterval(timer);channel.close()
  if(!popup.closed)popup.close()
 }
}
