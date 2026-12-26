import {test,expect} from '@playwright/test'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'

test('QR-37 QR-38 only an explicit OAuth return can contact a hosted service',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium','isolated two-origin pilot harness')
 const pages='https://caripson.github.io'
 const endpoint='https://isolated.cloudfront.net'
 const dist=resolve('dist','QReady')
 const compile=async(file:string)=>(await build({
  entryPoints:[file],write:false,bundle:true,format:'iife',target:'es2022',
  plugins:[{name:'fixture',setup(b){
    b.onLoad({filter:/service[.]json$/},()=>({contents:JSON.stringify({endpoint,clientId:'example-client',region:'us-east-1'}),loader:'json'}))
  }}]
 })).outputFiles[0].text
 const script=await compile('site/assets/main.ts')
 const callback=await compile('site/assets/callback.ts')
 const calls:string[]=[]
 const domain='permitted.example.com'
 const code='temporary-code'
 let challenge=''
 const requests:string[]=[]
 const token='v1.'+'a'.repeat(43)+'.'+(Math.floor(Date.now()/1000)+1200)+'.'+'b'.repeat(43)
 await context.route('**/*',async route=>{
  const req=route.request()
  const u=new URL(req.url())
  requests.push(u.href)
  if(u.origin===pages){
   if(u.pathname==='/QReady/auth/'){
    await route.fulfill({contentType:'text/html',body:'<script src="/QReady/assets/callback.js"></script>'})
   }else if(u.pathname.endsWith('assets/callback.js')){
    await route.fulfill({contentType:'application/javascript',body:callback})
   }else if(u.pathname.endsWith('assets/main.js')){
    await route.fulfill({contentType:'application/javascript',body:script})
   }else if(u.pathname.endsWith('sv/')){
    const html=readFileSync(resolve(dist,'sv/index.html'),'utf8').replace("connect-src 'self' ","connect-src 'self' "+endpoint)
    await route.fulfill({contentType:'text/html',body:html})
   }else{
    await route.fulfill({path:resolve(dist,u.pathname.slice(8))})
   }
  }else if(u.origin==='https://github.com'){
   expect(u.pathname).toBe('/login/oauth/authorize')
   expect(u.searchParams.get('scope')).toBe('')
   expect(u.searchParams.get('code_challenge_method')).toBe('S256')
   challenge=u.searchParams.get('code_challenge')!
   const target=new URL(u.searchParams.get('redirect_uri')!)
   target.searchParams.set('state',u.searchParams.get('state')!)
   target.searchParams.set('code',code)
   await route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(target.href)+')</script>'})
  }else if(u.origin===endpoint){
    const headers={'Access-Control-Allow-Origin':pages,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'x-amz-content-sha256,content-type,x-qready-session'}
    calls.push(req.method()+' '+u.pathname)
    if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
    const data=req.postDataJSON()
    expect(req.headers()['x-amz-content-sha256']).toBe(createHash('sha256').update(req.postData()!).digest('hex'))
    expect(req.headers()['referer']).toBeUndefined()
    if(u.pathname==='/session'){
     expect(data.code).toBe(code)
     expect(createHash('sha256').update(data.verifier).digest('base64url')).toBe(challenge)
     expect(Object.keys(data).sort()).toEqual(['code','verifier'])
     await route.fulfill({headers,json:{session:token,remaining:5,expires:Math.floor(Date.now()/1000)+1200}})
    }else if(u.pathname==='/check'){
     expect(req.headers()['x-qready-session']).toBe(token)
     expect(data.host).toEqual(domain)
     expect(data.authorized).toBe(true)
     await route.fulfill({headers,status:429,json:{issue:'weekly',reset:Math.floor(Date.now()/1000)+86400}})
    }else await route.abort()
  }else await route.abort()
 })
 await page.goto(pages+'/QReady/sv/')
 const launch=page.locator('[data-action=scan]')
 await expect(launch).toHaveText('Logga in med GitHub')
 await launch.click()
 await page.locator('#domain-input').fill('bad@host')
 await launch.click()
 await page.locator('#domain-input').fill(domain)
 await launch.click()
 await expect(page.getByRole('alert')).toContainText('tillstånd')
 await page.locator('#consent').check()
 expect(calls).toEqual([])
 expect(requests.every(x=>x.startsWith(pages))).toBe(true)
 await launch.click()
 await expect(page.locator('#scan-notice')).toContainText('5 av 5')
 expect(calls.filter(x=>x.startsWith('POST'))).toEqual(['POST /session'])
 expect(requests.every(x=>!x.includes(domain))).toBe(true)
 await launch.click()
 await expect(page.getByRole('alert')).toContainText('fem försök')
 expect(calls.filter(x=>x.startsWith('POST'))).toEqual(['POST /session','POST /check'])
 await page.locator('[data-action=logout]').click()
 await expect(launch).toHaveText('Logga in med GitHub')
 expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length,location.search,document.cookie])).toEqual([0,0,'',''])
 expect(await page.content()).not.toContain(token)
})
