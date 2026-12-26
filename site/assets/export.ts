import {mailEvidence} from '../dkim'
import {paperPreview,printPaper} from './print'
import {diagnostics} from '../diagnostics'
import {type Lang,type Page,button,ui,icon} from '../shared'
import {type State,activeTasks,activeReport,worksheetRows} from '../checks'
import {supplierText,fields,planRows,planHTML,reportList,reportHeader,clientDetails,comparison} from '../report'
import {escapeHTML as e,offline,csv} from '../../core/export'
import {type Report,toolVersion,rulesVersion,ruleHash} from '../../core/model'

export function download(name:string,mime:string,content:BlobPart){
 const src=URL.createObjectURL(new Blob([content],{type:mime+';charset=utf-8'}))
 const a=document.createElement('a')
 a.href=src;a.download='QReady-'+name
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(src),30000)
}
export function templateText(lang:Lang,state:State){
 return supplierText(lang,state.edits).filter(([, ,v])=>v).map(([label,,v],i)=>i?label+' · '+v:v).join('\n\n')
}
function redacted(r:Report){
 // A shared copy cannot carry through arbitrary identifiers or free text.
 if(r.scope==='demo')return structuredClone(r)
 const assets=new Map<string,string>()
 const controls=new Map<string,string>()
 const allowed=['archive','legacy','tls-group','tls-signature','session-cipher','session-hash','cert-key','cert-signature']
 const values=['ML-DSA','SLH-DSA','RSA','ECDSA','Ed25519','Ed448','DSA','EC','ML-KEM','X25519','P-256','P-384','P-521','X25519MLKEM768','SecP256r1MLKEM768','SecP384r1MLKEM1024','AES-128-GCM','AES-256-GCM','AES-256','CHACHA20-POLY1305','SHA-256','SHA-384','SHA-512','OpenSSL','LibreSSL','BoringSSL','Go TLS','OpenSSH','WireGuard','strongSwan']
 const copy=structuredClone(r)
 for(const o of [...copy.observations,...copy.assessments]){
  if(!assets.has(o.asset))assets.set(o.asset,assets.size?'A'+(assets.size+1):'A')
  o.asset=assets.get(o.asset)!
  if(!allowed.includes(o.control)){
   if(!controls.has(o.control))controls.set(o.control,'check-'+(controls.size+1))
   o.control=controls.get(o.control)!
  }
  if(o.value&&!values.includes(o.value))o.value='unknown'
 }
 for(const key of ['key','signature'] as const)if(copy.client[key]&&!values.includes(copy.client[key]!))copy.client[key]='unknown'
 copy.toolVersion=/^\d+\.\d+\.\d+$/.test(r.toolVersion)?r.toolVersion:'unknown'
 copy.excluded=r.excluded.map((x,i)=>['trust','connection','actual-use','non-algorithm-data'].includes(x)?x:'excluded-'+(i+1))
 return copy
}
export function preview(lang:Lang,id:Page,state:State,mode:string){
 const {t,n}=ui(lang)
 const dialog=document.createElement('dialog')
 dialog.setAttribute('aria-labelledby','save-title')
 const tasks=activeTasks(id,state),r=activeReport(id,state)
 const formats=id==='dkim'?['PDF']:mode==='txt'?['TXT']:mode==='sheet'?['CSV']:['HTML','PDF','CSV','JSON',...(r&&r.observations.some(o=>o.value&&['agreement','signature','symmetric','hash'].includes(o.use))?['CBOM']:[])]
 dialog.innerHTML=`<div class="section-top"><h2 id="save-title">${t('Förhandsgranska','Preview export')}</h2>${button('close',icon('X'),'circle',`aria-label="${t('Stäng','Close')}"`)}</div>
 <p>${t('Filen sparas lokalt. Läs igenom innehållet innan du delar det.','The file is saved locally. Review its contents before sharing.')}</p>
 ${formats.length>1?`<div class="actions">${formats.map(f=>button('format-'+f,f,'btn small secondary')).join('')}</div>`:''}
 ${(mode==='export'||mode==='pdf'||mode==='print')&&(id!=='dkim'||state.dkim.mode==='dns'||state.dkim.rows.some(x=>x.selector))?`<label class="redact"><input type="checkbox" checked>${id==='dkim'?t('Dölj domän och väljare','Hide domain and selectors'):t('Dölj domän och identifierare. Använd planförslagen utan mina ändringar.','Hide the domain and identifiers. Use the suggested plan without my edits.')}</label>`:''}
 <p class="muted" id="format-help" role="status"></p><div class="paper-stack" tabindex="0" hidden></div><pre class="preview" tabindex="0"></pre><div class="actions">${button('paper',icon('Printer')+t('Skriv ut','Print'),mode==='print'?'btn primary':'btn secondary','hidden disabled')}${button('save',icon('Download')+t('Hämta fil','Download file'),mode==='print'?'btn secondary':'btn primary')}${button('close',t('Avbryt','Cancel'))}</div>`
 const pre=dialog.querySelector('pre')!
 const paper=dialog.querySelector<HTMLButtonElement>('[data-action=paper]')!
 const stack=dialog.querySelector<HTMLElement>('.paper-stack')!
 const hint=dialog.querySelector<HTMLElement>('#format-help')!
 const check=dialog.querySelector('input')
 const save=dialog.querySelector<HTMLButtonElement>('[data-action=save]')!
 let current=mode==='pdf'||mode==='print'?'PDF':formats[0],file='',name='',mime='',run=0
 let pdf:ArrayBuffer|undefined
 async function render(){
  const seq=++run
  pdf=undefined
  stack.hidden=true;stack.replaceChildren();pre.hidden=false;paper.disabled=true;paper.hidden=current!=='PDF'
  dialog.classList.toggle('pdf-preview',current==='PDF')
  dialog.querySelectorAll<HTMLButtonElement>('[data-action^=format-]').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===current)))
  const hide=check?.checked,edits=hide?{}:state.edits
  const report=r&&hide?redacted(r):r
  const previous=state.previous&&hide?redacted(state.previous):state.previous
  const table=planRows(lang,tasks,edits,state.day)
  const filename=id==='dkim'?'DKIM':mode==='sheet'?id:(current==='JSON'||current==='PDF')&&r?'report':current==='CBOM'?'cbom':mode==='txt'?'supplier':'plan'
  save.disabled=true
  name=filename+'.'+(current==='CBOM'?'json':current.toLowerCase())
  hint.textContent=''
  if(current==='PDF'){
   mime='application/pdf'
   pre.textContent=t('Skapar PDF på din enhet…','Preparing PDF on your device…')
   try{
    const {pdfReport,fetchFonts}=await import('./pdf')
    if(seq!==run)return
    const name=hide?undefined:state.host||undefined
    const mail=id==='dkim'?mailEvidence(lang,state.dkim,!!hide):undefined
    const output=await pdfReport({lang,report,previous,table,name,mail,day:state.day},await fetchFonts())
    if(seq!==run)return
    pdf=Uint8Array.from(output.bytes).buffer
    hint.textContent='PDF · A4 · '+output.pages+' '+(output.pages===1?t('sida','page'):t('sidor','pages'))+' · '+Math.ceil(pdf.byteLength/1024)+' KiB'
    const lines=mail?[mail.mode,mail.host,mail.headline,mail.scope,...mail.rows.map(r=>[r.name,r.title,r.detail,r.at].join(' · ')),mail.rotation,mail.note,mail.limit]:[name||'',...report?[report.measuredAt,...report.assessments.map(a=>[a.control,a.value||'-',a.rule].join(' · '))]:[],...table.map(row=>row.join(' · '))]
    pre.textContent=lines.filter(Boolean).join('\n\n')
    save.disabled=false
    try{
     await paperPreview(pdf,stack,lang,()=>seq===run)
     if(seq!==run)return
     if(stack.querySelector('canvas')){stack.hidden=false;pre.hidden=true;paper.disabled=false}
    }catch{
     if(seq===run)hint.textContent+=t(' · Skriv ut den hämtade filen i din PDF-läsare.',' · Print the downloaded file from your PDF viewer.')
    }
   }catch{
    if(seq===run)pre.textContent=id==='dkim'?t('Kunde inte skapa PDF-filen. Prova igen.','Unable to generate a PDF. Please retry.'):t('Kunde inte skapa en PDF. Kontrollera filerna eller välj HTML.','Unable to generate a PDF. Check the files or select HTML.')
   }
   return
  }else if(current==='CSV'){
   mime='text/csv';file=csv(mode==='sheet'?worksheetRows(lang,id,state):[fields(t),...table])
  }else if(current==='JSON'){
   mime='application/json'
   file=JSON.stringify(report??{toolVersion,rulesetVersion:rulesVersion,rulesetChecksum:ruleHash,language:lang,fields:fields(t),plan:table},null,2)
   if(report)hint.textContent=t('Teknisk rapport för återimport. Spara hela planen som HTML eller CSV.','Technical report for reimport. Save the full plan as HTML or CSV.')
  }else if(current==='CBOM'&&report){
   mime='application/json'
   hint.textContent=t('Enbart kända algoritmer. Observationer, status och luckor ingår inte.','Known algorithms only. Observations, status and gaps are omitted.')
   try{
    const {cbom}=await import('../../core/files')
    if(seq!==run)return
    file=JSON.stringify(cbom(report),null,2)
   }catch{pre.textContent=t('Inga matchande algoritmer för export.','No supported algorithms to export.');return}
  }else if(current==='TXT'){
   mime='text/plain';file=templateText(lang,state)
  }else{
   mime='text/html'
   const explanation=t('Underlag för planering. Ingen certifiering.','For planning purposes. No certification is provided.')
   const details=(r:Report)=>reportHeader(lang,r)+diagnostics(lang,r,true)+clientDetails(lang,r)+reportList(lang,r,false,true)+`<small>${e(r.assessedAt)} · ${e(r.rulesetVersion)} · SHA-256 ${e(r.rulesetChecksum)} · QReady ${e(r.toolVersion)}</small>`
   const body=`<p>${explanation}</p>${previous&&report?comparison(lang,previous,report)+details(previous):''}${report?details(report):`<p>${t('Självskattning · Inga tekniska observationer','Self-assessment · No technical observations')} · QReady ${toolVersion} · ${rulesVersion}</p>`}${planHTML(lang,tasks,edits,state.day,true)}`
   file=offline(id==='home'?t('TLS-rapport','TLS report'):n[id],lang,body)
  }
  if(current==='HTML'){
   const doc=new DOMParser().parseFromString(file,'text/html')
   for(const node of doc.querySelectorAll('h1,h2,h3,p,td,dt,dd,article,li,small,footer,span,strong'))node.after(doc.createTextNode('\n'))
   pre.textContent=(doc.body.textContent??'').replace(/\n[ \t]*\n+/g,'\n\n').trim()
  }else pre.textContent=file
  save.disabled=false
 }
 dialog.onclick=ev=>{
 const a=(ev.target as HTMLElement).closest('button')?.dataset.action
 if(a==='close')dialog.close()
 if(a==='paper'&&!paper.disabled)printPaper(stack)
 if(a==='save'&&!save.disabled){download(name,mime,pdf??file);dialog.close()}
 if(a?.startsWith('format-')){current=a.slice(7);void render()}
 }
 if(check)check.onchange=()=>void render()
 dialog.onclose=()=>{run++;file='';pdf=undefined;dialog.remove()}
 document.body.append(dialog);dialog.showModal();void render()
}
