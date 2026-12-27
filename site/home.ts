import {miniStats} from './content/statistics'
import {type Lang,ui,icon,card,base,button,source,systems} from './shared'
import {demo,toolVersion} from '../core/model'
import {reportList} from './report'

export function artwork(){
 const sizes='(max-width: 760px) 86vw, (max-width: 1320px) 50vw, 680px'
 const set=(theme:string)=>[448,640,1120].map(w=>base+'assets/quantum-'+theme+(w===1120?'':'-'+w)+'.webp '+w+'w').join(', ')
 return `<picture class="art" aria-hidden="true"><source media="(prefers-color-scheme: dark)" sizes="${sizes}" srcset="${set('night')}"><img src="${base}assets/quantum-day.webp" srcset="${set('day')}" sizes="${sizes}" width="1120" height="936" alt="" fetchpriority="high"></picture>`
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
 return t('Q-day är den dag då en kvantdator skulle kunna göra vanliga kryptografiska metoder som RSA osäkra. Ingen vet när det kan ske.','Q-day is the hypothetical point when a quantum computer could put common cryptographic methods such as RSA at risk. The date is unknown.')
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
 const {t,link}=ui(lang)
 const option=(id:string,label:string)=>button(id,`<span class="case-pick" aria-hidden="true"></span>${label}`,'btn secondary',`aria-pressed="false" aria-controls="${id}"`)
 return `<section class="case" aria-labelledby="case-title">
 <span class="case-label">${icon('FileLock2',18)}${t('Kort övning','Quick exercise')}</span>
 <div class="case-story"><h3 id="case-title">${t('Ett avtal ska vara hemligt i tio år','A contract must stay private for ten years')}</h3>
 <p>${t('Om någon sparar den krypterade trafiken i dag kan avtalet gå att läsa i framtiden.','Someone who saves the encrypted traffic today could read the contract years from now.')}</p></div>
 <div class="case-question js" role="group" aria-labelledby="case-question">
 <h3 id="case-question">${t('När bör ni se över skyddet?','When should you review its protection?')}</h3>
 <div class="case-choices">${option('today',t('Börja i dag','Start today'))}${option('wait',t('Vänta på Q-day','Wait for Q-day'))}</div></div>
 <div class="case-answer" aria-live="polite">
 <p id="today" hidden>${icon('CircleCheck',20)}<span><b>${t('Precis.','Exactly.')}</b> ${t('Ta reda på hur avtalet överförs och var det sparas. Fråga sedan vem som ansvarar för skyddet.','Find out how the contract is transmitted and stored. Then ask who is responsible for protecting it.')}</span></p>
 <p id="wait" hidden>${icon('Lightbulb',20)}<span><b>${t('Då kan det vara för sent.','That could be too late.')}</b> ${t('En kopia kan redan ha sparats. Börja med att kartlägga hur ni skickar och lagrar avtalet.','A copy may already exist. Start by mapping how you send and store the contract.')}</span></p>
 </div>
 ${link('p2',t('Öva på fler exempel','Try more examples')+icon('ArrowRight',17),'textlink case-more')}</section>`
}
export function platforms(lang:Lang){
 const {t,n,link}=ui(lang)
 return `<div class="grid trio platforms">${systems.map((s,i)=>`<article class="panel" data-os="${s}"><div class="cardtop">${icon((['Monitor','SquareTerminal','Terminal'] as const)[i],28)}<small>v${toolVersion}</small></div><h3>${n[s]}</h3><p>${['Intel / Apple Silicon · sh','x64 · PowerShell 7','x64 / arm64 · sh'][i]}</p>${link(s,t('Hämta och verifiera','Download and verify')+icon('ArrowRight',17),'textlink')}</article>`).join('')}</div>`
}
export function home(lang:Lang){
 const {t,cta}=ui(lang)
 return `<div class="wrap quicktools">
 <div class="section-top"><h2>${t('Tekniska tester','Technical checks')}</h2>${cta('checks',t('Alla tester','All checks'),'plain')}</div>
 <div class="grid trio">
 ${card(lang,'t1','FileCheck2',t('Certifikatanalys','Certificate analysis'),t('Läs en PEM- eller DER-fil. Granska nyckel, signatur, giltighet och X.509-tillägg.','Read PEM or DER. Inspect key, signature, validity and X.509 extensions.'),'X.509 · PEM / DER')}
 ${card(lang,'t3','Network',t('Läs en TLS-rapport','Read a TLS report'),t('Öppna en mätning eller prova ett exempel. Se vald grupp, certifikatkedja och anslutningstider.','Open a measurement or try a sample. See the negotiated group, certificate chain and connection times.'),'TLS 1.2 / 1.3','blue')}
 ${card(lang,'t4','GitCompareArrows',t('Jämför rapporter','Compare reports'),t('Följ ett byte över tid. Hitta ändringar, saknade kontroller och nya beroenden.','Follow a migration over time. Find changes, missing checks and new dependencies.'),'QReady JSON','purple')}
 </div></div>
 <section class="band"><div class="wrap block split"><div><span class="over">${t('Exempelrapport','Example report')}</span><h2>${t('Hybridnyckelutbyte. Klassisk signatur.','Hybrid key agreement. Traditional signature.')}</h2><p>${t('Nyckelutbytet hjälper till att skydda överföringen. Signaturen hör till certifikatet. Följ ett fiktivt avtal och se varför arkivet och en äldre koppling återstår att kontrollera.','Key agreement helps protect the transfer. The signature belongs to the certificate. Follow a fictional contract and see why the archive and a legacy integration still need checking.')}</p>${cta('report',t('Öppna hela rapporten','Open full report'))}</div><div class="panel">${reportList(lang,demo(),true)}</div></div></section>
 ${miniStats(lang)}
 ${pathways(lang)}
 <section class="band"><div class="wrap block"><div class="split"><div><span class="over">${t('Vad händer nu?','What’s happening now?')}</span><h2>${t('Vad är Q-day?','What is Q-day?')}</h2><p>${qdayText(lang)}</p>${cta('qday',t('Läs om Q-day','Learn about Q-day'),'plain')}</div>${timeline(lang)}</div>${shortCase(lang)}</div></section>
 <section class="wrap block"><div class="section-top"><h2>${t('Kör lokalt','Run locally')}</h2>${cta('tools',t('Alla verktyg','All tools'),'plain')}</div>${platforms(lang)}</section>`
}
