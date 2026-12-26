import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import crypto from 'node:crypto'

test('QR-39 viewer rejects unsigned checks and preflights without forwarding to Lambda',()=>{
 const source=readFileSync('aws/edge.js','utf8')
 const api={require:(s:string)=>{assert.equal(s,'crypto');return crypto},signKey:'',handler:(_event:unknown)=>({statusCode:0})}
 runInNewContext(source,api,{timeout:1000})
 const headers:Record<string,{value:string}>={origin:{value:'https://caripson.github.io'},'content-type':{value:'application/json'},'x-amz-content-sha256':{value:'a'.repeat(64)}}
 const request={uri:'/check',method:'POST',headers,querystring:{}}
 const handle=()=>api.handler({request})
 assert.equal(handle().statusCode,503)
 api.signKey=crypto.randomBytes(32).toString('hex')
 assert.equal(handle().statusCode,401)
 request.method='OPTIONS'
 assert.equal(handle().statusCode,204)
 request.method='POST'
 const sign=(exp:number)=>{
 const text='v1.'+'a'.repeat(43)+'.'+exp
 return text+'.'+crypto.createHmac('sha256',api.signKey).update('session\x00'+text).digest('base64url')
 }
 const now=Math.floor(Date.now()/1000)
 const valid=sign(now+100)
 for (const token of ['forged',sign(now-1),sign(now+3600),valid.replace('v1.a','v1.b')]){
  headers['x-qready-session']={value:token}
  assert.equal(handle().statusCode,401)
 }
 headers['x-qready-session']={value:valid}
 assert.equal(handle(),request)
 request.querystring={unexpected:'1'}
 assert.equal(handle().statusCode,403)
 request.querystring={}
 headers.origin.value='https://other.invalid'
 assert.equal(handle().statusCode,403)
})
