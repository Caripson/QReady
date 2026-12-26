import {test,expect} from '@playwright/test'
for(const lang of ['sv','en']){
 test('QR-23 browser groups stay separate from the negotiated domain result '+lang,async({page})=>{
  const calls:string[]=[]
  await page.route('**/api/browser',async r=>{
   const d=r.request().postDataJSON()
   calls.push(d.start?'start':'observe')
   await r.fulfill({json:d.start?{key:'test',port:65533}:{available:true,tls13:true,groups:['X25519MLKEM768','X25519']}})
  })
  await page.route('https://127.0.0.1:65533/**',r=>r.abort())
  await page.route('**/api/check',r=>{calls.push('domain');return r.abort()})
  await page.goto(lang+'/')
  await page.locator('#browser [data-action=browser-view]').click()
  expect(calls).toEqual([])
  await page.locator('[data-action=browser-test]').click()
  await expect(page.locator('.offer-result')).toContainText('X25519MLKEM768')
  await page.locator('[data-lang]').first().click()
  await expect(page.locator('.offer-result')).toContainText('X25519MLKEM768')
  await page.locator('#browser [data-action=domain-view]').click()
  await expect(page.locator('.offer-result')).toHaveCount(0)
  expect(calls).toEqual(['start','observe'])
 })
}
test('QR-32 loads one responsive illustration per theme when using controls',async({page})=>{
 const images:string[]=[]
 page.on('request',req=>{if(/quantum-.*webp/.test(req.url()))images.push(req.url())})
 await page.setViewportSize({width:390,height:844})
 await page.emulateMedia({colorScheme:'light'})
 await page.goto('en/')
 await page.locator('[data-action=browser-view]').click()
 await page.locator('[data-action=domain-view]').click()
 await page.locator('picture.art img').evaluate(async img=>await (img as HTMLImageElement).decode())
 expect(images).toHaveLength(1)
 expect(images[0]).toMatch(/quantum-day-(448|640).webp/)
 await page.locator('[data-action=theme]').click()
 await expect.poll(()=>images.length).toBe(2)
 expect(images[1]).toMatch(/quantum-night-(448|640).webp/)
})
