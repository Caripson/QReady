import {guideSteps} from './guideSteps'
import type {Lang,Page} from '../shared'
import {ui,fold,icon,guidePages,card,source,host,url} from '../shared'
export type Guide=typeof guidePages[number]
type Entry=[number,string,string,string,string,string,Page]
export function guides(lang:Lang):Record<Guide,Entry>{
 const {t}=ui(lang)
 return {
 first:[5,t('Nybörjare','Beginners'),t('Du behöver inga filer eller tekniska förkunskaper.','You can start without files or a technical background.'),
 t('Börja med ett avtal som ska vara hemligt i tio år. Ta reda på vem som äger tjänsten och var avtalet tar vägen efter signering.','Start with a contract that must stay private for ten years. Find its service owner and follow the contract after signing.'),
 t('Systemägaren såg att Tjänst A skickade en kopia till ett äldre arkiv. Inköp fick i uppgift att boka ett test av överföringen med arkivleverantören.','The owner of Service A found that a copy went to a legacy archive. Procurement agreed to schedule a test of the transfer with the archive provider.'),
 t('Blanda inte ihop hur länge filen sparas med hur länge innehållet är känsligt.','Separate the time a file is kept from the time its content remains sensitive.'),'p1'],
 map:[8,t('Systemägare','Service owners'),t('En tjänst, ett informationsslag och en ansvarig roll.','One service, one information type and an owner role.'),
 t('Följ ett dokument från avsändare via signering till lagring. Ange en källa eller en lucka för varje system.','Follow a document from sender through signing to storage. Give a source or a gap for every system.'),
 t('Inköp ansvarar för Tjänst A. Avtalet ska vara hemligt i tio år. Testprotokollet täcker webben. Inköp ber Leverantör B redovisa överföringen till arkivet inom 30 dagar.','Procurement owns Service A. The contract must stay private for ten years. The test record covers the website. Procurement asks Supplier B for evidence about the archive transfer within 30 days.'),
 t('En produktlista missar ofta kopplingar till andra system. Ta med äldre integrationer.','A product list can miss connections to other systems. Include legacy integrations.'),'t2'],
 ask:[5,t('Inköp och tjänsteägare','Procurement and service owners'),t('En produktversion eller ett fiktivt exempel.','A product version or fictional example.'),
 t('Be om gränssnitt, datum, kvarstående beroenden och ett sätt att upprepa provet. Be om separata svar för nyckelutbyte och signaturer.','Ask for interfaces, dates, outstanding dependencies and a repeatable test. Request separate answers for key agreement and signatures.'),
 t('”Vi är redo” saknar avgränsning. ”Version X kan provas från 12 mars. Här är protokollet för webben. Arkivet återstår.” Nu kan ni boka ett webbtest och följa upp arkivet.','“We’re ready” lacks scope. “Try version X from 12 March. Here is the web test record. The archive is pending.” You can schedule a web test and follow up on the archive.'),
 t('Senaste versionen kan skilja sig från er egen. Kontrollera båda.','The latest version may differ from yours. Check both.'),'p3'],
 action:[10,t('Ledning och IT','Managers and IT'),t('Ett svar och ett uppföljningsmöte.','A response and a follow-up meeting.'),
 t('Fördela arbetet över 30, 60 och 90 dagar. Bestäm vem som gör vad och hur ni ska avgöra om ett byte fungerar.','Plan the next 30, 60 and 90 days. Decide who will do the work and how to tell whether a change works.'),
 t('Vid första mötet tog inköp på sig att fråga om arkivet. IT fick ansvar för pilotmiljön och systemägaren bokade ett omtest.','At the first meeting procurement agreed to ask about the archive. IT took the pilot environment and the owner booked a retest.'),
 t('Ett möte stänger ingen lucka utan en källa, en ägare och ett beslut.','Closing a gap requires evidence, an owner and a decision.'),'p4'],
 tls:[6,t('IT och utvecklare','IT and developers'),t('Den fiktiva anslutningen i rapporten räcker.','The sample connection in the report is enough.'),
 t('Lär dig läsa en TLS-rapport. Se hur samma anslutning kan ha ett nyckelutbyte med postkvantstöd och en klassisk signatur.','Learn to read a TLS report. See how one connection can use post-quantum key exchange and a traditional certificate signature.'),
 t('Tjänst A använder X25519MLKEM768 för anslutningen där kunden skickar sitt avtal. Certifikatet har en ECDSA-signatur. Vad säger de två uppgifterna om avtalet?','Service A used X25519MLKEM768 for the connection carrying a customer’s contract. Its certificate had an ECDSA signature. What do these two observations tell us about the contract?'),
 t('Webbanslutningen ger inget besked om ett internt arkiv eller en annan klient.','A web connection cannot describe an internal archive or a different client.'),'t3'],
 inventory:[7,t('IT och arkitekter','IT and architects'),t('En QReady-rapport eller CycloneDX 1.6 CBOM.','A QReady report or CycloneDX 1.6 CBOM.'),
 t('En CBOM är en lista över kryptografiska tillgångar. Granska användningsområde, beroenden och källa innan du drar slutsatser.','A CBOM lists cryptographic assets. Inspect the use, dependencies and source before drawing conclusions.'),
 t('Ett bibliotek listades för signering, men mätning saknades. Vi markerade användningen som ej verifierad och bad om ett daterat test.','A library was listed for signing, but no measurement existed. We left use unverified and requested a dated test.'),
 t('En export tappar observationer och kan röja interna namn. Granska filen och dela bara nödvändiga fält.','An export loses observations and may reveal internal names. Preview it and share only necessary fields.'),'t2'],
 repeat:[5,t('Systemägare och testledare','Service owners and test leads'),t('Två rapporter eller exempelparet.','Two reports or the sample pair.'),
 t('Behåll originalet. Använd samma pseudonym för samma tillgång och jämför tid, avgränsning, klient och regelversion.','Keep the original. Reuse the same alias for the same asset and compare time, scope, client and rule version.'),
 t('Den äldre integrationen fanns bara i den första rapporten. Den står därför som ej omtestad. Ägaren bokade ett nytt prov.','The legacy integration appeared only in the first report. It is marked not retested. The owner scheduled a new check.'),
 t('En saknad rad eller en ny regelversion får inte tolkas som en förbättring.','A missing row or a new rule version cannot establish improvement.'),'t4']
 }
}
export function guideLibrary(lang:Lang){
 const {t,n}=ui(lang),g=guides(lang)
 return `<h2>${t('Välj en uppgift','Choose a task')}</h2><div class="grid duo">${guidePages.map(id=>card(lang,id,'BookOpen',n[id],g[id][3],g[id][0]+' min · '+g[id][1])).join('')}${card(lang,'tools','Terminal',t('Kör lokalt','Run locally'),t('Läs om verifiering, testdata och felsökning för macOS, Windows och Linux.','Verification, samples and troubleshooting for macOS, Windows and Linux.'),'10 min · IT')}</div>`
}
export function guideArticle(lang:Lang,id:Guide){
 const {t,link,cta}=ui(lang)
 const [time,audience,need,,result,pitfall,next]=guides(lang)[id]
 const {steps,detail,heading}=guideSteps(lang,id)
 const form={map:t('Fyll i inventeringsmallen','Fill in the inventory template'),action:t('Redigera handlingsplanen','Edit the action plan'),ask:t('Öppna frågemallen','Open the question template')}
 const jump=id==='map'||id==='action'||id==='ask'?`<a class="textlink form-jump" href="#exercise">${form[id]}${icon('ArrowDown',16)}</a>`:''
 const sections=[
  ['steps',t('Så gör du','What to do')],
  ['example',t('Exempel','Example')],
  ['details',heading],
 ]
 if(id==='tls')sections.push(['modes',t('Välj testläge','Choose a test mode')],['browser-check',t('Webbläsartestet','Browser test')],['profiles',t('De sex profilerna','Six profiles')])
 if(id==='map'||id==='action'||id==='ask')sections.push(['exercise',form[id]])
 const outline=t('I den här guiden','In this guide')
 return `<div class="guide-layout"><div class="guide-index" role="navigation" aria-label="${outline}">
   <b>${outline}</b>${sections.map(([key,label])=>`<a href="#${key}">${label}</a>`).join('')}
 </div><article class="reading guide"><div class="facts"><span>${icon('Clock3')}${time} min</span><span>${icon('UserRound')}${audience}</span>${jump}</div><p>${need}</p>
 ${steps}
 <div class="guide-example" id="example"><h2>${t('Exempel','Example')}</h2><p>${result}</p></div>
 ${detail}
 ${fold(t('Vanligt misstag','Common mistake'),pitfall,true)}
 ${id==='tls'?`<h2 id="modes">${t('Grundtest eller fördjupat test?','Basic or advanced test?')}</h2>
 <p>${t('Välj Grundtest för att se vad standardklienten förhandlar på port 443. Det räcker med en publik domän och GitHub-inloggning. Fördjupat test kräver din behörighet och en tillfällig TXT-post under _qready för exakt det värdnamn som ska testas.','Choose Basic test to see what the default client negotiates on port 443. You only need a public domain and GitHub sign-in. Advanced testing requires your permission and a temporary TXT record at _qready below the exact hostname being checked.')}</p>
 <p>${t('Du har sju dygn på dig att lägga in posten. När QReady har verifierat den kan du ta bort den och göra om testet med samma konto under sju dygn. Båda lägena delar på fem tester under sju rullande dygn.','You have seven days to publish the record. Once QReady verifies it, you can remove it and retest with the same account for seven days. Both modes share five tests in seven rolling days.')}</p>
 <h2 id="browser-check">${t('Vad använder min webbläsare?','What does my browser use?')}</h2>
 <p>${t('Välj Webbläsare på startsidan och sedan Testa min webbläsare. Du behöver varken ladda ner klienten, logga in eller ange en domän. Testet visar vilket nyckelutbyte AWS CloudFront såg på anslutningen till QReady. Det påverkar inte kvoten för domäntester.','Select Browser on the home page and then Test my browser. There is no app to install, sign-in or domain to enter. The result shows the key agreement AWS CloudFront observed on the connection to QReady. It leaves your domain test quota unchanged.')}</p>
 <p>${t('En hybridgrupp som X25519MLKEM768 bekräftar postkvantstöd för det nyckelutbytet. Om X25519 valdes kan webbläsaren ändå ha erbjudit hybridgrupper. En proxy som avslutar TLS kan också påverka mätningen. Den lokala klienten kan separat visa de grupper webbläsaren erbjuder i ClientHello.','A hybrid group such as X25519MLKEM768 confirms post-quantum support for that exchange. A browser that negotiated X25519 may still have offered hybrid groups. A proxy that terminates TLS can also affect the result. The local app can separately show the groups your browser offers in ClientHello.')}</p>
 <p class="guide-links"><a href="${host}${url(lang,'home')}#browser" rel="noreferrer">${t('Testa webbläsaren online','Test your browser online')}</a>${source('viewerTLS',t('TLS-uppgifter från CloudFront','CloudFront TLS details'))}</p>
 <h2 id="profiles">${t('Så läser du de sex profilerna','How to read the six profiles')}</h2>
 <p>${t('Efter en godkänd standardanslutning testas tre hybridgrupper var för sig i TLS 1.3. Därefter provas TLS 1.3 med klassiska grupper och TLS 1.2. Resultaten gäller en adress och en tidpunkt. Ett TLS-larm visar att motparten avbröt förhandlingen. Vid timeout är stödet okänt.','After the default connection succeeds, three hybrid groups are each offered separately in TLS 1.3. Two further checks offer traditional groups in TLS 1.3 and TLS 1.2. Results apply to one address at one time. A TLS alert means the peer stopped the handshake. A timeout leaves support unknown.')}</p>
 <p>${t('Kontrollera sedan ordning och innehåll i certifikatkedjan. Den första giltighetstid som löper ut avser server- eller mellancertifikat. Ett eventuellt OCSP-svar kontrolleras lokalt. Ingen länk i certifikatet öppnas.','Next, review the order and contents of the certificate chain. First expiry covers the server and intermediate certificates. Any stapled OCSP response is checked locally. No certificate links are opened.')}</p>
 <p class="guide-links">${source('rfc10024','RFC 10024')}${source('tls13','RFC 9846')}${source('tlsNames','RFC 9525')}${source('ocsp','RFC 6960')}</p>
 <p>${link('home',t('Välj test på startsidan','Choose a test on the home page'))}</p>`:''}
 <div class="actions">${cta(next)}<button class="btn secondary js" data-action="print-page">${icon('Printer')}${t('Skriv ut','Print')}</button></div><p class="muted">${t('Granskad 27 december 2026','Reviewed 27 December 2026')} · ${link('method')} · ${link('sources')}</p></article></div>`
}
