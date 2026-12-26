import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const {PDFDocument}=createRequire(import.meta.url)('pdf-lib/dist/pdf-lib.min.js') as typeof import('pdf-lib')

for(const locale of ['sv','en']){
 test('QR-21 styled PDF with no storage or external requests '+locale,async({page,context,baseURL})=>{
 const requests:string[]=[]
 const failures:string[]=[]
 page.on('pageerror',err=>failures.push(err.message))
 page.on('request',req=>{
  if(req.method()!=='GET'||(!req.url().startsWith(baseURL!)&&!req.url().startsWith('blob:')))requests.push(req.url())
 })
 await page.goto(locale==='sv'?'sv/rapport/':'en/report/')
 await page.locator('[data-action=pdf]').first().click()
 const save=page.locator('dialog [data-action=save]')
 await expect(save).toBeEnabled({timeout:15000})
 await expect(page.locator('#format-help')).toContainText('PDF · A4')
 const download=page.waitForEvent('download')
 await save.click()
 const file=await download
 expect(file.suggestedFilename()).toBe('QReady-report.pdf')
 const pdf=await PDFDocument.load(readFileSync(await file.path()))
 expect(pdf.getTitle()).toContain(locale==='sv'?'Tjänst A':'Service A')
 expect(pdf.getPageCount()).toBe(4)
 expect(pdf.getPage(0).getSize()).toEqual({width:595,height:842})
 expect(requests).toEqual([])
 expect(failures).toEqual([])
 expect(await context.cookies()).toEqual([])
 expect(await page.evaluate(()=>[localStorage.length,sessionStorage.length])).toEqual([0,0])
 })
}
test('QR-21 print uses the four rendered PDF pages and restores the dialog',async({page,browserName})=>{
 test.skip(browserName!=='chromium','CDP print emulation')
 await page.goto('sv/rapport/')
 await page.evaluate(()=>{window.print=()=>{}})
 await page.locator('[data-action=print]').click()
 const button=page.locator('dialog [data-action=paper]')
 await expect(button).toBeEnabled({timeout:20000})
 await button.click()
 await expect(page.locator('#print-pdf canvas')).toHaveCount(4)
 const pdf=await PDFDocument.load(await page.pdf({preferCSSPageSize:true,printBackground:true}))
 expect(pdf.getPageCount()).toBe(4)
 expect(pdf.getPage(0).getWidth()).toBeCloseTo(595,-1)
 await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')))
 await expect(page.locator('#print-pdf')).toHaveCount(0)
 await expect(page.locator('dialog canvas')).toHaveCount(4)
})
