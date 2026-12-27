import {discovery} from '../discovery'
import {cancelDkim,dkimAction,updateDkim} from './dkim'
import {cancelBrowser,inspectBrowser} from './browser'
import {clearProof,signedIn,signOut} from './auth'
import {cancelHandoff,handoff,receiveHost} from './handoff'
import {cancelCheck,scan} from './measure'
import {type Lang,type Page,base,ui,url,button} from '../shared'
import {answer,type Answer,type Quick,type Report,demo,secondDemo} from '../../core/model'
import {empty,renderExercise} from '../checks'
import {preview,templateText} from './export'
const root=document.documentElement
root.classList.add("has-js")
let lang=root.lang as Lang
const id=document.body.dataset.page as Page
const mount=()=>document.querySelector<HTMLElement>('#exercise')
let state=empty(),dirty=false,showingPair=false
const jobs=new Map<number,{reader:Worker,timeout:number}>()
const interactive=!!mount()
function stop(slot?:number){
 if(slot===undefined){cancelCheck();cancelHandoff();cancelBrowser();cancelDkim()}
 for(const [key,job] of jobs)if(slot===undefined||key===slot){
 job.reader.terminate();clearTimeout(job.timeout);jobs.delete(key)
 }
 state.reading=jobs.size>0
}
function setArtworkTheme(){
 const dark=root.dataset.theme
 if(!dark)return
 for(const source of document.querySelectorAll<HTMLSourceElement>('picture.art source')){
  source.media=dark==='dark'?'all':'not all'
 }
}
function refresh(focus?:string){
 const container=mount()
 if(!container)return
 const view=renderExercise(lang,id,state)
 const more=document.getElementById("beyond");if(more)more.hidden=!!state.report
 // Do not replace file inputs while a second native picker may be open.
 if(id==='t4'&&container.querySelector('.files')){
 const next=document.createElement('template')
 next.innerHTML=view
 for(const selector of ['.files [aria-live]','#technical-result']){
 container.querySelector(selector)!.replaceWith(next.content.querySelector(selector)!)
 }
 }else if(id==='home'&&container.querySelector('.hero-copy')&&!state.report){
  const next=document.createElement('template')
  next.innerHTML=view
  container.querySelector('.hero-copy')!.replaceWith(next.content.querySelector('.hero-copy')!)
 }else container.innerHTML=view
 setArtworkTheme()
 if(focus){
  const node=focus==='step'?container.querySelector<HTMLElement>('[data-focus],h2,h1'):container.querySelector<HTMLElement>('[data-action="'+focus+'"]')
  if(node){if(focus==='step')node.tabIndex=-1;node.focus({preventScroll:true})}
  if(focus==='step')container.scrollIntoView({block:'start'})
 }
}
function selectView(browser:boolean){
 if(state.report||id!=='home')return
 stop()
 state.issue=''
 state.browserView=browser
 if(!browser)state.browserResult=undefined
 refresh(browser?'browser-view':'domain-view')
}
function reset(keepLogin=false){
 stop()
 const previous=state
 state=empty()
 if(keepLogin&&signedIn(previous)){
  const {session,sessionUntil,checkURL,remaining,resetAt}=previous
  Object.assign(state,{session,sessionUntil,checkURL,remaining,resetAt})
 }
 dirty=false;refresh('step')
}
function confirmLeave(fn:()=>void){
 if(!dirty&&!state.reading){fn();return}
 const {t}=ui(lang)
 const d=document.createElement('dialog')
 d.innerHTML=`<h2 id="leave-heading">${t('Vill du lämna övningen?','Leave this exercise?')}</h2><p>${t('Dina svar, filer och ändringar försvinner. Spara det du vill behålla först.','Your answers, files and edits will be cleared. Save anything you want to keep first.')}</p><div class="actions">${button('stay',t('Fortsätt här','Stay here'),'btn primary')}${button('discard',t('Rensa och fortsätt','Clear and continue'))}</div>`
 d.setAttribute('aria-labelledby','leave-heading')
 document.body.append(d)
 d.onclick=ev=>{const action=(ev.target as HTMLElement).closest('button')?.dataset.action;if(action){d.close();if(action==='discard'){dirty=false;stop();fn()}}}
 d.onclose=()=>d.remove();d.showModal()
}
function switchLang(){
 const alt=document.querySelector<HTMLTemplateElement>('#translation')!
 if(!alt)return
 const shell=document.querySelector('#shell')!
 const next=alt.content.firstElementChild!
 const title=document.title
 document.title=alt.dataset.title!
 alt.dataset.title=title
 const sc=window.scrollY
 shell.replaceWith(next);alt.content.append(shell)
 lang=lang==='sv'?'en':'sv';root.lang=lang
 // Never put answers in history. Keep a single entry for this exercise.
 history.replaceState(null,'',url(lang,id)+(state.browserView?'#browser':''))
 const canon=document.querySelector<HTMLLinkElement>('link[rel=canonical]')!
 const desc=document.querySelector<HTMLMetaElement>('meta[name=description]')!
 const old=desc.content;desc.content=alt.dataset.description!;alt.dataset.description=old
 const tags=discovery(lang,id,document.title,desc.content)
 canon.href=tags.canonical
 for(const [name,value] of Object.entries(tags.og)){
  const tag=document.head.querySelector<HTMLMetaElement>(`meta[property="${name}"]`)
  if(tag)tag.content=value
 }
 const json=document.head.querySelector<HTMLScriptElement>('script[type="application/ld+json"]')
 if(json)json.textContent=tags.json
 const opened=[...shell.querySelectorAll('details')].map(d=>d.open)
 const previous=shell.querySelector('#exercise')
 if(previous)previous.replaceChildren()
 refresh()
 document.querySelectorAll<HTMLDetailsElement>('#shell details').forEach((d,i)=>d.open=!!opened[i])
 document.querySelector<HTMLElement>('[aria-current=true][lang]')?.focus({preventScroll:true})
 window.scrollTo(0,sc)
}
function load(slot:number,file?:File){
 if(Object.keys(state.edits).length){
  confirmLeave(()=>{state.edits={};load(slot,file)})
  return
 }
 stop(file?slot:undefined)
 if(showingPair){state.report=undefined;state.previous=undefined}
 showingPair=!file&&id==='t4'
 const t4=id==='t4'
 state.issue='';state.edits={};dirty=true
 if(t4&&slot===0)state.previous=undefined;else state.report=undefined
 if(!file&&id!=='t1'){
  state.report=t4?secondDemo():demo()
  if(t4)state.previous=demo()
  refresh('step');return
 }
 const finish=(issue:string,report?:Report)=>{
  stop(slot);if(issue)state.issue=issue
  if(report){
   if(t4&&slot===0)state.previous=report;else state.report=report
   if(state.previous&&state.report&&Date.parse(state.previous.measuredAt)>Date.parse(state.report.measuredAt)){
    state.issue='order';if(slot===0)state.previous=undefined;else state.report=undefined
   }
  }
  refresh(state.issue||state.reading?undefined:'step')
 }
 state.reading=true;refresh()
 try{
  const reader=new Worker(base+'assets/worker.js')
  reader.onmessage=e=>{if(jobs.get(slot)?.reader===reader)finish(e.data.issue||'',e.data.report)}
  reader.onerror=e=>{e.preventDefault();if(jobs.get(slot)?.reader===reader)finish('format')}
  const timeout=window.setTimeout(()=>finish('limit'),6500)
  jobs.set(slot,{reader,timeout})
  reader.postMessage({id,file})
 }catch{finish('format')}
}
function changeStep(act:string){
 const i=state.step
 if(act==='back'){state.done=false;state.step=Math.max(0,i-1)}
 else{
  if(act==='skip'){
   if(id==='p1')answer(state.quick,i,'skip')
   else state.answers[i]=-1
  }
  if(i===(id==='p1'?5:3))state.done=true
  else state.step++
 }
 refresh('step')
}
function printPage(template:boolean){
 const open=[...document.querySelectorAll('details')].map(d=>d.open)
 document.querySelectorAll('details').forEach(d=>d.open=true)
 document.body.classList.toggle('print-template',template)
 window.addEventListener('afterprint',()=>{
 document.body.classList.remove('print-template')
 document.querySelectorAll('details').forEach((d,i)=>d.open=open[i])
 },{once:true})
 window.print()
}
document.addEventListener('click',async ev=>{
 const el=(ev.target as HTMLElement).closest<HTMLElement>('a,button')
 if(!el||el.closest('dialog'))return
 if(el.matches('a')){
  if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey||el.hasAttribute('download'))return
  if(el.dataset.lang&&interactive){ev.preventDefault();switchLang();return}
  const link=el as HTMLAnchorElement
  if((dirty||state.reading)&&!link.getAttribute('href')?.startsWith('#')&&link.target!=='_blank'){ev.preventDefault();confirmLeave(()=>location.assign(link.href))}
  return
 }
 const act=el.dataset.action
 if(!act)return
 const {t}=ui(lang)
 if(act==='print-page'){printPage(false);return}
 if(act==='theme'){
  const dark=root.dataset.theme?root.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches
  root.dataset.theme=dark?'light':'dark'
  setArtworkTheme()
  return
 }
 if(act==='nav'){
  const nav=document.querySelector('nav')!
  const open=nav.classList.toggle('open');el.setAttribute('aria-expanded',String(open))
  return
 }
 if(act==='show-pq'||act==='show-other'){
  const group=act==='show-pq'?'0':'1'
  document.querySelectorAll<HTMLElement>('[data-share]').forEach(x=>x.hidden=x.dataset.share!==group)
  document.querySelectorAll<HTMLElement>('.graph [data-action]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.action===act)))
  return
 }
 if(act==='today'||act==='wait'){
  for(const key of ['today','wait']){
   document.getElementById(key)!.hidden=key!==act
   document.querySelector('.case [data-action="'+key+'"]')?.setAttribute('aria-pressed',String(key===act))
  }
  return
 }
 if(act==='copy-code'){
  try{await navigator.clipboard.writeText(el.previousElementSibling!.textContent!);el.textContent=t('Kopierad','Copied')}
  catch{el.textContent=t('Markera texten','Select the text')}return
 }
 if(!interactive)return
 if(id==='dkim'&&act.startsWith('dkim-')){
  dkimAction(act,state,refresh)
  return
 }
 if(act==='reset'||act==='cancel'){confirmLeave(()=>{reset(id==='home'&&act==='reset');if(act==='cancel')location.assign(url(lang,'checks'))});return}
 if(act==='browser-view'||act==='domain-view'){
 const browser=act==='browser-view'
 history.replaceState(null,'',url(lang,id)+(browser?'#browser':''))
 selectView(browser);return
 }
 if(act==='browser-test'){await inspectBrowser(state,refresh);return}
 if(act==='scan'||act==='retest'){
 if(act==='retest'&&(!state.report||!state.session||!state.remaining))return
 const current=state
 cancelHandoff()
 await scan(current,refresh)
 if(current===state)dirty=!!state.report
 return
 }
 if(act==='logout'){signOut(state);state.issue='';state.authorized=false;dirty=!!state.report;refresh(state.report?'step':'scan');return}
 if(act==='handoff'){handoff(lang,state,refresh);return}
 if(act==='cancel-scan'){cancelCheck();state.reading=false;refresh('scan');return}
 if(act==='demo'){load(0);return}
 if(act==='printTemplate'){printPage(true);return}
 if(act==='print'||act==='export'||act==='txt'||act==='sheet'||act==='pdf'){preview(lang,id,state,act);return}
 if(act==='copy'){
  const msg=document.querySelector('#copied')!
  try{await navigator.clipboard.writeText(templateText(lang,state));msg.textContent=t('Texten är kopierad.','Text copied.')}
  catch{msg.textContent=t('Markera texten och kopiera manuellt.','Select the text and copy manually.')}return
 }
 const [key,value]=act.split('-')
 dirty=true
 if(key==='answer'){
  const old=state.quick.answers[state.step]
  answer(state.quick,state.step,value as Answer)
  if(old!==value&&state.done)state.done=false
 }
 if(key==='period')state.quick.period=value as Quick['period']
 if(key==='pick'){state.answers[state.step]=Number(value);state.flags=[]}
 if(key==='flag'){const k=Number(value);state.flags=state.flags.includes(k)?state.flags.filter(x=>x!==k):state.flags.concat(k)}
 if(key==='edit'){state.step=Number(value);state.done=false;refresh('step');return}
 if(['next','skip','back'].includes(act)){changeStep(act);return}
 refresh(act)
})
document.addEventListener('input',ev=>{
 const el=ev.target as HTMLInputElement
 if(id==='dkim'&&el.id.startsWith('dkim-')){updateDkim(el,state.dkim);return}
 if(id==='home'&&el.name==='check-mode'&&el.checked&&!state.reading&&!state.report){
  if(el.value!=='basic'&&el.value!=='advanced')return
  state.mode=el.value;state.issue='';state.authorized=false;state.verifiedUntil=0
  clearProof(state);cancelHandoff();refresh()
  document.getElementById('mode-'+el.value)?.focus({preventScroll:true})
  return
 }
 if(el.id==='domain-input'){
 cancelHandoff()
 const pending=state.record
 state.host=el.value;state.issue='';clearProof(state);dirty=false
 if(pending||state.authorized){
 state.authorized=false;refresh()
 const input=document.querySelector<HTMLInputElement>('#domain-input')!
 input.focus();input.setSelectionRange(el.selectionStart,el.selectionEnd)
 }else document.getElementById('scan-result')?.replaceChildren()
 }
 if(el.id==='consent')state.authorized=el.checked
 if(el.dataset.edit){
  state.edits[el.dataset.edit]=el.value;dirty=true
  const p=el.parentElement!.querySelector('.print-value')
  if(p)p.textContent=el.value
 }
 if(el.id==='search'){
  const key=el.value.toLowerCase().trim()
  const items=document.querySelectorAll<HTMLElement>('#answers details')
  let count=0
  for(const item of items){item.hidden=!item.textContent!.toLowerCase().includes(key);if(!item.hidden)count++}
  document.querySelector('#count')!.textContent=count+' '+ui(lang).t('träffar','results')
 }
})
document.addEventListener('change',ev=>{
 const input=ev.target as HTMLInputElement
 if(input.dataset.slot&&input.files?.length){const file=input.files[0];input.value='';load(Number(input.dataset.slot),file)}
})
document.addEventListener('keydown',ev=>{
 if(ev.key==='Enter'&&(ev.target as HTMLElement)?.id==='domain-input'){
 ev.preventDefault();document.querySelector<HTMLButtonElement>('[data-action=scan]')?.click()
 }
 if(ev.key==='Escape'&&document.querySelector('nav.open')){
  document.querySelector('nav')!.classList.remove('open')
  const b=document.querySelector<HTMLButtonElement>('[data-action=nav]')!;b.setAttribute('aria-expanded','false');b.focus()
 }
})
if(interactive){
 if(id==='home'){
  state.browserView=location.hash==='#browser'
  window.addEventListener('hashchange',()=>{
   if(location.hash==='#browser'||!location.hash)selectView(location.hash==='#browser')
  })
 }
 refresh()
 if(id==='home')receiveHost(lang,state,refresh)
 window.addEventListener('beforeunload',event=>{
  if(dirty){event.preventDefault();event.returnValue=true}
 })
 window.addEventListener('pagehide',()=>{reset();document.querySelectorAll('dialog').forEach(d=>d.remove())})
}
const current=/Mac/.test(navigator.platform)?'macos':/Win/.test(navigator.platform)?'windows':/Linux/.test(navigator.platform)?'linux':''
const system=document.querySelector('[data-os="'+current+'"] small')
if(system)system.textContent+=ui(lang).t(' · Förslag',' · Suggested')
