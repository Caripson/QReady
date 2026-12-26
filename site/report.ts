import {diagnostics} from './diagnostics'
import {type Assessment,type Report,type Task,type Source,type Reason,coverage,rulesVersion,technicalPlan,compare} from '../core/model'
import {escapeHTML as e} from '../core/export'
import {type Lang,type Icon,ui,icon,button,fold,type T,source,refs} from './shared'
import sv from './content/sv/tasks'
import en from './content/en/tasks'

export const statusNames=(t:T)=>({verified:t('Verifierat stöd','Verified support'),migrate:t('Migrationsbehov','Migration needed'),partial:t('Delvis','Partial'),unknown:t('Ej verifierat','Unverified'),na:t('Ej tillämpligt','Not applicable')})
const statusIcons:Record<string,Icon>={verified:'CircleCheck',migrate:'TriangleAlert',partial:'CircleDashed',unknown:'CircleHelp',na:'CircleMinus'}
export function statusLabel(t:T,a:Assessment){
 if(a.status==='migrate'&&a.use==='signature')return t('Klassisk signatur','Traditional signature')
 if(a.status==='migrate'&&a.use==='agreement')return t('Klassiskt nyckelutbyte','Traditional exchange')
 if(a.status==='verified'&&a.use==='agreement')return t('Postkvantstöd','Post-quantum support')
 if(a.status==='partial'&&['symmetric','hash'].includes(a.use))return t('Observerat','Observed')
 return statusNames(t)[a.status]
}
export function status(t:T,a:Assessment){
 const factual=a.status==='partial'||a.status==='migrate'&&a.use==='signature'
 return `<span class="status ${factual?'observed':a.status}">${icon(factual?'Info':statusIcons[a.status],16)}${statusLabel(t,a)}</span>`
}
const sourceName=(t:T,s:Source)=>({certificate:t('Publikt certifikat','Public certificate'),session:t('Observerad anslutning','Observed connection'),component:t('Listad komponent','Listed component'),configuration:t('Konfiguration','Configuration'),self:t('Självskattning','Self-assessment'),supplier:t('Leverantörsuppgift','Supplier claim'),unknown:t('Källa saknas','No source')})[s]
export const useName=(t:T,a:Assessment)=>({
 agreement:t('Nyckelutbyte','Key agreement'),signature:t('Digital signatur','Digital signature'),symmetric:t('Symmetrisk kryptering','Symmetric encryption'),hash:t('Hashfunktion','Hash function'),key:t('Publik nyckel','Public key'),storage:t('Lagring','Storage'),integration:t('Integration','Integration'),dependency:t('Beroende','Dependency')
})[a.use]
export function control(t:T,a:Assessment){
 const labels:Record<string,string>={'tls-group':t('Nyckelutbyte','Key agreement'),'tls-signature':t('Certifikatsignatur','Certificate signature'),archive:t('Arkiv','Archive'),legacy:t('Äldre integration','Legacy integration'),'cert-key':t('Publik nyckel','Public key'),'cert-signature':t('Utfärdarens signatur','Issuer signature'),'session-hash':t('Hashfunktion','Hash function'),'session-cipher':t('Symmetrisk kryptering','Symmetric encryption')}
 return Object.hasOwn(labels,a.control)?labels[a.control]:e(a.asset)+' · '+useName(t,a)+' · '+e(a.control)
}
export function reasonText(t:T,r:Reason){
 const messages:Record<Reason,string>={
 missing:t('Underlag saknas.','No evidence was supplied.'),unsupported:t('Ingen regel i den här versionen kan bedöma värdet för denna användning.','No rule covers this value for the stated use.'),stale:t('Observationen var äldre än 90 dagar vid bedömningen.','The observation was over 90 days old at assessment.'),future:t('Observationen är daterad efter bedömningen.','The observation is dated after the assessment.'),limited:t('En uppgift om stöd visar inte vad som användes.','An indication of support cannot establish actual use.'),timeout:t('Tidsgränsen nåddes.','The check timed out.'),invalid:t('Valideringen misslyckades.','Validation failed.'),failed:t('Anslutningen misslyckades.','The connection failed.'),outside:t('Utanför vald användning.','Outside the selected use.'),unmeasured:t('Klienten kunde inte läsa den förhandlade gruppen.','The client could not read the negotiated group.'),conflict:t('Källorna motsäger varandra.','Sources disagree.')
 }
 return messages[r]
}
export const dateText=(lang:Lang,str:string)=>new Intl.DateTimeFormat(lang==='sv'?'sv-SE':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(str))
export function finding(t:T,a:Assessment):string[]{
 const value=e(a.value)||t('Uppgift saknas','No data')
 if(a.status==='migrate'&&a.use==='signature')return [value,t('Utfärdaren signerade certifikatet med en klassisk algoritm. Nyckelutbytet i TLS bedöms separat.','The issuer used a traditional certificate signature. TLS key exchange is assessed separately.'),t('Signaturtypen avgör inte om certifikatet är giltigt eller behöver bytas nu.','The signature type alone does not determine certificate validity or require immediate replacement.'),t('Fråga utfärdaren om stöd för postkvantsignaturer inför en kommande förnyelse.','Ask the issuer about post-quantum signatures before a future renewal.'),t('Certifikatansvarig','Certificate owner')]
 const why=a.status==='migrate'?t('Planera ett byte av den klassiska metoden för detta användningsområde.','Plan a transition for this specific use of a traditional method.'):a.status==='verified'?
 (a.use==='signature'?t('Certifikatet visar en standardiserad postkvantsignatur.','The certificate records a standardised post-quantum signature.'):t('Den här sessionen använde ett hybridnyckelutbyte.','This session used hybrid key agreement.')):
 a.status==='partial'?t('Värdet gäller bara en del av anslutningen.','This value describes just one part of the connection.'):
 a.control==='archive'?t('Ett arkiv kan behöva skydda avtalet i tio år.','The archive may need to protect the contract for ten years.'):
 a.control==='legacy'?t('En äldre klient kan påverkas när ni byter version.','A legacy client may be affected by an upgrade.'):
 t('Vi behöver avgränsade belägg för att kunna bedöma användningen.','We need evidence for this specific use before drawing a conclusion.')
 const unknown=a.reason?reasonText(t,a.reason):a.use==='agreement'?t('Övriga anslutningar och signaturer är separata kontroller.','Other connections and signatures require separate checks.'):a.use==='signature'?t('Signaturen visar varken tillit eller förhandlat nyckelutbyte.','The signature alone cannot establish trust or negotiated key agreement.'):t('Nyckelhanteringen återstår att kontrollera.','Key management still needs to be checked.')
 const next=a.status==='na'?t('Dokumentera undantaget och ompröva vid ändring.','Document the exclusion and review after a change.'):a.status==='migrate'?t('Be om versionsstöd och boka en avgränsad pilot.','Request version coverage and schedule a small pilot.'):a.status==='verified'?t('Upprepa provet vid nästa versionsbyte.','Repeat after the next upgrade.'):a.control==='archive'||a.control==='legacy'?t('Be leverantören ange omfattning och testdatum för denna del.','Ask the supplier for coverage and a test date for this component.'):t('Kontrollera version och be om en aktuell observation från ansvarig.','Confirm the version and ask the owner for a current observation.')
 return [value,why,unknown,next,a.control==='archive'?t('Informationsägare','Information owner'):t('Systemägare','Service owner')]
}
function rows(items:string[][]){
 return `<dl>${items.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`
}
export function reportList(lang:Lang,r:Report,compact=false,offline=false){
 const {t}=ui(lang), c=coverage(r)
 const sorted=[...r.assessments].sort((a,b)=>Number(a.status==='unknown')-Number(b.status==='unknown'))
 return `<div class="coverage"><div><strong>${c.reviewed} ${t('av','of')} ${c.total}</strong><span>${t('kontroller bedömda','checks assessed')}</span></div><b>${c.remaining} ${t('återstår','remaining')}</b></div>${c.excluded?`<p>${t('Undantagna','Excluded')} · ${c.excluded}</p>`:''}
 ${sorted.map(a=>{
 const title=`<span class="finding"><b>${control(t,a)}</b>${offline?statusLabel(t,a):status(t,a)}</span>`
 if(compact)return title
 const [value,why,gap,next,role]=finding(t,a)
 const ref=Object.hasOwn(refs,a.reference)?a.reference as keyof typeof refs:'inventory'
 const body=rows([[t('Observation','Observation'),value],[t('Betydelse','Meaning'),why],[t('Osäkerhet','Uncertainty'),gap],[t('Nästa åtgärd','Next action'),next],[t('Uppföljning','Follow-up'),role+' · '+t('inom 30 dagar','within 30 days')],[t('Källa','Source'),sourceName(t,a.source)+' · '+e(a.observedAt)],[t('Avgränsning','Scope'),e(a.asset)+' · '+useName(t,a)+' · '+e(a.control)],[t('Regel','Rule'),e(a.rule)+' · '+e(r.rulesetVersion)+' · '+(offline?e(ref):source(ref,ref==='rfc10024'?'RFC 10024':ref==='inventory'?'NCCoE':ref.toUpperCase()))]])
 return offline?`<article><h3>${title}</h3>${body}</article>`:fold(title,body)
 }).join('')}`
}
export const fields=(t:T)=>[t('Uppgift','Task'),t('Ansvarig roll','Responsible role'),t('Varför','Reason'),t('Nästa steg','Next step'),t('Klart när','Done when'),t('Följ upp','Follow-up')]
export type Edits=Record<string,string>
export function planRows(lang:Lang,tasks:Task[],edits:Edits,day:string){
 return tasks.map((id,i)=>{
 const d=new Date(day)
 d.setUTCDate(d.getUTCDate()+30*(i+1))
 const data=[...(lang==='sv'?sv:en)[id],d.toISOString().slice(0,10)]
 return data.map((s,k)=>edits[id+'-'+k]??s)
 })
}
export function planHTML(lang:Lang,tasks:Task[],edits:Edits,day:string,html=false){
 const {t}=ui(lang)
 return `<div id="plan"><h2>${t('Handlingsplan','Action plan')}</h2><p>${t('Förslag för de närmaste 90 dagarna. Ändra text, roller och datum efter behov.','Suggestions for the next 90 days. Adjust text, roles and dates as needed.')}</p>
 ${planRows(lang,tasks,edits,day).map((row,i)=>{
 const title=`<span class="step-tag">${[0,31,61][i]}–${30*(i+1)} ${t('dagar','days')}</span> <b>${e(row[0])}</b>`
 if(html)return `<article><h3>${title}</h3>${rows(fields(t).map((k,j)=>[k,e(row[j])]))}</article>`
 return fold(title,`<div class="field-grid">${row.map((v,j)=>field(fields(t)[j],tasks[i]+'-'+j,v,[2,3,4].includes(j)?'textarea':j===5?'date':'text')).join('')}</div>`,i===0)
 }).join('')}</div>`
}
export function field(label:string,id:string,value:string,type='text'){
 const attr=`data-edit="${id}" autocomplete="off" spellcheck="false" maxlength="${id==='message'?4000:500}"`
 const input=type==='textarea'?`<textarea ${attr} rows="${id==='message'?8:3}">${e(value)}</textarea>`:`<input type="${type}" ${attr} value="${e(value)}">`
 return `<label class="field ${type}"><span>${label}</span>${input}<span class="print-value">${e(value)}</span></label>`
}
export function supplierText(lang:Lang,edits:Edits){
 const {t}=ui(lang)
 const message=t('Vi kartlägger hur vår tjänst kan övergå till postkvantkryptografi. Vilka produkter, versioner och gränssnitt omfattas? Vad används i dag och vad kräver en uppgradering? Beskriv nyckelutbyte och signaturer var för sig. Vilka äldre klienter och interna beroenden återstår? När kan vi prova, hur verifierar vi resultatet och vem kontaktar vi för uppföljning?','We are planning the transition of our service to post-quantum cryptography. Which products, versions and interfaces are covered? What is in use today and what requires an upgrade? Please cover key agreement and signatures separately. Which legacy clients and internal dependencies are still outstanding? When can we run a pilot, how can we verify the result and who will follow up?')
 return [[t('Fråga till leverantören','Question for your supplier'),'message',edits.message??message],...[t('Datum','Date'),t('Roll','Role'),t('Produktversion','Product version'),t('Underlag','Evidence'),t('Nästa kontakt','Next contact')].map((s,i)=>[s,'supplierField'+i,edits['supplierField'+i]??''])]
}
export function supplier(lang:Lang,edits:Edits){
 const {t}=ui(lang)
 return `<section class="panel template"><h2>${t('Frågemall','Supplier template')}</h2><p>${t('Redigera texten och använd fälten för uppföljning. Inget skickas automatiskt.','Edit the text and use the fields for follow-up. Nothing is sent automatically.')}</p><div class="field-grid">${supplierText(lang,edits).map(([label,id,value],i)=>field(label,id,value,i===0?'textarea':i===1?'date':'text')).join('')}</div>
 <div class="actions">${button('copy',icon('Copy',18)+t('Kopiera','Copy'))}${button('txt',icon('Download',18)+t('Spara text','Save text'))}${button('printTemplate',icon('Printer',18)+t('Skriv ut mall','Print template'))}</div><p role="status" id="copied"></p></section>`
}
export function reportHeader(lang:Lang,r:Report){
 const {t}=ui(lang)
 if(r.scope==='demo'&&r.observations.some(o=>o.control==='legacy'))return `<span class="over">${t('Fiktivt exempel · Tjänst A','Fictional example · Service A')}</span><h2>${t('Ett avtal, tio års skydd','One contract, ten years of protection')}</h2><p>${t('Vi har en ansvarig och vet hur en webbanslutning såg ut vid testet. Vi saknar fortfarande underlag för arkivet och den äldre integrationen.','We have an owner and observed one connection during the check. We still need evidence for the archive and the legacy integration.')}</p>`
 if(r.scope==='demo')return `<span class="over">${t('Fiktivt omtest · Tjänst A','Fictional retest · Service A')}</span><h2>${t('Ett nytt underlag','New evidence')}</h2><p>${t('Signaturen har ändrats. Arkivet saknar fortfarande underlag och integrationen har inte testats igen.','The signature changed. Evidence for storage is still missing, and the integration was not retested.')}</p>`
 return `<h2>${t('Sammanfattning','Summary')}</h2><p>${r.scope==='file'?t('Här visas certifikatets publika uppgifter. Tillit, återkallelse och förhandlat nyckelutbyte har inte kontrollerats.','Only public certificate details are shown. Trust, revocation and negotiated key agreement have not been checked.'):r.client.advanced?t('Bedömningen avser standardklientens anslutning. Övriga profiler visas separat i klientjämförelsen.','The assessment covers the default client connection. Additional profiles appear separately in the client comparison.'):r.scope==='tls'?t('Resultatet avser ett anslutningsförsök. Antalet bedömda kontroller visar hur mycket underlag som finns.','This report covers one connection attempt. The number of assessed checks measures evidence coverage.'):t('Listade komponenter visar vad inventeringen innehåller. Faktisk användning kräver separat underlag.','Listed components describe the inventory. Actual use requires separate evidence.')}</p>`
}
export function clientDetails(lang:Lang,r:Report){
 const {t}=ui(lang),c=r.client
 const data:string[][]=[]
 if(r.scope==='tls'||r.scope==='demo'){
  data.push([t('Klientens mätstöd','Client measurement'),c.group?t('Kan läsa grupp','Can read group'):t('Grupp kan inte mätas','Cannot measure group')],[t('Protokoll','Protocol'),e(c.protocol)||'—'],[t('Certifikatvalidering','Certificate validation'),c.validation==='valid'?t('Godkänd i den här sessionen','Valid in this session'):c.validation==='invalid'?t('Misslyckades','Failed'):t('Ej verifierat','Unverified')])
 }
 if(c.key)data.push([t('Nyckeltyp','Key type'),e(c.key)])
 if(c.signature)data.push([t('Utfärdarens signatur','Issuer signature'),e(c.signature)])
 if(c.notBefore&&c.notAfter){
 const when=Date.parse(r.assessedAt)
 data.push([t('Giltighetstid','Validity period'),e(c.notBefore)+' – '+e(c.notAfter)],
 [t('Vid bedömningen','At assessment'),when<Date.parse(c.notBefore)?t('Ännu inte giltigt','Not yet valid'):when>Date.parse(c.notAfter)?t('Utgånget','Expired'):t('Inom tidsintervallet','Within the validity period')])
 }
 return data.length?rows(data):''
}
export function reportView(lang:Lang,r:Report){
 const {t,link}=ui(lang)
 const first=(lang==='sv'?sv:en)[technicalPlan(r)[0]]
 return `${diagnostics(lang,r)}<div class="split report-grid"><div class="panel">${reportHeader(lang,r)}${reportList(lang,r)}<p class="muted">${t('Öppna en kontroll för källa, osäkerhet och nästa steg.','Expand a check for its source, limits and next step.')}</p>
 ${fold(t('Tekniskt underlag','Technical evidence'),clientDetails(lang,r)+rows([[t('Bedömd','Assessed'),e(r.assessedAt)],[t('Regler','Rules'),e(r.rulesetVersion)],[t('Kontrollsumma','Checksum'),e(r.rulesetChecksum)],['QReady',e(r.toolVersion)],[t('Omfattning','Scope'),e(r.scope)],[t('Undantag','Exclusions'),e(r.excluded.join(', '))||'—']])+link('method'),r.scope!=='demo')}</div>
 <aside class="notice"><div class="eyeline">${icon('ClipboardCheck')}${t('Första uppgiften','First task')}</div><h3>${first[0]}</h3><p>${first[3]}</p><a class="textlink" href="#plan">${t('Till planen','Go to plan')}${icon('ArrowDown',17)}</a></aside></div>`
}
export function comparison(lang:Lang,a:Report,b:Report){
 const {t}=ui(lang),res=compare(a,b)
 const label:Record<string,string>={added:t('Tillkommet','Added'),untested:t('Ej omtestat','Not retested'),changed:t('Ändrat','Changed'),same:t('Oförändrat','Unchanged'),incomparable:t('Ej jämförbart','Not comparable')}
 return `<section class="panel"><h2>${t('Förändringar','Changes')}</h2><p>${t('Tidigare','Earlier')} · ${e(a.assessedAt)} · ${e(a.rulesetVersion)}<br>${t('Senare','Later')} · ${e(b.assessedAt)} · ${e(b.rulesetVersion)}</p>
 ${res.rulesChanged?`<p class="warning">${t('Olika regelversioner eller kontrollsummor. Jämför originalen separat.','Different rules or checksums. Review the originals separately.')}</p>`:''}
 ${res.scopeChanged?`<p class="warning">${t('Omfattningen skiljer sig. Ingen direkt jämförelse.','Scope changed. A direct comparison is unavailable.')}</p>`:''}
 ${res.rows.map(({before,after,change})=>`<article class="compare"><b>${control(t,(before??after)!)} · ${label[change]}</b><div class="grid duo">${[before,after].map(o=>`<span>${o?e(o.value)+' '+status(t,o):'—'}</span>`).join('')}</div></article>`).join('')}</section>`
}
