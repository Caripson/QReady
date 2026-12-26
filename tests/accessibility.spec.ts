import {test,expect} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('QR-08 QR-32 keyboard, contrast and semantics',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Full Chromium accessibility tree')
 test.setTimeout(150000)
 const issues:string[]=[]
 const pages=['sv/','en/','en/q-day/','sv/rapport/','en/checks/quick-check/','sv/tester/leverantor/','en/checks/certificate/','sv/hjalp/','en/guides/map/','sv/verktyg/linux/','en/statistics/','sv/statistik/','en/checks/dkim/','sv/tester/dkim/','']
 for(const [i,path] of pages.entries()){
 await page.setViewportSize({width:i%2?390:1440,height:940})
 await page.emulateMedia({colorScheme:i%2?'dark':'light'})
 await page.goto(path)
 await page.evaluate(()=>document.fonts.ready)
 const res=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
 for(const v of res.violations)issues.push([path,v.id,v.nodes[0].target,v.nodes[0].failureSummary].join(' '))
 }
 expect(issues).toEqual([])
 await page.goto('sv/')
 await page.keyboard.press('Tab')
 await expect(page.locator('.skip')).toBeFocused()
 await page.keyboard.press('Enter')
 await expect(page.locator('main')).toBeFocused()
})
