import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
const example=JSON.parse(readFileSync('fixtures/dkim.json','utf8')).txt
const act=(id:string)=>'[data-action="'+id+'"]'
for(const lang of ['sv','en']){
 const sv=lang==='sv'
 const stats=sv?'sv/statistik/':'en/statistics/'
 const dkim=sv?'sv/tester/dkim/':'en/checks/dkim/'
 test('QR-10 dated statistics and responsive comparisons '+lang,async({page})=>{
  await page.goto(stats)
  await expect(page.locator('.study-hero time').first()).toHaveAttribute('datetime','2026-12-09')
  for(const width of [320,390,740,1024,1440]){
   await page.setViewportSize({width,height:820})
   await page.evaluate(()=>document.fonts.ready)
   expect(await page.evaluate(()=>document.body.scrollWidth)).toBe(width)
   const gap=await page.evaluate(()=>document.querySelector('.study-aside')!.getBoundingClientRect().top-document.querySelector('.study-hero')!.getBoundingClientRect().bottom)
   expect(gap).toBeGreaterThanOrEqual(20)
   expect(await page.locator('.stat-line strong').nth(1).evaluate(node=>node.clientHeight/parseFloat(getComputedStyle(node).lineHeight))).toBeLessThan(1.2)
  }
  await expect(page.locator('.stat-series:visible b')).toHaveCount(6)
  await page.locator(act('show-other')).click()
  await expect(page.locator('.stat-series:visible b').first()).toHaveText(sv?'24,7 %':'24.7%')
  await expect(page.locator('.stat-series:visible b').last()).toHaveText(sv?'48,7 %':'48.7%')
  await page.locator(act('show-pq')).click()
  await expect(page.locator('.stat-series:visible b').first()).toHaveText(sv?'75,3 %':'75.3%')
  await page.locator('.number-panel a').click()
  await expect(page).toHaveURL(new RegExp(dkim+'$'))
 })
 test('DKIM uses only selected records after consent, clears stale evidence and preserves language '+lang,async({page})=>{
  const calls:string[]=[]
  await page.route('**/api/dkim',async route=>{
   calls.push(route.request().postData()??'')
   await route.fulfill({json:[{records:[example]},{records:['']},{records:['p=']}].map(x=>({...x,observedAt:'2026-12-09T14:35:26Z'}))})
  })
  await page.goto(dkim)
  await page.locator('#dkim-selector').fill(['one','two','three'].map(k=>k+'._domainkey.example.org').join('\n'))
  await page.locator(act('dkim-check')).click()
  await expect(page.locator('[role="alert"]')).toBeVisible()
  expect(calls).toEqual([])
  await page.locator('#dkim-permission').check()
  await page.locator(act('dkim-check')).click()
  const answers=page.locator('.dkim-results dd strong')
  await expect(answers.first()).toContainText('2048')
  await expect(answers.nth(1)).toContainText(sv?'Tom TXT-post':'Empty TXT record')
  await expect(answers.last()).toContainText(sv?'Återkallad':'Revoked')
  expect(calls.map(s=>JSON.parse(s))).toEqual([{host:'example.org',selectors:['one','two','three'],authorized:true}])
  await page.locator('a[data-lang]').first().click()
  await expect(answers.first()).toContainText(sv?'2048 bits':'2048 bitar')
  await expect(page.locator('#dkim-host')).toHaveValue('example.org')
  await expect(page).not.toHaveURL(/example\.org/)
  await page.locator('#dkim-selector').fill('other')
  await expect(answers).toHaveCount(0)
  await expect(page.locator('#dkim-permission')).not.toBeChecked()
  await page.locator(act('dkim-clear')).click()
  await expect(page.locator('#dkim-host')).toHaveValue('')
  expect(calls).toHaveLength(1)
 })
 test('DKIM pasted TXT stays local, has its own PDF and no publication claim '+lang,async({page,browserName})=>{
  const calls:string[]=[]
  page.on('request',req=>{if(req.method()!=='GET'||req.url().includes('/api/'))calls.push(req.url())})
  await page.goto(dkim)
  await page.locator(act('dkim-txt-mode')).click()
  await page.locator('#dkim-txt').fill(example)
  await page.locator(act('dkim-check')).click()
  await expect(page.locator('.dkim-results h2')).toHaveText(sv?'RSA-nyckel i TXT-posten':'RSA key in the TXT record')
  if(browserName==='chromium'){
   await page.locator(act('print')).click()
   await expect(page.locator('dialog '+act('paper'))).toBeEnabled({timeout:15000})
   await expect(page.locator('.paper-stack canvas')).toHaveCount(1)
   await page.locator('dialog '+act('close')).first().click()
  }
  await page.locator('#dkim-txt').fill('p=')
  await page.locator(act('dkim-check')).click()
  await expect(page.locator('.dkim-results dd')).toContainText(sv?'Återkallad':'Revoked')
  expect(calls).toEqual([])
 })
}
