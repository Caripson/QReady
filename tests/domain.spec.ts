import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'

const domain='permitted.example.com'
const dist=resolve('dist','QReady')
const data=()=>JSON.parse(readFileSync(resolve(dist,'examples/service-a.json'),'utf8'))
function session(){
 const r=data()
 r.scope='tls'
 const keep=(x:{control:string})=>x.control.startsWith('tls-')
 r.observations=r.observations.filter(keep)
 r.assessments=r.assessments.filter(keep)
 return r
}

test('QR-23 QR-31 one permitted local check, anonymous report and clear',async({page,baseURL})=>{
 const requests:string[]=[]
 const errors:string[]=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('request',req=>{
  if(req.method()!=='GET'||req.url().includes(domain))requests.push(req.url())
 })
 await page.route('**/QReady/api/check',async route=>{
  expect(route.request().postDataJSON()).toEqual({host:domain,authorized:true})
  await route.fulfill({json:session()})
 })
 await page.goto('sv/')
 const input=page.locator('#domain-input')
 await input.fill('http://127.0.0.1:8000')
 await input.press('Enter')
 await expect(page.getByRole('alert')).toContainText('publikt')
 await input.fill(domain.toUpperCase())
 await input.press('Enter')
 await expect(page.getByRole('alert')).toContainText('tillstånd')
 await page.locator('#consent').check()
 expect(requests).toEqual([])
 await page.locator('[data-action=scan]').click()
 await expect(page.locator('.diagnostics')).toContainText('TLS_AES_256_GCM_SHA384')
 await expect(page.locator('.diagnostics')).toContainText('X25519MLKEM768')
 await expect(page.locator('main h1')).toContainText(domain)
 await page.locator('[data-action=export]').first().click()
 for (const format of ['HTML','CSV','JSON']){
  await page.locator('[data-action=format-'+format+']').click()
  await expect(page.locator('dialog pre')).not.toContainText(domain)
 }
 await page.locator('dialog [data-action=close]').first().click()
 expect(requests).toEqual([baseURL+'api/check'])
 await page.getByRole('link',{name:'English',exact:true}).first().click()
 await expect(page.locator('.diagnostics')).toContainText('Technical TLS report')
 await expect(page.locator('#plan')).toBeVisible()
 await page.locator('[data-action=reset]').first().click()
 await page.locator('[data-action=discard]').click()
 await expect(input).toHaveValue('')
 await expect(page.locator('#consent')).not.toBeChecked()
 expect(errors).toEqual([])
})

test('QR-23 QR-31 no probe on visit, rate limits and rejected measurements',async({page})=>{
 let n=0
 await page.route('**/QReady/api/check',async route=>{
 n++
 if(n===1)await route.fulfill({status:429})
 else if(n===2)await route.fulfill({status:422,json:{issue:'dns'}})
 else await route.fulfill({json:data()})
 })
 await page.goto('en/')
 await page.locator('#domain-input').fill(domain)
 await page.locator('#consent').check()
 expect(n).toBe(0)
 for(const text of ['ten seconds','DNS','No measurement']){
 await page.locator('[data-action=scan]').click()
 await expect(page.getByRole('alert')).toContainText(text)
 await expect(page.locator('.diagnostics')).toHaveCount(0)
 }
 expect(n).toEqual(3)
})

test('QR-38 local handoff confirms on the trusted page, without DNS names in requests',async({page,context})=>{
 const seen:string[]=[]
 // Serve both origins from built files. No live GitHub, client or DNS needed.
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url())
  if(req.method()!=='GET'||u.href.includes(domain))seen.push(u.href)
  if(!['https://caripson.github.io','http://127.0.0.1:4173'].includes(u.origin)||!u.pathname.startsWith('/QReady/')){
    await route.abort()
    return
  }
  const rel=u.pathname.slice(8)+(u.pathname.endsWith('/')?'index.html':'')
  await route.fulfill({path:resolve(dist,rel)})
 })
 await page.goto('https://caripson.github.io/QReady/sv/')
 await page.locator('#domain-input').fill(domain)
 if(!await page.locator('[data-action=handoff]').count())await page.locator('[data-action=scan]').click()
 const pending=context.waitForEvent('page')
 await page.getByRole('button',{name:'Öppna lokal klient'}).click()
 const local=await pending
 await expect(local.locator('#domain-input')).toHaveValue(domain)
 await expect(local.locator('#consent')).not.toBeChecked()
 expect(local.url()).toEqual('http://127.0.0.1:4173/QReady/sv/')
 expect(await local.evaluate(()=>window.opener===null)).toBe(true)
 await expect(page.locator('#scan-result')).toContainText('fyllts i')
 expect(seen).toEqual([])
})
