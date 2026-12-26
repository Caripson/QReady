// CloudFront Functions runtime 2.0, viewer request. Render signKey only in
// a private deployment context. The checked-in function always fails closed.
var crypto = require('crypto')
var signKey = ''
var pages = 'https://caripson.github.io'

function stop(status){
 return {statusCode:status,headers:{
  'access-control-allow-origin':{value:pages},
  'access-control-allow-methods':{value:'POST'},
  'access-control-allow-headers':{value:'content-type,x-amz-content-sha256,x-qready-session'},
  'access-control-max-age':{value:'600'},
  'cache-control':{value:'no-store'},
  'referrer-policy':{value:'no-referrer'}
 }}
}
function same(x,y){
 if(x.length!==y.length)return false
 var diff=0
 for(var i=0;i<x.length;i++)diff|=x.charCodeAt(i)^y.charCodeAt(i)
 return diff===0
}
function session(token,now){
 var parts=token.split('.')
 if(!/^v1\.[a-zA-Z0-9_-]{43}\.[0-9]{10}\.[a-zA-Z0-9_-]{43}$/.test(token))return false
 var expires=Number(parts[2])
 if(expires<=now||expires>now+1200)return false
 var body=parts.slice(0,3).join('.')
 var signed=crypto.createHmac('sha256',signKey).update('session\x00'+body).digest('base64url')
 return same(signed,parts[3])
}

function handler(event){
 var r=event.request
 function header(key){var h=r.headers[key];return h&&!h.multiValue?h.value:''}
 if(signKey.length<32)return stop(503)
 if(header('origin')!==pages||Object.keys(r.querystring).length||(r.uri!=='/check'&&r.uri!=='/session'))return stop(403)
 if(r.method==='OPTIONS')return stop(204)
 if(r.method!=='POST'||header('content-type')!=='application/json'||!/^[a-f0-9]{64}$/.test(header('x-amz-content-sha256')))return stop(403)
 // The OAuth exchange is a distinct, rate-limited path and requires PKCE
 // verification at GitHub. All measurement requests must already be signed.
 if(r.uri==='/check'&&!session(header('x-qready-session'),Math.floor(Date.now()/1000)))return stop(401)
 return r
}
