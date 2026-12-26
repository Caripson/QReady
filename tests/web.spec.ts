import {test,expect,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'
const example=(name:string)=>readFileSync('dist/QReady/examples/'+name)
const file=(name:string)=>({name,mimeType:'application/octet-stream',buffer:example(name)})
const act=(page:Page,id:string)=>page.locator('[data-action="'+id+'"]').first()
const marker='PRIVATE-MARKER-8427'
for(const lang of ['sv','en']){
 const checks=lang==='sv'?'sv/tester/':'en/checks/'
 const sv=lang==='sv'
 test('QR-13, QR-14 all unknown, edited answer, skip and reset '+lang,async({page})=>{
  await page.goto(checks+(sv?'snabbtest/':'quick-check/'))
  await act(page,'answer-unknown').click()
  await act(page,'next').click()
  await act(page,'answer-yes').click()
  await act(page,'period-long').click()
  await act(page,'answer-unknown').click()
  await expect(act(page,'period-long')).toHaveCount(0)
  await act(page,'next').click()
  await act(page,'skip').click()
  for(let i=3;i<6;i++){await act(page,'answer-unknown').click();await act(page,'next').click()}
  await expect(page.locator('.result h2')).toContainText(sv?'Utse en ansvarig':'Assign an owner')
  await expect(page.locator('#plan details')).toHaveCount(3)
  await page.locator('.answer').first().locator('..').locator('..').locator('summary').first().click()
  await expect(page.locator('.answer').nth(2)).toContainText(sv?'Obesvarad':'Unanswered')
  await act(page,'reset').click();await act(page,'stay').click()
  await expect(page.locator('#plan')).toBeVisible()
  await act(page,'reset').click();await act(page,'discard').click()
  await expect(page.locator('button[aria-pressed=true]')).toHaveCount(0)
 })
 test('QR-15, QR-16 follow P2, P3 and P4 '+lang,async({page})=>{
  await page.goto(checks+(sv?'skyddstid/':'protection/'))
  for (const i of [2,0,2,1]){
   await act(page,'pick-'+i).press('Enter')
   await expect(page.locator('.feedback')).toContainText(sv?'Bra val':'Good choice')
   await act(page,'next').click()
  }
  await expect(page.locator('.question')).toHaveCount(0)
  await act(page,'reset').click();await act(page,'discard').click()
  await page.goto(checks+(sv?'leverantor/':'supplier/'))
  for (const i of [0,1,2]){await act(page,'pick-'+i).click();await expect(page.locator('.feedback').first()).toBeVisible()}
  await act(page,'flag-0').click();await act(page,'flag-1').click()
  await expect(page.locator('.feedback').last()).toContainText(sv?'Precis':'Correct')
  await page.locator('textarea').fill(marker)
  await page.locator('[data-lang]').click()
  await expect(page.locator('textarea')).toHaveValue(marker)
  await act(page,'txt').click();await expect(page.locator('.preview')).toContainText(marker)
  await act(page,'close').click()
  await act(page,'reset').click();await act(page,'discard').click()
  await page.goto(checks+(sv?'overgang/':'migration/'))
  for (const i of [0,1,2])await act(page,'pick-'+i).click()
  await expect(page.locator('.field')).toHaveCount(7)
  await act(page,'sheet').click();await expect(page.locator('.preview')).toContainText(sv?'Pilotgrupp':'Pilot group')
 })
 test('QR-17, QR-18, QR-19 real local file paths '+lang,async({page})=>{
  const paths=sv?['certifikat','inventering','anslutning','jamfor']:['certificate','inventory','connection','compare']
  const requests:string[]=[]
  page.on('request',req=>{if(req.method()!=='GET'||req.url().includes(marker))requests.push(req.url())})
  for(const [i,p] of paths.entries()){
   await page.goto(checks+p+'/')
   await act(page,'demo').click()
   await expect(page.locator('#plan')).toBeVisible({timeout:11000})
   const input=page.locator('input[type=file]').first()
   await input.setInputFiles({name:marker+'.key',mimeType:'application/octet-stream',buffer:Buffer.from('-----BEGIN PRIVATE KEY-----'+marker)})
   await expect(page.getByRole('alert')).toBeVisible()
   await expect(page.locator('body')).not.toContainText(marker)
   await expect(page.locator('#plan')).toHaveCount(0)
   if(i===1){
    await input.setInputFiles(file('example.cbom.json'))
    await expect(page.locator('.coverage strong')).toContainText(sv?'0 av 2':'0 of 2')
   }
   await input.setInputFiles(file(!i?'example.pem':'service-a.json'))
   if(i===3){
    await page.locator('input[type=file]').last().setInputFiles(file('follow-up.json'))
    await expect(page.locator('.compare').first()).toBeVisible()
    await expect(page.locator('main')).toContainText(sv?'Ej omtestat':'Not retested')
   }else{
    await expect(page.locator('.coverage strong')).toContainText(i?(sv?'2 av 4':'2 of 4'):(sv?'1 av 2':'1 of 2'))
   }
   await act(page,'reset').click();await act(page,'discard').click()
  }
  expect(requests).toEqual([])
 })
 test('QR-20, QR-21, QR-31 local edits, redaction, offline download '+lang,async({page})=>{
  const errors:string[]=[],bad:string[]=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('request',req=>{if(req.method()!=='GET'||req.url().includes(marker)||req.resourceType()==='fetch')bad.push(req.url())})
  await page.goto(sv?'sv/rapport/':'en/report/')
  const edit=page.locator('[data-edit="archive-1"]')
  await edit.fill('='+marker+'<b>html</b>')
  await act(page,'export').click()
  await expect(page.locator('pre')).not.toContainText(marker)
  await act(page,'format-JSON').click()
  expect(JSON.parse((await page.locator('pre').textContent())!).assessments.length).toBe(4)
  await act(page,'format-CBOM').click()
  await expect(page.locator('pre')).toContainText('CycloneDX')
  await page.locator('dialog input').uncheck()
  await act(page,'format-CSV').click()
  await expect(page.locator('pre')).toContainText("'="+marker)
  await act(page,'format-HTML').click()
  const pending=page.waitForEvent('download')
  await act(page,'save').click()
  const result=await pending
  const html=readFileSync(await result.path(),'utf8')
  expect(html).toContain(marker+'&lt;b&gt;')
  expect(html).not.toContain('<script')
  expect(html).toContain("default-src 'none'")
  expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length,location.search,document.cookie])).toEqual([0,0,'',''])
  await act(page,'reset').click();await act(page,'discard').click()
  await expect(edit).not.toHaveValue(new RegExp(marker))
  expect(errors).toEqual([]);expect(bad).toEqual([])
 })
}
test('QR-07, QR-08 responsive page pairs and dark mode',async({page})=>{
 for(const width of [320,390,768,1440]){
 await page.setViewportSize({width,height:900})
 for (const path of ['sv/','en/','sv/rapport/','en/checks/quick-check/','sv/verktyg/windows/']){
 await page.goto(path)
 await page.evaluate(()=>document.fonts.ready)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
 await act(page,'theme').click()
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
 }
 }
})
test('QR-09, QR-12 static reading path without scripts and custom 404',async({browser,baseURL})=>{
 const page=await browser.newPage({javaScriptEnabled:false,baseURL})
 await page.goto('sv/q-day/')
 await expect(page.getByRole('heading',{level:1})).toContainText('Q-day')
 await page.getByRole('link',{name:'English',exact:true}).click()
 await expect(page.locator('main')).toContainText('Nobody knows')
 await page.goto('en/checks/quick-check/')
 await expect(page.locator('.no-script')).toBeVisible()
 const res=await page.goto('no-such-page/')
 expect(res?.status()).toBe(404)
 await page.close()
})
