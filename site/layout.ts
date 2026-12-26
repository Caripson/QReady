import {studies} from './content/statistics'
import {type Page,type Lang,type T,ui,icon,base,url,github,stamp,button,brandMark,isCheck,isInteractive,systems,guidePages,checks,intro} from './shared'
import {home,artwork,pathways,qdayText} from './home'
import {toolVersion} from '../core/model'
import {catalogue,empty,renderExercise,descriptions} from './checks'
import {guideLibrary,guideArticle,guides,type Guide} from './content/guides'
import {info} from './content/info'
import {platform} from './content/platform'
import {escapeHTML as e} from '../core/export'
const nav:Page[]=['start','checks','tools','guides','statistics']
export function meta(lang:Lang,id:Page){
 const {n,t}=ui(lang)
 let title=n[id],desc=''
 if(isCheck(id))desc=descriptions(t)[id][2]
 else if(guidePages.some(g=>id===g))desc=guides(lang)[id as Guide][3]
 else if(systems.some(g=>id===g)){
 title=t('Kör QReady på ','Run QReady on ')+n[id]
 desc=t('Verifiera verktyget, kör exemplet och läs en lokal rapport på ','Verify the tool, run the demo and read a local report on ')+n[id]+'.'
 }else{
 const data:Partial<Record<Page,string>>={
 dkim:t('Se om din domän publicerar en RSA- eller Ed25519-nyckel för e-postsignering. Kontrollera DNS eller granska ett offentligt TXT-värde på din enhet.','See whether your domain publishes an RSA or Ed25519 key for email signing. Check DNS or inspect a public TXT value on your device.'),
 statistics:t('Hur vanligt är postkvantnyckelutbyte på webben? Två studier från december 2026 jämför stöd för TLS, certifikat och e-postsignering.','How common is post-quantum key exchange on the web? Two December 2026 studies cover TLS support, certificates and email signing.'),
 home:t('Testa TLS och granska era certifikat, nyckelutbyten och postkvantstöd. Få en handlingsplan.','Inspect TLS, certificates, key agreement and post-quantum support. Get an action plan.'),
 start:t('Välj ett exempel eller en roll. Du behöver varken konto eller egna filer.','Choose an example or a role. No account or files required.'),
 qday:qdayText(lang),checks:t('Börja med en övning eller granska ett tekniskt underlag i webbläsaren.','Start with an exercise or inspect technical evidence in your browser.'),
 tools:t('Kör en avgränsad kontroll på din dator. Öppna rapporten offline och jämför med nästa mätning.','Run a scoped check on your computer. Read the report offline and compare the next measurement.'),
 report:t('Följ ett påhittat avtal från webbanslutning till arkiv. Öppna varje rad för att se vad som återstår.','Follow a fictional contract from a web connection to an archive. Expand each check to see what’s missing.'),
 guides:t('Steg för steg från första frågan till omtest. Välj den guide som passar din uppgift.','From the first question to a repeat check. Pick the guide for your task.'),
 help:t('Ordlista, vanliga frågor och felsökning för QReadys tester och rapporter.','Glossary, frequently asked questions and help with checks and reports.'),
 contribute:t('Hjälp till med ett exempel, en översättning, ett tillgänglighetstest eller kod.','Help with an example, a translation, an accessibility check or code.'),
 privacy:t('QReady sätter inga egna kakor och spårar inte dina besök. Här ser du vad som händer i webbläsaren, hos GitHub och vid ett domäntest.','QReady sets no cookies of its own and does not track visits. See what happens in your browser, on GitHub and during a domain check.'),
 licence:t('Villkor för användning, bidrag och distribution av QReady.','Terms for using, contributing to and distributing QReady.'),
 changes:t('Följ uppdateringar av kontroller, verktyg, format och regler.','Track changes to checks, tools, formats and rules.'),
 about:t('Ett tvåspråkigt projekt för praktisk kvantberedskap.','A bilingual project for practical quantum readiness.'),
 sources:t('Primärkällor för tidslinjen, standarderna och bedömningarna.','Primary sources for the timeline, standards and assessments.'),
 method:t('Så skiljer QReady på egen bedömning, konfiguration och observerad användning.','How QReady separates self-assessments, configuration and observed use.')
 }
 desc=data[id]!
 if(id==='statistics')title=t('Postkvantstöd på webben','Post-quantum adoption on the web')
 if(id==='home')title=t('Hur kvantredo är din domän?','Is your domain quantum ready?')
 }
 const seoTitle=(id==='qday'?title+t(' Så förbereder ni er',' How to prepare'):title)+' | QReady'
 return {title,desc,seoTitle}
}
export const brand=(lang:Lang)=>`<a class="brand" href="${url(lang,'home')}">${brandMark}QReady</a>`
function parent(id:Page):Page{
 if(isCheck(id)||id==='report'||id==='dkim')return 'checks'
 if(guidePages.some(p=>p===id))return 'guides'
 if(systems.some(p=>p===id))return 'tools'
 if(id==='qday')return 'start'
 return 'home'
}
function header(lang:Lang,id:Page){
 const {t,n}=ui(lang)
 const langs=(['sv','en'] as const).map(l=>{
 const text=l==='sv'?'Svenska':'English'
 return lang===l?`<span lang="${l}" aria-current="true" tabindex="-1">${text}</span>`:`<a data-lang="${l}" lang="${l}" hreflang="${l}" href="${url(l,id)}">${text}</a>`
 }).join('<span class="slash" aria-hidden="true">/</span>')
 return `<a class="skip" href="#main">${t('Till innehållet','Skip to content')}</a><header><div class="wrap head">${brand(lang)}
 <nav aria-label="${t('Huvudmeny','Main menu')}" id="nav">${nav.map(p=>`<a href="${url(lang,p)}" ${p===id?'aria-current="page"':parent(id)===p?'class="sub"':''}>${n[p]}</a>`).join('')}</nav>
 <div class="switch">${icon('Globe',17)}${langs}</div>
 ${button('theme',`<span class="day">${icon('Moon',19)}</span><span class="night">${icon('Sun',19)}</span>`,'circle js theme',`aria-label="${t('Växla ljust och mörkt läge','Toggle dark mode')}"`)}
 ${button('nav',icon('Menu',22),'circle js navbtn',`aria-controls="nav" aria-expanded="false" aria-label="${t('Meny','Menu')}"`)}</div></header>`
}
function footer(lang:Lang){
 const {t,n,link}=ui(lang)
 const group=(title:string,pages:Page[])=>`<div><b>${title}</b>${pages.map(p=>link(p)).join('')}</div>`
 return `<footer><div class="wrap"><div class="footer"> <div>${brand(lang)}<p>${stamp(t)}</p><small>${t('Förhandsversion','Preview')} · v${toolVersion}</small></div>
 ${group(t('Utforska','Explore'),['qday','checks','dkim','report','tools','guides'])}
 ${group(t('Underlag','Reference'),['statistics','method','sources','changes','privacy','licence'])}
 <div><b>QReady</b>${link('about')}${link('help')}${link('contribute')}${link('contribute',t('Kontakt','Contact'))}<a href="${github}">GitHub ${icon('ArrowUpRight',15)}</a></div>
 </div></div></footer>`
}
function inside(lang:Lang,id:Page){
 const {t,link,n}=ui(lang)
 if(id==='home')return '<div id="exercise">'+renderExercise(lang,id,empty())+'</div><div id="beyond">'+home(lang)+'</div>'
 const {title,desc}=meta(lang,id)
 const p=parent(id)
 const crumb=`<div class="crumb">${link('home',t('Hem','Home'))} ${icon('ChevronRight',15)} ${p==='home'?n[id]:link(p)+icon('ChevronRight',15)+n[id]}</div>`
 const section=p!=='home'?n[p]:t('Kvantberedskap','Quantum readiness')
 const lead=intro(isCheck(id)?id.toUpperCase()+' · '+(id[0]==='p'?t('Praktisk övning','Practical exercise'):t('Tekniskt test','Technical check')):section,title,desc)
 let body=''
 if(id==='checks')body=catalogue(lang)
 else if(id==='statistics')body=studies(lang)
 else if(id==='guides')body=guideLibrary(lang)
 else if(guidePages.some(g=>g===id))body=guideArticle(lang,id as Guide)
 else if(systems.some(s=>s===id))body=platform(lang,id as typeof systems[number])
 else if(!isInteractive(id))body=info(lang,id)
 if(isInteractive(id)){
 if(isCheck(id))body+=`<p class="muted limit">${descriptions(t)[id][3]}</p>`
 body+=`<div class="warning no-script">${t('Aktivera JavaScript för att göra övningen eller läs guiden utan skript.','Enable JavaScript for the exercise or read the guide without scripts.')} ${link('first')}</div><div id="exercise">${renderExercise(lang,id,empty())}</div>`
 }
 return `<div class="wrap inner">${crumb}${lead}${body}</div>${id==='start'?pathways(lang):''}`
}
export function shell(lang:Lang,id:Page){
 return `<div id="shell">${header(lang,id)}<main id="main" tabindex="-1">${inside(lang,id)}</main>${footer(lang)}</div>`
}
export function portal(missing=false){
 return `<div class="wrap portal">${brand('sv')}<main class="split"><div><div class="over">${missing?'404':'Quantum readiness'}</div><h1>${missing?'Sidan saknas':'Hur redo är ni för <em>kvantdatorer?</em>'}</h1><p class="lead" lang="en">${missing?'Page not found. Choose your language to go home.':'Is your domain quantum ready?'}</p><div class="actions"><a class="btn primary" href="${url('sv','home')}">Svenska ${icon('ArrowRight')}</a><a class="btn secondary" href="${url('en','home')}" lang="en">English ${icon('ArrowRight')}</a></div></div>${artwork()}</main><small>${stamp(ui('sv').t)}</small></div>`
}
