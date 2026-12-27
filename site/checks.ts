import configuration from './service.json'
import {emptyDkim} from './assets/dkim'
import {dkimView} from './dkim'
import type {BrowserResult} from './browser'
import {domainIntro,hostedStatus} from './domain'
import {type T,type Lang,type Page,type Check,type Icon,checks,ui,icon,card,button,fold} from './shared'
import {type Task,type Report,type Answer,blank,plan,technicalPlan,demo} from '../core/model'
import {type Edits,field,reportView,supplier,planHTML,comparison} from './report'
import svQ from './content/sv/questions'
import enQ from './content/en/questions'
import svTasks from './content/sv/tasks'
import enTasks from './content/en/tasks'
import {escapeHTML as e} from '../core/export'

export const descriptions=(t:T):Record<Check,[Icon,string,string,string]>=>({
 p1:['ClipboardList','3 min',t('Tänk på en enda tjänst, exempelvis ett avtalssystem. Sex frågor ger er högst tre prioriterade uppgifter.','Think of one service, such as a contract system. Six questions lead to up to three priority tasks.'),t('Svaren är en självskattning. Du kan alltid välja ”Vet inte”.','These are self-reported answers. You can always choose “I don’t know”.')],
 p2:['Clock3','3 min',t('Sortera fyra exempel efter behov av sekretess och äkthet.','Sort four examples by confidentiality and authenticity needs.'),t('Här övar du på fiktiva fall. Era egna krav kan se annorlunda ut.','Practise with fictional cases. Your own needs may differ.')],
 p3:['MessageSquareText','5 min',t('Jämför tre fiktiva svar. Se vad som saknas och skriv en fråga till leverantören.','Compare three fictional replies. Spot missing details and prepare a question.'),t('Ett leverantörssvar behöver kontrolleras mot er egen version.','Check supplier claims against the version you use.')],
 p4:['Workflow','10 min',t('Ett avtal löper snart ut. Webbversionen fungerar men en äldre integration är oprövad. Gör ett pilotval och spara en checklista.','A contract is up for renewal. The web version works but a legacy integration is untested. Choose a rollout strategy and save a checklist.'),t('Använd fiktiva data. Inga system ändras.','Use fictional data. No systems will be changed.')],
 t1:['FileCheck2','1 min',t('Läs en publik X.509-fil i PEM eller DER. Se nyckeltyp, signatur och giltighetstid.','Read a public X.509 file in PEM or DER. See key type, signature and validity.'),t('Ett certifikat, högst 64 KiB. Välj aldrig en privat nyckel. Vi provar varken tillit eller anslutning.','One certificate, up to 64 KiB. Never select a private key. Trust and connections are outside this check.')],
 t2:['Layers3','2 min',t('Öppna QReady JSON eller CycloneDX 1.6 CBOM. Se komponenter och hur deras användning har dokumenterats.','Open QReady JSON or CycloneDX 1.6 CBOM. See components and how their use is documented.'),t('Högst 5 MiB. En listad komponent visar inte att den används.','Up to 5 MiB. A listed component does not establish actual use.')],
 t3:['Network','2 min',t('Läs en lokal QReady-rapport från en TLS-anslutning. Skilj nyckelutbyte från signatur.','Read a local QReady TLS report. Distinguish key agreement from the certificate signature.'),t('JSON, högst 5 MiB. Här visas en tidigare mätning. Ingen anslutning görs.','JSON up to 5 MiB. This displays a previous observation. No connection is made.')],
 t4:['GitCompareArrows','3 min',t('Jämför två QReady-rapporter för samma tillgång. Se ändringar och vad som inte testats igen.','Compare two QReady reports for the same asset. See changes and missed retests.'),t('Två JSON-filer, högst 5 MiB per fil. Samma identifierare måste avse samma tillgång.','Two JSON files, up to 5 MiB each. Matching IDs must refer to the same asset.')]
})
export const privacyLine=(t:T)=>`<span class="time">${icon('LockKeyhole',16)}${t('Allt behandlas på din enhet','Processed on your device')}</span>`
export function catalogue(lang:Lang){
 const {t,n,link}=ui(lang)
 const list=descriptions(t)
 const hosted=!!configuration.endpoint
 const online=hosted?t('GitHub-inloggning · 5 tester på 7 dygn','GitHub sign-in · 5 tests in 7 days'):t('Lokal klient','Local client')
 const group=(start:number)=>checks.slice(start,start+4).map(id=>{
  const [i,min,desc,limit]=list[id]
  return card(lang,id,i,n[id],desc+' '+limit,min+' · '+id.toUpperCase(),start?'blue':'')
 }).join('')
 return `<h2>${t('TLS och e-post','TLS and email')}</h2>
 <div class="grid trio">
 ${card(lang,'home','Globe',t('Testa en domän','Test a domain'),hosted
 ?t('Gör ett grundtest med en TLS-anslutning. Verifiera domänen med DNS om du vill prova fler profiler.','Run a basic check with one TLS connection. Verify the hostname through DNS to try more profiles.')
 :t('Gör en TLS-anslutning till en domän som du har tillstånd att testa.','Make one TLS connection to a domain you are authorised to test.'),online,'','',hosted?'UserRound':'Terminal')}
 ${card(lang,'home','Monitor',t('Testa webbläsaren','Test your browser'),hosted
 ?t('Se vilken TLS-version och vilket nyckelutbyte din anslutning till QReady använder.','See which TLS version and key exchange your connection to QReady uses.')
 :t('Se vilka TLS-grupper webbläsaren erbjuder lokalt eller följ länken till onlinetestet.','See which TLS groups the browser offers locally or follow the link to the online check.'),t('Utan konto','No account needed'),'blue','#browser','ShieldCheck')}
 ${card(lang,'dkim','KeyRound',n.dkim,t('Läs en offentlig TXT-post i webbläsaren eller slå upp en DKIM-nyckel i DNS med den lokala klienten.','Read a public TXT record in the browser or look up a DKIM key in DNS with the local client.'),'1 min · DKIM','purple')}
 </div>
 <h2>${t('Praktiska övningar','Practical exercises')}</h2>
 <p class="catalogue-note">${t('Använd ett fiktivt avtal eller tänk på en egen tjänst. Dina svar stannar i fliken.','Use a fictional contract or think of your own service. Your answers stay in this tab.')}</p>
 <div class="grid duo">${group(0)}</div>
 <h2>${t('Granska filer i webbläsaren','Inspect files in your browser')}</h2>
 <p class="catalogue-note">${t('Välj en fil eller prova med exempeldata. Filerna läses på din enhet.','Choose a file or try a sample. Files are read on your device.')} ${link('privacy')}</p>
 <div class="grid duo">${group(4)}</div>`
}
export function empty(){
 return {dkim:emptyDkim(),browserView:false,mode:'basic' as 'basic'|'advanced',browserResult:undefined as BrowserResult|undefined,session:'',sessionUntil:0,verifiedUntil:0,checkURL:'',verifyURL:'',remaining:0,resetAt:0,host:'',authorized:false,record:'',recordExpires:0,challenge:'',expires:0,quick:blank(),step:0,done:false,answers:[] as number[],flags:[] as number[],edits:{} as Edits,day:new Date().toISOString().slice(0,10),report:undefined as Report|undefined,previous:undefined as Report|undefined,issue:'',reading:false,skipped:false,custom:false,info:''}
}
export type State=ReturnType<typeof empty>
export function activeTasks(id:Page,s:State):Task[]{
 if(id==='p1')return plan(s.quick)
 if(id==='p4')return ['pilot','review','repeat']
 if(id==='action'||id==='report')return technicalPlan(demo())
 if(s.report)return technicalPlan(s.report)
 return []
}
export function activeReport(id:Page,s:State){return id==='report'||id==='action'?demo():s.report}
function controls(lang:Lang,id:Page){
 const {t}=ui(lang)
 return `<div class="tools-bar"><div class="facts">${checks.includes(id as Check)?`<span>${icon('Clock3',17)}${descriptions(t)[id as Check][1]}</span>`:''}${privacyLine(t)}</div>
 <div class="actions">${button('reset',icon('RotateCcw',16)+t('Rensa','Clear'),'btn small plain')}${button('cancel',icon('X',17)+t('Avbryt','Cancel'),'btn small plain')}</div></div>`
}
function picked(action:string,label:string,selected:boolean){
 return button(action,`<span class="selector">${selected?icon('Check',14):''}</span><span>${label}</span>`,'choice',`aria-pressed="${selected}"`)
}
const progress=(t:T,i:number,total:number)=>`<div class="progress"><b>${t('Fråga','Question')} ${i+1} ${t('av','of')} ${total}</b><progress value="${i+1}" max="${total}"></progress></div>`
function pager(t:T,s:State,canGo:boolean,finish=false,skip=true){
 return `<div class="pager">${s.step?button('back',icon('ArrowLeft',17)+t('Tillbaka','Back'),'btn plain small'):'<span></span>'}
 ${skip?button('skip',t('Hoppa över','Skip'),'btn plain small'):''}
 ${button('next',(finish?t('Visa min plan','See my plan'):t('Nästa','Next'))+icon('ArrowRight',18),'btn primary',canGo?'':'disabled')}</div>`
}
const labels=(t:T)=>({yes:t('Ja','Yes'),no:t('Nej','No'),unknown:t('Vet inte','I don’t know'),skip:t('Obesvarad','Unanswered'),internal:t('Ej relevant – egen drift','Not applicable – run in-house')})
const periods=(t:T)=>({brief:t('Under 1 år','Under 1 year'),medium:t('1–9 år','1–9 years'),long:t('10 år eller mer','10 years or more')})
function p1(lang:Lang,s:State){
 const {t,link}=ui(lang)
 const i=s.step,q=s.quick,selected=q.answers[i]
 const questions=lang==='sv'?svQ:enQ
 const [title,why,example,next]=questions[i]
 if(s.done){
 const task=plan(q)[0],first=(lang==='sv'?svTasks:enTasks)[task]
 const open=q.answers.filter(a=>a==='skip'||a==='unknown').length
 const need=q.answers[4]!=='yes'&&q.answers[4]!=='internal'
 return `<div class="panel result"><span class="over">${t('Första uppgiften','First task')}</span><h2>${first[0]}</h2><p class="lead">${first[3]}</p><p>${first[2]}</p>
 ${need&&task!=='supplier'?`<p><b>${t('Till leverantören','For your supplier')}</b> · ${questions[4][3]}</p>`:''}
 ${q.answers[4]==='internal'&&task!=='internal'?`<p>${(lang==='sv'?svTasks:enTasks).internal[3]}</p>`:''}
 <p>${t('Självskattning','Self-assessment')} · ${open} ${t('okända eller obesvarade frågor. Ingen teknisk kontroll har gjorts.','unknown or unanswered questions. No technical check was performed.')}</p>
 ${fold(t('Granska och ändra svar','Review and edit answers'),questions.map(([question,,,hint],k)=>`<article class="answer"><b>${k+1}. ${question}</b><p>${labels(t)[q.answers[k]!] } ${k===1&&q.period?'· '+periods(t)[q.period]:''}</p>${q.answers[k]==='yes'?'':`<p>${q.answers[k]==='internal'?(lang==='sv'?svTasks:enTasks).internal[3]:hint}</p>`}${button('edit-'+k,t('Ändra svar','Change answer'),'btn plain small')}</article>`).join(''))}
 </div>${need?`<div class="template-box">${fold(t('Öppna leverantörsmallen','Open the supplier template'),supplier(lang,s.edits))}</div>`:''}
 ${planSection(lang,'p1',s)}
 <p>${link('p3',t('Öva på ett leverantörssvar','Practise reviewing a reply'))}</p>`
 }
 const follow=i===1&&selected==='yes'
 const feedback=selected==='yes'?t('Noterat som egen uppgift. Spara gärna underlaget för uppföljning.','Recorded as self-reported. Keep the evidence for follow-up.'):selected==='internal'?(lang==='sv'?svTasks:enTasks).internal[3]:next
 return `<div class="question-grid"><section class="panel question">${progress(t,i,6)}
 <h2 tabindex="-1" data-focus>${title}</h2><div class="choices">${(['yes','no','unknown',...(i===4?['internal']:[])] as Answer[]).map(k=>picked('answer-'+k,labels(t)[k],selected===k)).join('')}</div>
 ${follow?`<h3>${t('Hur länge?','How long?')}</h3><div class="choices">${Object.entries(periods(t)).map(([k,v])=>picked('period-'+k,v,q.period===k)).join('')}</div>`:''}
 <div role="status">${selected&&selected!=='skip'?`<p class="feedback">${feedback}</p>`:''}</div>${pager(t,s,!!selected&&(!follow||!!q.period),i===5)}</section>
 <aside class="notice"><div class="eyeline">${icon('Lightbulb')}${t('Varför frågar vi?','Why do we ask?')}</div><p>${why}</p><h3>${t('Exempel','Example')}</h3><p>${example}</p>${i===4?`<small>${t('Egen drift betyder att ni själva ansvarar för tjänsten.','In-house means you run the service yourselves.')}</small>`:''}</aside></div>`
}
export function planSection(lang:Lang,id:Page,s:State){
 const {t}=ui(lang)
 return `<section class="panel plan">${planHTML(lang,activeTasks(id,s),s.edits,s.day)}
 <div class="actions">${button('export',icon('Download',18)+t('Spara plan','Save plan'),'btn primary')}${button('pdf',icon('FileText',18)+t('PDF-rapport','PDF report'))}${button('print',icon('Printer',18)+t('Skriv ut','Print'))}</div>
 <p class="muted">${t('Du förhandsgranskar filen innan du sparar. Resultatet är ett planeringsstöd och ger ingen certifiering.','Preview the file before saving. This is planning guidance and provides no certification.')}</p></section>`
}
export function renderExercise(lang:Lang,id:Page,s:State){
 const {t,cta}=ui(lang)
 if(id==='dkim')return dkimView(lang,s)
 const start=controls(lang,id)
 if(id==='home')return s.report?`<div class="wrap inner live"><div class="live-head"><h1 data-focus tabindex="-1">${e(s.host)}</h1><div class="actions">${button('reset',icon('RotateCcw',17)+t('Nytt test','New test'),'btn secondary small')}${button('pdf',icon('Download',18)+t('Hämta PDF','Get PDF'),'btn primary small')}</div></div>${hostedStatus(lang,s)}${reportView(lang,s.report)}${planSection(lang,id,s)}</div>`:domainIntro(lang,s)
 if(id==='p1')return start+p1(lang,s)
 if(id==='report')return start+reportView(lang,demo())+planSection(lang,id,s)+fold(t('Fråga om arkivet och integrationen','Ask about the archive and integration'),supplier(lang,s.edits))+`<div class="actions">${cta('t2',t('Öppna egen rapport','Open your own report'),'secondary')}${cta('t4',undefined,'plain')}</div>`
 if(id==='ask')return start+supplier(lang,s.edits)
 if(id==='map')return start+worksheet(lang,id,s)
 if(id==='action')return start+planSection(lang,id,s)
 if(id==='p2'||id==='p3'||id==='p4')return start+practice(lang,id,s)
 return start+technical(lang,id as Check,s)
}
export function worksheetRows(lang:Lang,id:Page,s:State){
 const {t}=ui(lang)
 const fields=id==='p4'?[t('Beroende','Dependency'),t('Pilotgrupp','Pilot group'),t('Ansvarig roll','Responsible role'),t('Godkänt när','Acceptance criteria'),t('Avbryt om','Stop if'),t('Återgång','Rollback'),t('Omtest','Retest')]:[t('Tillgång','Asset'),t('Ägare','Owner'),t('Skyddstid','Protection period'),t('System','System'),t('Leverantör','Supplier'),t('Källa','Source'),t('Uppföljning','Follow-up')]
 const defaults=id==='p4'?[t('Äldre integration','Legacy integration'),t('Två testkonton','Two test accounts'),t('Systemägare','Service owner'),t('Ett fiktivt avtal kan signeras och hämtas ur arkivet.','A fictional contract can be signed and retrieved from the archive.'),t('En äldre klient tappar åtkomst.','A legacy client loses access.'),t('Återställ tidigare version i testmiljön.','Restore the previous test version.'),t('Kör hela flödet på båda klienterna igen.','Repeat the entire flow on both clients.')]:[]
 return fields.map((f,i)=>[f,s.edits['sheet'+i]??defaults[i]??''])
}
function worksheet(lang:Lang,id:Page,s:State){
 const {t}=ui(lang)
 return `<div class="panel"><h2>${id==='p4'?t('Pilotchecklista','Pilot checklist'):t('Inventeringsmall','Inventory template')}</h2><p>${t('Använd roller och påhittade namn. Skriv inga hemligheter.','Use roles and fictional labels. Keep secrets out.')}</p><div class="field-grid">${worksheetRows(lang,id,s).map(([label,v],i)=>field(label,'sheet'+i,v,id==='p4'&&i>=3?'textarea':'text')).join('')}</div>
 <div class="actions">${button('sheet',icon('Download')+t('Spara CSV','Save CSV'),'btn primary')}${button('print',icon('Printer')+t('Skriv ut','Print'))}</div></div>`
}
function practice(lang:Lang,id:'p2'|'p3'|'p4',s:State){
 const {t,cta}=ui(lang),i=s.step
 const opt=s.answers[i]
 const p2=id==='p2',p3=id==='p3'
 const exercise=[
 [t('En publicerad matsedel','A published menu'),t('Matsedeln är redan offentlig. Se till att rätt version går att nå när den behövs.','The menu is public. Make sure the right version is available when needed.')],
 [t('Ett hemligt tioårsavtal','A confidential ten-year contract'),t('Prioritera lång sekretess. Avtalet kan också behöva en verifierbar underskrift.','Prioritise long-term confidentiality. You may also need to verify who signed it.')],
 [t('En offentlig prislista','A public price list'),t('Priserna är offentliga. Aktuella och korrekta uppgifter är viktiga.','Prices are public. Keep them up to date and accurate.')],
 [t('En signerad programuppdatering','A signed software update'),t('Användaren behöver kunna kontrollera utgivare och äkthet även för en offentlig fil.','Users need to verify the publisher and authenticity even for a public download.')]
 ]
 if(p2&&s.done)return `<div class="panel"><h2>${t('Avtalet behöver skyddas längst','The contract needs the longest protection')}</h2><p>${t('Sekretess och äkthet kan överlappa. En uppdatering kan vara offentlig samtidigt som signaturen är avgörande.','Confidentiality and authenticity can overlap. A public update may still depend on a trusted signature.')}</p>${exercise.map(([name,why],k)=>fold(name+(s.answers[k]===-1?' · '+t('Obesvarad','Unanswered'):''),why)).join('')}<div class="actions">${cta('p1')}${button('back',t('Tillbaka','Back'))}</div></div>`
 const title=p2?exercise[i][0]:p3?t('Vilket svar hjälper er mest?','Which reply is most useful?'):t('Hur går ni vidare inför förnyelsen?','What will you do before renewal?')
 const choices=p2?[t('Långvarig sekretess','Long-term confidentiality'),t('Kontroll av äkthet','Authenticity checks'),t('Främst tillgänglighet och aktualitet','Mainly availability and timeliness')]:p3?[t('A · Vi är redo.','A · We’re ready.'),t('B · Funktionen finns i vår senaste version.','B · The feature is in our latest release.'),t('C · I testversion X kan ni prova webbgränssnittet från 12 mars. Äldre klienter och arkivet omfattas ännu inte. Här finns testprotokoll och kontaktperson.','C · Test the web interface in version X from 12 March. Older clients and the archive are still excluded. Here are our test records and a contact.')]:[t('Inför den nya versionen för alla','Roll out to everyone'),t('Vänta utan att göra något','Wait and take no action'),t('Prova i en avgränsad pilot','Run a limited pilot')]
 const ideal=p2?[2,0,2,1][i]:2
 const feedback=p2?exercise[i][1]:p3?[t('Be om version, omfattning, kontakt och testdatum.','Ask for versions, scope, contact and a test date.'),t('Vilken version har ni? Be om bevis och en plan för beroendena.','Which version do you use? Ask for evidence and a dependency plan.'),t('C ger tid, avgränsning och underlag. Det är fortfarande en leverantörsuppgift.','C gives timing, scope and evidence. It remains a supplier claim.')][opt]:[t('Ett brett införande kan stoppa den äldre integrationen.','A broad rollout could interrupt the legacy integration.'),t('Då löper avtalet ut med samma osäkerhet.','That leaves the same uncertainty when the contract expires.'),t('Utse en ansvarig. Testa integrationen med fiktiva data, bestäm krav och öva återgång före ett bredare införande.','Assign an owner. Test the integration with fictional data, define acceptance criteria and rehearse rollback before a wider rollout.')][opt]
 const flags=[t('Stöd för vår version','Support for our version'),t('En plan för arkivet','An archive plan'),t('En kontaktperson','A contact')]
 return `<div class="panel question">${p2?progress(t,i,4):''}<h2 tabindex="-1" data-focus>${title}</h2>${p2?`<p>${t('Vilket behov är viktigast här?','What matters most in this case?')}</p>`:''}<div class="choices">${choices.map((s,k)=>picked('pick-'+k,s,opt===k)).join('')}</div>
 ${opt>=0?`<div class="feedback" role="status"><strong>${opt===ideal?t('Bra val.','Good choice.'):t('Tänk ett steg till.','Think again.')}</strong> ${feedback}</div>`:''}
 ${p2?pager(t,s,opt>=0):p3&&opt===2?`<h3>${t('Vad saknas i C? Markera alla som passar.','What’s missing from C? Select all that apply.')}</h3><div class="choices">${flags.map((x,k)=>picked('flag-'+k,x,s.flags.includes(k))).join('')}</div>${s.flags.length?`<p class="feedback">${s.flags.length===2&&!s.flags.includes(2)?t('Precis.','Correct.'):t('Kontakten finns redan.','A contact is already listed.')} ${t('Be om bekräftelse för er version och en plan för arkivet.','Ask for confirmation for your version and a plan for the archive.')}</p>`:''}`:''}
 </div>${p3?supplier(lang,s.edits):!p2&&opt===2?worksheet(lang,id,s):''}`
}
function technical(lang:Lang,id:Check,s:State){
 const {t,link}=ui(lang)
 const input=(i:number,label:string)=>`<label class="file"><b>${icon('FolderOpen')}${label}</b><input type="file" data-slot="${i}" accept="${id==='t1'?'.pem,.crt,.cer,.der':'.json,application/json'}"></label>`
 return `<div class="panel files"><div class="grid ${id==='t4'?'duo':''}">${input(0,id==='t4'?t('Tidigare rapport','Earlier report'):id==='t1'?t('Publikt certifikat','Public certificate'):t('Lokal rapport','Local report'))}${id==='t4'?input(1,t('Senare rapport','Later report')):''}</div>
 <div class="actions">${button('demo',icon('FlaskConical',18)+t('Prova exempel','Try example'),'btn primary')}${link('method',t('Format och exempelfiler','Formats and examples'),'textlink')}</div>
 <div aria-live="polite">${s.reading?`<p>${t('Läser lokalt…','Reading locally…')}</p>`:''}${s.issue?`<p role="alert" class="warning">${e(errorText(t,s.issue))}</p>`:''}${s.info?`<p>${e(s.info)}</p>`:''}
 ${id==='t4'&&!!s.report!==!!s.previous?`<p>${s.previous?t('Tidigare rapport inläst. Välj den senare.','Earlier report loaded. Select the later one.'):t('Senare rapport inläst. Välj den tidigare.','Later report loaded. Select the earlier one.')}</p>`:''}</div></div>
 <div id="technical-result">${s.report&&(id!=='t4'||s.previous)?(id==='t4'?comparison(lang,s.previous!,s.report):reportView(lang,s.report))+planSection(lang,id,s)+`<p>${link(id==='t4'?'repeat':id==='t2'?'inventory':'tls')}</p>`:''}</div>`
}
function errorText(t:T,key:string){
 const hints:Record<string,string>={size:t('Filen är för stor.','The file is too large.'),empty:t('Filen är tom.','The file is empty.'),version:t('Versionen stöds inte. Behåll originalet.','Unsupported version. Keep the original.'),limit:t('För många poster, för djup struktur eller för lång lästid.','Too many entries, too much nesting or a timeout.'),cert:t('Välj ett enda publikt X.509-certifikat i PEM eller DER.','Choose a single public X.509 certificate in PEM or DER.'),scope:t('Välj en rapport för en TLS-anslutning.','Choose a TLS connection report.'),order:t('Den senare mätningen är äldre. Byt plats på filerna.','The later measurement is older. Swap files.'),format:t('Välj en QReady-rapport i JSON-format eller prova exemplet.','Select a QReady JSON report or try the example.')}
 return t('Vi kan inte läsa filen. ','We couldn’t read this file. ')+(hints[key]||hints.format)+t(' Filens innehåll har inte skickats vidare.',' The contents stayed on your device.')
}
