import {type Lang,ui,icon,card,base,button,source,fold,systems,url} from './shared'
import {demo,toolVersion} from '../core/model'
import {reportList} from './report'

export function artwork(){
 return `<div class="art" aria-hidden="true"><img src="${base}assets/quantum-day.webp" width="1120" height="936" alt="" class="day" fetchpriority="high"><img src="${base}assets/quantum-night.webp" width="1120" height="936" alt="" class="night" loading="lazy"></div>`
}
export function pathways(lang:Lang){
 const {t}=ui(lang)
 return `<section class="wrap paths" id="start"><h2>${t('Var vill du börja?','Where would you like to start?')}</h2><div class="grid trio">
 ${card(lang,'qday','Compass',t('Jag är ny här','I’m new here'),t('Förstå Q-day med ett enkelt exempel. Inga förkunskaper behövs.','Understand Q-day with a simple example. No background knowledge needed.'),'90 '+t('sekunder','seconds'))}
 ${card(lang,'p1','Building2',t('Jag ansvarar för en verksamhet','I manage an organisation'),t('Tänk på en tjänst. Svara på sex frågor och få en prioriterad plan.','Think of one service. Answer six questions and get a prioritised plan.'),'3–5 min','blue')}
 ${card(lang,'t1','CodeXml',t('Jag arbetar med IT','I work in IT'),t('Granska ett certifikat, prova exempeldata eller kör verktyg lokalt.','Inspect a certificate, try sample data or run tools locally.'),'1–10 min','purple')}
 </div></section>`
}
export const qdayText=(lang:Lang)=>{
 const {t}=ui(lang)
 return t('Q-day är ett namn för den dag då en tillräckligt kraftfull kvantdator skulle kunna göra vissa av dagens vanliga sätt att skydda information osäkra. Ingen vet när det blir möjligt.','Q-day is the name for the point when a sufficiently powerful quantum computer could put some widely used ways of protecting information at risk. Nobody knows when that will happen.')
}
export function timeline(lang:Lang){
 const {t}=ui(lang)
 const items=[
 [t('13 augusti 2024','13 August 2024'),source('first','NIST'),t('De tre första standarderna för postkvantkryptografi blev klara.','The first three post-quantum cryptography standards were finalised.')],
 [t('Augusti 2026','August 2026'),source('rfc10024','IETF'),t('En standard för hybridnyckelutbyte i TLS 1.3 publicerades.','A standard for hybrid key agreement in TLS 1.3 was published.')],
 [t('3 december 2026','3 December 2026'),source('ncsc',t('Svenska NCSC','Sweden’s NCSC')),t('Svenska verksamheter uppmanades att öka takten i omställningen.','Swedish organisations were urged to accelerate the transition.')]
 ]
 return `<ol class="timeline">${items.map(([date,s,body])=>`<li><strong>${date}</strong> · ${s}<p>${body}</p></li>`).join('')}</ol>`
}
export function shortCase(lang:Lang){
 const {t,cta}=ui(lang)
 return `<div class="case"><div><h3>${t('Ett avtal ska vara hemligt i tio år','A contract must stay private for ten years')}</h3><p>${t('Någon skulle kunna spara krypterad trafik i dag och läsa den senare. När är det klokt att börja?','Someone could store encrypted traffic today and read it later. When should you start preparing?')}</p></div>
 <div><div class="actions">${button('today',t('Börja i dag','Start today'))}${button('wait',t('Vänta på Q-day','Wait for Q-day'))}</div>
 <div aria-live="polite"><p id="today" hidden>${t('Precis. Börja med att hitta avtalet och fråga vem som ansvarar för arkivet.','Exactly. Find the contract and ask who manages its archive.')}</p><p id="wait" hidden>${t('Då kan en kopia redan ha sparats. Att hitta alla system och testa byten tar tid.','A copy may already have been saved by then. Mapping systems and testing changes takes time.')}</p></div>
 ${cta('p2',t('Öva på fler exempel','Try more examples'),'plain')}</div></div>`
}
export function platforms(lang:Lang){
 const {t,n,link}=ui(lang)
 return `<div class="grid trio platforms">${systems.map((s,i)=>`<article class="panel" data-os="${s}"><div class="cardtop">${icon((['Monitor','SquareTerminal','Terminal'] as const)[i],28)}<small>v${toolVersion}</small></div><h3>${n[s]}</h3><p>${['Intel / Apple Silicon · sh','x64 · PowerShell 7','x64 / arm64 · sh'][i]}</p>${link(s,t('Guide och verifiering','Guide and verification')+icon('ArrowRight',17),'textlink')}</article>`).join('')}</div>`
}
export function home(lang:Lang){
 const {t,link,cta}=ui(lang)
 return `<section class="hero"><div class="wrap split hero-in">
 <div class="hero-copy"><div class="over">${t('Kvantberedskap','Quantum readiness')}</div>
 <h1>${t('Hur redo är ni för <em>kvantdatorer?</em>','How ready are you for <em>quantum computers?</em>')}</h1>
 <p class="lead">${t('Ta reda på vilken information ni behöver skydda länge och vad ni ska fråga era leverantörer. Få en första handlingsplan på några minuter.','Find out which information needs long-term protection and what to ask your suppliers. Get a first action plan in minutes.')}</p>
 <div class="actions">${cta('p1',t('Gör snabbtestet','Take the quick check'))}${link('report',icon('FileText',19)+t('Se ett exempel','See an example'),'btn secondary')}</div>
 <div class="facts"><span>${icon('Clock3',17)}${t('Cirka 3 min','About 3 min')}</span><span>${icon('LockKeyhole',16)}${t('Inget konto','No account')}</span><span>${icon('ShieldCheck',18)}${t('Svaren stannar här','Answers stay here')}</span></div>
 </div>${artwork()}</div></section>
 ${pathways(lang)}
 <section class="band"><div class="wrap block"><div class="split"><div><span class="over">${t('Vad händer nu?','What’s happening now?')}</span><h2>${t('Vad är Q-day?','What is Q-day?')}</h2><p>${qdayText(lang)}</p>${cta('qday',t('Läs om Q-day','Learn about Q-day'),'plain')}</div>${timeline(lang)}</div>${shortCase(lang)}</div></section>
 <section class="wrap block split"><div><span class="over">${t('Exempelrapport','Example report')}</span><h2>${t('Vad vet vi om Tjänst A?','What do we know about Service A?')}</h2><p>${t('Vi vet hur en webbanslutning såg ut vid testet. Vi saknar fortfarande underlag för arkivet och den äldre integrationen.','We observed one web connection during the check. We still need evidence for the archive and the legacy integration.')}</p><p>${t('Fråga leverantören vilka versioner som omfattas och när båda delarna kan testas.','Ask the supplier which versions are covered and when you can test both components.')}</p><div class="actions">${cta('report',t('Öppna rapporten','Open report'))}${link('t3',t('Tolka anslutningen','Read the connection'),'textlink')}</div></div>
 <div class="panel">${reportList(lang,demo(),true)}</div></section>
 <section class="band"><div class="wrap block"><div class="section-top"><div><span class="over">${t('Verktyg','Tools')}</span><h2>${t('Kör lokalt','Run locally')}</h2></div>${cta('tools',t('Alla verktyg','All tools'),'plain')}</div><p>${t('Välj en plattform för körinstruktioner och teststatus. Du kan alltid prova med fiktiva data i webbläsaren.','Choose a platform for instructions and test status. You can always try fictional data in your browser.')}</p>${platforms(lang)}</div></section>
 <section class="wrap block split"><div><h2>${t('Hjälp och nästa steg','Help and next steps')}</h2><p>${t('Sök i ordlistan, hitta en frågemall eller hjälp oss göra en förklaring tydligare.','Search the glossary, get a question template or help us improve an explanation.')}</p><div class="actions">${cta('help',t('Hitta hjälp','Find help'),'secondary')}${cta('contribute',t('Bidra till QReady','Contribute to QReady'),'plain')}</div></div>
 <div>${fold(t('Kan jag börja utan egna uppgifter?','Can I start without my own data?'),t('Ja. Använd Tjänst A och välj ”Vet inte” när du saknar svar. ','Yes. Use Service A and choose “I don’t know” if you are unsure. ')+link('p1'))}
 ${fold(t('Vad ska jag fråga leverantören?','What should I ask my supplier?'),t('Fråga vilka versioner ni kan testa och när. ','Ask which versions you can test and when. ')+link('ask',t('Öppna frågemallen','Open the template')))}
 ${fold(t('Får vi ett intyg?','Will we get a certificate?'),t('Nej. Resultatet visar var underlag finns och vad ni behöver följa upp. ','No. The result shows the evidence you have and what to follow up. ')+link('method'))}</div></section>`
}
