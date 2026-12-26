// The only script on the OAuth return page. Discard the URL immediately.
// PKCE verifier never leaves the originating tab before a successful handoff.
const params=new URLSearchParams(location.search)
history.replaceState(null,'',location.pathname)
const key=params.get('state')
if(key&&/^[A-Za-z0-9_-]{43}$/.test(key)){
 const channel=new BroadcastChannel('qready-'+key)
 channel.onmessage=event=>{if(event.data==='received'){channel.close();window.close()}}
 channel.postMessage({code:params.get('code'),state:key})
 setTimeout(()=>channel.close(),3000)
}
export {}
