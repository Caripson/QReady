import {parentPage,trail} from './discovery'
import {checkNotes} from './content/checkNotes'
import {studies} from './content/statistics'
import {type Page,type Lang,ui,icon,base,url,github,stamp,button,brandMark,isCheck,isInteractive,systems,guidePages,intro} from './shared'
import {home,artwork,pathways,qdayText} from './home'
import {toolVersion} from '../core/model'
import {catalogue,empty,renderExercise,descriptions} from './checks'
import {guideLibrary,guideArticle,guides,type Guide} from './content/guides'
import {info} from './content/info'
import {platform} from './content/platform'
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
 dkim:t('Se om din domän publicerar RSA eller Ed25519 för e-postsignering. Slå upp nyckeln i DNS eller granska en offentlig TXT-post.','See whether your domain publishes an RSA or Ed25519 key for email signing. Check DNS or inspect a public TXT value on your device.'),
 statistics:t('Hur vanligt är postkvantnyckelutbyte på webben? Två studier från december 2026 jämför stöd för TLS, certifikat och e-postsignering.','How common is post-quantum key exchange on the web? Two December 2026 studies cover TLS support, certificates and email signing.'),
 home:t('Testa din domän eller webbläsare. Se vilket nyckelutbyte TLS använde, granska certifikat och få en plan för nästa steg.','Test your domain or browser. See which key exchange TLS used, inspect certificates and make a plan for the next steps.'),
 start:t('Följ ett avtal från signering till arkiv. Välj ett första test utifrån vad du ansvarar för. Du behöver varken konto eller egna filer.','Follow a contract from signing to storage. Choose a first check for your role. You can start without an account or files.'),
 qday:qdayText(lang),checks:t('Öva med ett fiktivt avtal, testa en TLS-anslutning eller granska ett certifikat. Välj ett test som passar din fråga.','Practise with a fictional contract, test a TLS connection or inspect a certificate. Choose a check that fits your question.'),
 tools:t('Hämta QReady för macOS, Windows eller Linux. Testa TLS, slå upp DKIM och läs din rapport på datorn.','Download QReady for macOS, Windows or Linux. Check TLS, look up DKIM and read the report on your computer.'),
 report:t('Följ ett påhittat avtal från webbanslutning till arkiv. Öppna varje rad för att se vad som återstår.','Follow a fictional contract from a web connection to an archive. Expand each check to see what’s missing.'),
 guides:t('Följ ett avtal genom olika system, tolka ett TLS-test eller be om besked från en leverantör. Varje guide har ett exempel.','Trace a contract through different systems, interpret a TLS check or ask a supplier for evidence. Each guide includes an example.'),
 help:t('Ordlista, vanliga frågor och felsökning för QReadys tester och rapporter.','Glossary, frequently asked questions and help with checks and reports.'),
 contribute:t('Hjälp till med ett exempel, en översättning, ett tillgänglighetstest eller kod.','Help with an example, a translation, an accessibility check or code.'),
 privacy:t('QReady sätter inga egna kakor och spårar inte dina besök. Här ser du vad som händer i webbläsaren, hos GitHub och vid ett domäntest.','QReady sets no cookies of its own and does not track visits. See what happens in your browser, on GitHub and during a domain check.'),
 licence:t('Villkor för användning, bidrag och distribution av QReady.','Terms for using, contributing to and distributing QReady.'),
 changes:t('Följ uppdateringar av kontroller, verktyg, format och regler.','Track changes to checks, tools, formats and rules.'),
 about:t('QReady är ett öppet projekt på svenska och engelska. Här kan du undersöka hur en tjänst skyddar uppgifter över tid.','QReady is an open source project in Swedish and English. Explore how a service protects sensitive data over time.'),
 sources:t('Läs standarderna och mätningarna bakom QReady. Här finns datumen, urvalen och länkarna till originalen.','Read the standards and studies behind QReady. Find dates, sample sizes and links to the original publications.'),
 method:t('Så skiljer QReady på egen bedömning, konfiguration och observerad användning.','How QReady separates self-assessments, configuration and observed use.')
 }
 desc=data[id]!
 if(id==='statistics')title=t('Postkvantstöd på webben','Post-quantum adoption on the web')
 if(id==='home')title=t('Hur kvantredo är din domän?','Is your domain quantum ready?')
 }
 const search: Partial<Record<Page, string>> = {
  home: t('Testa TLS och postkvantstöd för din domän', 'Test TLS and post-quantum support for your domain'),
  start: t('Kom igång med kvantberedskap', 'Get started with quantum readiness'),
  qday: t('Vad är Q-day och hur förbereder vi oss?', 'What is Q-day and how can we prepare?'),
  checks: t('Tester och övningar i postkvantkryptografi', 'Post-quantum cryptography checks and exercises'),
  tools: t('Lokala verktyg för TLS, DKIM och inventering', 'Local tools for TLS, DKIM and inventories'),
  report: t('Exempelrapport för TLS och kvantberedskap', 'Sample TLS and quantum readiness report'),
  guides: t('Guider till postkvantkryptografi och TLS', 'Guides to post-quantum cryptography and TLS'),
  dkim: t('Kontrollera DKIM och tolka en publik DNS-nyckel', 'Check DKIM and read a public DNS key'),
  statistics: t('Statistik om postkvantstöd på webben', 'Post-quantum adoption statistics for the web'),
  method: t('Så bedömer QReady mätningar och underlag', 'How QReady assesses measurements and evidence'),
  sources: t('Källor för TLS, DKIM och postkvantkryptografi', 'Sources on TLS, DKIM and post-quantum cryptography'),
  help: t('Ordlista och hjälp med tester och rapporter', 'Glossary and help with checks and reports'),
  changes: t('Ändringar i tester, regler och verktyg', 'Changes to checks, rules and tools'),
  contribute: t('Bidra med kod, språk eller exempel', 'Contribute code, translations or examples'),
  licence: t('Licens och återanvändning under Apache 2.0', 'Licence and reuse under Apache 2.0'),
  about: t('Om QReady och arbetet med kvantberedskap', 'About QReady and quantum readiness'),
  p1: t('Snabbtest av kvantberedskap i sex frågor', 'Quick quantum readiness check in six questions'),
  p2: t('Öva på skyddstid, sekretess och äkthet', 'Practise identifying long-term protection needs'),
  p3: t('Bedöm leverantörens svar om postkvantstöd', 'Assess a supplier’s post-quantum claims'),
  p4: t('Öva på att byta till postkvantkryptografi', 'Rehearse a post-quantum migration'),
  t1: t('Granska ett X.509-certifikat i PEM eller DER', 'Inspect an X.509 certificate in PEM or DER'),
  t2: t('Granska en kryptoinventering eller CycloneDX CBOM', 'Review an inventory or CycloneDX CBOM'),
  t3: t('Tolka en TLS-rapport och dess nyckelutbyte', 'Read a TLS report and identify the key exchange'),
  t4: t('Jämför två rapporter och följ upp ändringar', 'Compare two reports and track changes'),
  first: t('Kvantberedskap på fem minuter', 'Quantum readiness in five minutes'),
  map: t('Kartlägg hur en tjänst hanterar känsliga uppgifter', 'Map how a service handles sensitive data'),
  ask: t('Fråga leverantören om postkvantstöd', 'Ask your supplier about post-quantum support'),
  action: t('En handlingsplan för 30, 60 och 90 dagar', 'A 30, 60 and 90 day plan for quantum readiness'),
  tls: t('Förstå TLS 1.3, hybridnyckelutbyte och certifikat', 'Understand TLS 1.3, hybrid key exchange and certificates'),
  inventory: t('Läs en kryptoinventering med CycloneDX CBOM', 'Read a cryptographic inventory with CycloneDX CBOM'),
  repeat: t('Gör ett omtest med jämförbara mätningar', 'Repeat a check and compare the evidence')
 }
 const subject = search[id] ?? title
 const seoTitle = subject.includes('QReady') ? subject : subject + ' | QReady'
 return {title,desc,seoTitle}
}
export const brand=(lang:Lang)=>`<a class="brand" href="${url(lang,'home')}">${brandMark}QReady</a>`
function header(lang:Lang,id:Page){
 const {t,n}=ui(lang)
 const langs=(['sv','en'] as const).map(l=>{
 const text=l==='sv'?'Svenska':'English'
 return lang===l?`<span lang="${l}" aria-current="true" tabindex="-1">${text}</span>`:`<a data-lang="${l}" lang="${l}" hreflang="${l}" href="${url(l,id)}">${text}</a>`
 }).join('<span class="slash" aria-hidden="true">/</span>')
 return `<a class="skip" href="#main">${t('Till innehållet','Skip to content')}</a><header><div class="wrap head">${brand(lang)}
 <nav aria-label="${t('Huvudmeny','Main menu')}" id="nav">${nav.map(p=>`<a href="${url(lang,p)}" ${p===id?'aria-current="page"':parentPage(id)===p?'class="sub"':''}>${n[p]}</a>`).join('')}</nav>
 <div class="switch">${icon('Globe',17)}${langs}</div>
 ${button('theme',`<span class="day">${icon('Moon',19)}</span><span class="night">${icon('Sun',19)}</span>`,'circle js theme',`aria-label="${t('Växla ljust och mörkt läge','Toggle dark mode')}"`)}
 ${button('nav',icon('Menu',22),'circle js navbtn',`aria-controls="nav" aria-expanded="false" aria-label="${t('Meny','Menu')}"`)}</div></header>`
}
function footer(lang:Lang){
 const {t,link}=ui(lang)
 const group=(title:string,pages:Page[])=>`<div><b>${title}</b>${pages.map(p=>link(p)).join('')}</div>`
 return `<footer><div class="wrap"><div class="footer"> <div>${brand(lang)}<p>${stamp(t)}</p><small>${t('Förhandsversion','Preview')} · v${toolVersion}</small></div>
 ${group(t('Utforska','Explore'),['qday','checks','dkim','report','tools','guides'])}
 ${group(t('Underlag','Reference'),['statistics','method','sources','changes','privacy','licence'])}
 <div><b>QReady</b>${link('about')}${link('help')}${link('contribute')}<a href="${base}">${t('Välj språk','Choose language')}</a><a href="${github}">GitHub ${icon('ArrowUpRight',15)}</a></div>
 </div></div></footer>`
}
function inside(lang:Lang,id:Page){
 const {t,link,n}=ui(lang)
 if(id==='home')return '<div id="exercise">'+renderExercise(lang,id,empty())+'</div><div id="beyond">'+home(lang)+'</div>'
 const {title,desc}=meta(lang,id)
 const p=parentPage(id)
 const parts=trail(lang,id)
 const crumb=`<div class="crumb" role="navigation" aria-label="${t('Brödsmulor','Breadcrumb')}">${parts.map((step,i)=>i===parts.length-1?`<span aria-current="page">${step.name}</span>`:`<a href="${step.path}">${step.name}</a>`).join(icon('ChevronRight',15))}</div>`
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
 body+=`<div class="warning no-script">${t('Du kan läsa guiderna utan JavaScript. Aktivera JavaScript för att använda de interaktiva funktionerna.','You can read the guides without JavaScript. Enable JavaScript for interactive features.')} ${link('guides')}</div><div id="exercise">${renderExercise(lang,id,empty())}</div>`
 if(isCheck(id))body+=checkNotes(lang,id)
 }
 return `<div class="wrap inner">${crumb}${lead}${body}</div>${id==='start'?pathways(lang):''}`
}
export function shell(lang:Lang,id:Page){
 return `<div id="shell">${header(lang,id)}<main id="main" tabindex="-1">${inside(lang,id)}</main>${footer(lang)}</div>`
}
export function portal(missing=false){
 return `<div class="wrap portal">${brand('sv')}<main class="split"><div><div class="over" lang="en">${missing?'404':'Quantum readiness'}</div><h1>${missing?'Sidan saknas':'Hur redo är ni för <em>kvantdatorer?</em>'}</h1>${missing?'':'<p class="lead">Testa TLS och lär dig hur postkvantkryptografi skyddar dina uppgifter.</p>'}<p class="lead" lang="en">${missing?'Page not found. Choose your language to go home.':'Check your TLS connection and learn how post-quantum cryptography protects your data.'}</p><div class="actions"><a class="btn primary" href="${url('sv','home')}">Svenska ${icon('ArrowRight')}</a><a class="btn secondary" href="${url('en','home')}" lang="en">English ${icon('ArrowRight')}</a></div></div>${artwork()}</main><small>${stamp(ui('sv').t)}</small></div>`
}
