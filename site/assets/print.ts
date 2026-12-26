import {base,type Lang,local} from '../shared'

// Only render the bytes we just generated, never an uploaded PDF. Keep the
// viewer and worker off the first page load. Limit canvas memory on long plans.
export async function paperPreview(pdf:ArrayBuffer,holder:HTMLElement,lang:Lang,stillCurrent:()=>boolean){
 const t=local(lang)
 const engine:typeof import('pdfjs-dist')=await import(base+'assets/pdf.min.mjs')
 if(!stillCurrent())return
 engine.GlobalWorkerOptions.workerSrc=base+'assets/pdf.worker.min.mjs'
 engine.GlobalWorkerOptions.rendererSrc=base+'assets/pdf.renderer.min.mjs'
 const task=engine.getDocument({data:new Uint8Array(pdf.slice(0)),useWasm:false,disableFontFace:true,useSystemFonts:false})
 try{
  const doc=await task.promise
  const scale=Math.min(2.6,Math.sqrt(23500000/(doc.numPages*595*842)))
  if(scale<1.2)throw Error('long')
  for(let i=1;i<=doc.numPages;i++){
   if(!stillCurrent())return
   const page=await doc.getPage(i)
   const viewport=page.getViewport({scale})
   const canvas=document.createElement('canvas')
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height)
   canvas.setAttribute('role','img')
   canvas.setAttribute('aria-label',t('Sida','Page')+' '+i+' / '+doc.numPages)
   await page.render({canvas,viewport,background:'white'}).promise
   if(!stillCurrent())return
   holder.append(canvas)
   page.cleanup()
  }
 }finally{
  await task.destroy()
 }
}

// Print the rendered PDF pages, with the original margins already on each page.
// Leave a native PDF link available if the browser blocks print dialogs.
export function printPaper(stack:HTMLElement){
 if(!stack.querySelector('canvas'))return
 const target=document.createElement('div')
 target.id='print-pdf'
 const restore=()=>{
  stack.replaceChildren(...target.childNodes)
  target.remove()
  document.body.classList.remove('printing-pdf')
 }
 target.append(...stack.childNodes)
 document.body.append(target)
 document.body.classList.add('printing-pdf')
 window.addEventListener('afterprint',restore,{once:true})
 try{window.print()}catch{restore()}
}
