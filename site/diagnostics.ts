import {advancedEvidence} from './advanced'
import {keyAgreement} from '../core/verdict'
import type {Report} from '../core/model'
import {validity} from '../core/details'
import {type T,type Lang,type Icon,ui,icon} from './shared'
import {escapeHTML as e} from '../core/export'
type Detail=[string,string,string?]
const row=([label,value,extra]:Detail)=>`<div><dt>${label}</dt><dd>${e(value)}${extra?`<small>${e(extra)}</small>`:''}</dd></div>`
const table=(rows:Detail[])=>`<dl class="measurements">${rows.map(row).join('')}</dl>`
const section=(label:string,i:Icon,body:string,id:string)=>`<section class="diag-section" id="${id}"><h3>${icon(i,21)}${label}</h3>${body}</section>`
function state(t:T,v:boolean){return v?t('Ja','Yes'):t('Nej','No')}
function seen(t:T,v:boolean){return v?t('Observerat','Observed'):t('Ej observerat','Not observed')}
function why(t:T,error?:string){
 const failures:Record<string,string>={
 hostname:t('Certifikatet motsvarar inte det angivna värdnamnet. Kontrollera tjänstens DNS-namn och certifikat.','The certificate does not match the hostname. Confirm the DNS name and certificate.'),
 authority:t('Det gick inte att bygga en kedja till en betrodd rot. Kontrollera mellanliggande certifikat och klientens betrodda rötter.','No path to a trusted root was found. Check intermediates and the client trust store.'),
 validity:t('Ett certifikat i kedjan ligger utanför sin giltighetstid. Kontrollera certifikat och klocka.','A certificate in the chain is outside its validity period. Check certificates and the clock.'),
 invalid:t('Certifikatvalideringen avbröt anslutningen. Be ansvarig kontrollera kedjan.','Certificate validation stopped the connection. Ask the owner to check the chain.'),
 timeout:t('Tidsgränsen nåddes innan förhandlingen var klar. Bekräfta tillgänglighet före omtest.','Timed out before completing the handshake. Confirm availability before retrying.'),
 connect:t('Ingen fullständig TLS-session. Kontrollera att den godkända tjänsten tillhandahåller HTTPS på port 443.','No completed TLS session. Confirm that the authorised service offers HTTPS on port 443.')
 }
 return failures[error||'']??t('Mätning saknas för den här anslutningen.','No measurement is available for this connection.')
}
function metrics(label:string,value:string,hint:string,style:string){
 return `<div class="metric ${style}"><small>${label}</small><strong>${e(value)}</strong><span>${e(hint)}</span></div>`
}
const duration=(ms:number)=>ms+' ms'
function finding(t:T,r:Report,validityText:string){
 const result=keyAgreement(r)
 const c=r.client,h=c.handshake!,leaf=c.chain?.[0]
 const group=r.assessments.find(o=>o.control==='tls-group')?.value
 const sig=r.assessments.find(o=>o.control==='tls-signature')
 const unknown=t('Ej verifierat','Unverified')
 const classic=t('Klassisk','Traditional')
 const supported=t('Postkvantstöd','Post-quantum')
 const offer=(i:Icon,label:string,observed:string,badge:string,kind:string)=>
  `<div class="outcome-row"><div class="outcome-label">${icon(i,20)}${label}</div><strong>${e(observed)}</strong><span class="outcome-state ${kind}">${icon(kind==='ok'?'CircleCheck':kind==='unknown'?'CircleHelp':'Info',16)}${e(badge)}</span></div>`
 const alpn=h.alpn==='h2'?'HTTP/2':h.alpn==='http/1.1'?'HTTP/1.1':''
 const day=leaf?.notAfter.slice(0,10)
 const ok=leaf&&validity(leaf,r.measuredAt).state==='current'
 return `<div class="outcome">
 ${offer('ShieldCheck',t('TLS-version','TLS version'),c.protocol||unknown,c.validation==='valid'?t('Verifierad','Verified'):unknown,c.validation==='valid'?'ok':'unknown')}
 ${offer('Globe',t('HTTP-version','HTTP version'),alpn||unknown,alpn?t('Förhandlad','Negotiated'):t('Ingen ALPN','No ALPN'),alpn?'classic':'unknown')}
 ${offer('KeyRound',t('Nyckelutbyte','Key agreement'),group||unknown,result==='hybrid'?supported:result==='traditional'?t('Klassiskt','Traditional'):unknown,result==='hybrid'?'ok':result==='traditional'?'classic':'unknown')}
 ${offer('FileCheck2',t('Certifikatsignatur','Certificate signature'),leaf?.signature||sig?.value||unknown,sig?.status==='migrate'?classic:sig?.status==='verified'?supported:unknown,sig?.status==='migrate'?'classic':sig?.status==='verified'?'ok':'unknown')}
 ${day?offer('CalendarDays',t('Certifikatet gäller till','Certificate expiry'),day,validityText,ok?'ok':'unknown'):''}
 </div>`
}

export function diagnostics(lang:Lang,r:Report,offline=false){
 const {t}=ui(lang),c=r.client, h=c.handshake,chain=c.chain??[],leaf=chain[0]
 if(!h&&!chain.length&&!c.error)return ''
 const group=r.assessments.find(o=>o.control==='tls-group')
 const sig=r.assessments.find(o=>o.use==='signature')
 const unknown=t('Ej verifierat','Unverified')
 const extra=advancedEvidence(lang,r)
 const common=extra?extra.note:t('En enda förhandling med en klient. Övriga protokoll, algoritmer och klienter är inte testade.','A single handshake with one client. Other protocols, algorithms and clients remain untested.')
 const badge=extra?t('Fördjupat test','Advanced test'):r.scope==='demo'?t('Fiktivt prov','Fictional test'):r.scope==='file'?t('Lokal fil','Local file'):t('En anslutning','Single connection')
 const heading=`<div class="diag-heading"><div><div class="eyeline">${icon('Terminal',17)}${badge}</div><h2>${r.scope==='file'?t('Certifikatanalys','Certificate analysis'):t('Teknisk TLS-rapport','Technical TLS report')}</h2></div><div><small>${t('Mätning','Measured')} · UTC</small><br><code>${e(r.measuredAt.replace('T',' ').replace(/(\.\d+)?Z$/,''))}</code></div></div>`
 let summary=''
 if(c.error)return `<section class="diagnostics panel">${heading}<div class="warning"><b>${t('Kontrollen avbröts','Check stopped')}</b><p>${why(t,c.error)}</p></div>${table([[t('Validering','Validation'),c.validation==='invalid'?t('Misslyckades','Failed'):unknown],[t('Nyckelutbyte','Key agreement'),unknown],[t('Certifikatsignatur','Certificate signature'),unknown]])}</section>`
 const validityText=(at:string,end:string,start:string)=>{
  const v=validity({notAfter:end,notBefore:start},at)
  return v.state==='future'?t('Ännu inte giltigt','Not yet valid'):v.state==='expired'?t('Utgånget','Expired'):v.days+' '+t('dagar kvar','days left')
 }
 if(h){
 summary=finding(t,r,leaf?validityText(r.measuredAt,leaf.notAfter,leaf.notBefore):unknown)
 }else if(leaf){
 summary='<div class="dash-metrics">'+metrics(t('Typ','Type'),leaf.isCA?'CA':t('Slutcertifikat','End entity'),'X.509 v'+leaf.version,'')
 summary+=metrics(t('Publik nyckel','Public key'),leaf.key,leaf.parameter,'')
 summary+=metrics(t('Certifikatets signatur','Certificate signature'),sig?.value||unknown,sig?.status==='migrate'?t('Klassisk signatur','Traditional signature'):sig?.status==='verified'?t('Verifierat stöd','Verified support'):unknown,'')
 summary+=metrics(t('Giltighet vid testet','Validity at test'),validityText(r.assessedAt,leaf.notAfter,leaf.notBefore),leaf.notAfter.slice(0,10),validity(leaf,r.assessedAt).state==='current'?'':'attention')+'</div>'
 }
 let content=''
 if(extra){
  const cards=extra.profiles.map(p=>{
   const ok=p.status==='ok'
   const detail:Detail[]=[]
   if(ok){
    detail.push([t('TLS-version','TLS version'),p.protocol],[t('Förhandlad grupp','Negotiated group'),p.group||unknown],
     [t('Kryptosvit','Cipher suite'),p.cipher],['ALPN',p.alpn||t('Ingen överenskommelse','None negotiated')],
     ['HelloRetryRequest',p.retryText],[t('Certifikat jämfört med standardklienten','Certificate vs default client'),p.cert])
   }else detail.push([t('Förklaring','Explanation'),p.reason])
   if(p.status!=='skipped')detail.push([t('Skickat / mottaget','Sent / received'),p.up+' / '+p.down],[t('TCP och TLS','TCP and TLS'),p.time])
   const label=`<span class="profile-name">${e(p.label)}<small>${e(ok?p.selected:p.reason)}</small></span>`
   const info=`<span class="profile-result ${ok?'ok':''}">${icon(ok?'CircleCheck':'CircleHelp',16)}${e(p.outcome)}</span>`
   return offline?`<article><b>${e(p.label)} · ${e(p.outcome)}</b>${table(detail)}</article>`:`<details class="profile-item"><summary>${label}<span class="profile-stat">${p.time}</span><span class="profile-stat">${e(p.traffic)}</span>${info}${icon('ChevronDown',19)}</summary>${table(detail)}</details>`
  }).join('')
  const intro=`<div class="profile-intro"><strong>${e(extra.summary)}</strong><span>${extra.success} ${t('av','of')} ${extra.attempted} ${t('anslutningar lyckades','connections succeeded')}</span></div><p class="audit-note">${e(extra.overview)}</p>`
  content+=section(t('Klientjämförelse','Client comparison'),'GitCompareArrows',intro+cards+`<p class="audit-note">${e(extra.timeNote)} ${t('Hybridgrupper enligt','Hybrid groups per')} RFC 10024.</p>`,'profiles')
  const actions=extra.advice.length?`<div class="audit-actions"><b>${t('Följ upp','Follow up')}</b><ul>${extra.advice.map(x=>`<li>${e(x)}</li>`).join('')}</ul></div>`:''
  content+=section(t('Fördjupad certifikatkontroll','Certificate inspection'),'FileCheck2',table(extra.checks)+`<p class="audit-note">${e(extra.caveat)}</p>`+actions,'inspection')
 }
 if(h){
 const total=h.dnsMs+h.tcpMs+h.tlsMs
 const trusted=c.validation==='valid'?t('Godkänd av klienten','Accepted by client'):unknown
 const trace=`<div class="timings">${[['DNS',h.dnsMs],['TCP',h.tcpMs],['TLS',h.tlsMs],[t('Totalt','Total'),total]].map(([label,ms])=>`<div><span>${label}</span><b>${ms} ms</b><progress value="${ms}" max="${Math.max(total,1)}"></progress></div>`).join('')}</div>`
 const cipher=h.cipher.includes('AES_256_GCM')?'AES-256-GCM':h.cipher.includes('AES_128_GCM')?'AES-128-GCM':h.cipher.includes('CHACHA20_POLY1305')?'ChaCha20-Poly1305':unknown
 const hash=h.cipher.endsWith('SHA384')?'SHA-384':h.cipher.endsWith('SHA256')?'SHA-256':unknown
 content+=section(t('TLS-förhandling','TLS handshake'),'Network',trace+table([
 [t('TLS-version','TLS version'),c.protocol||unknown],
 [t('Nätverk','Network'),h.family+' · TCP 443'],
 [t('Förhandlad grupp','Negotiated group'),group?.value||unknown,group?.status==='verified'?t('Kombinerat nyckelutbyte · RFC 10024','Hybrid key agreement · RFC 10024'):undefined],
 [t('Kryptosvit','Cipher suite'),h.cipher],
 [t('Symmetrisk kryptering','Symmetric encryption'),cipher],
 [t('Hashfunktion i sviten','Suite hash function'),hash],
 ['ALPN',h.alpn||t('Ingen överenskommelse','None negotiated'),h.alpn?t('Valt applikationsprotokoll. Inga HTTP-anrop gjordes.','Negotiated application protocol. No HTTP request was made.'):undefined],
 ['HelloRetryRequest',seen(t,h.helloRetry)],
 [t('Återupptagen session','Resumed session'),state(t,h.resumed)],
 [t('Stöd för gruppmätning','Group measurement available'),state(t,c.group)]
 ]),'handshake')
 content+=section(t('Validering och tillit','Validation and trust'),'ShieldCheck',table([
 [t('Värdnamn','Hostname'),trusted,'RFC 9525'],
 [t('Certifikatkedja','Certificate path'),trusted,t('Enligt klientens betrodda rötter vid mättillfället.','Against the client trust store at measurement time.')],
 [t('Antal skickade certifikat','Certificates sent'),String(h.presented),t('En verifierad kedja kan även innehålla certifikat från klientens eget förråd.','A verified path can also contain certificates from the client store.')],
 ['OCSP stapling',extra?.ocsp??seen(t,h.ocspStapled),extra?undefined:t('Endast närvaro. Spärrstatus har inte verifierats här.','Presence only. Revocation status was not verified here.')],
 ['SCT · TLS',String(h.tlsScts),t('Antal tidsstämplar i TLS. En separat kontroll behövs för loggarnas signaturer.','Timestamps sent over TLS. Log signatures need separate verification.')]
 ]),'trust')
 }
 if(chain.length){
 const cards=chain.map((cert,i)=>{
 const label=h?(i===0?t('Servercertifikat','Server certificate'):i===chain.length-1?t('Betrodd rot','Trust anchor'):t('Mellancertifikat','Intermediate CA')):t('Certifikat i fil','Certificate in file')
 const key=cert.key+(cert.parameter?' · '+cert.parameter+(cert.key==='RSA'?' bit':''):'')
 const detail:Detail[]=[
 [t('Publik nyckel','Public key'),key], [t('Utfärdarens signatur','Issuer signature'),cert.signature],
 [t('Giltig från','Valid from'),cert.notBefore],[t('Giltig till','Valid until'),cert.notAfter,validityText(r.assessedAt,cert.notAfter,cert.notBefore)],
 [t('Användningsområden','Key uses'),cert.usage.join(', ')||t('Inga stödda fält angivna','No recognised fields')],
 ['X.509 · CA','v'+cert.version+' · '+state(t,cert.isCA)],
 ['SAN',cert.dnsNames+' DNS · '+cert.wildcards+' '+t('jokertecken','wildcards')+' · '+cert.ipNames+' IP'],
 ['OCSP / CRL',state(t,cert.ocsp)+' / '+state(t,cert.crl),t('Adress angiven i certifikatet. Inga länkar hämtas.','Address listed in certificate. Links are never fetched.')],
 [t('Inbäddade SCT','Embedded SCTs'),seen(t,cert.embeddedScts)]
 ]
 const head=`<span class="cert-label"><b>${i+1}</b><span>${label}<small>${e(key)} · ${e(cert.signature)}</small></span></span>`
 return offline?`<article>${head}${table(detail)}</article>`:`<details class="chain-item" ${i===0?'open':''}><summary>${head}${icon('ChevronDown')}</summary>${table(detail)}</details>`
 }).join('')
 content+=section(h?t('Verifierad certifikatkedja','Verified certificate path'):t('X.509-fält','X.509 fields'),'Layers3',cards,'certificates')
 }
 const foot=h?common:t('Filkontrollen verifierar inte tillit, värdnamn, spärrstatus eller en förhandlad session.','File inspection does not verify trust, hostname, revocation status or a negotiated session.')
 const nav=offline?'':`<div class="reportlinks">${extra?`<a href="#profiles">${t('Profiler','Profiles')}</a><a href="#inspection">${t('Granskning','Inspection')}</a>`:''}${h?`<a href="#handshake">TLS</a><a href="#trust">${t('Validering','Validation')}</a>`:''}<a href="#certificates">${t('Certifikat','Certificates')}</a><a href="#plan">${t('Åtgärder','Actions')} ${icon('ArrowDown',15)}</a></div>`
 return `<section class="diagnostics panel">${heading}${summary}${nav}${content}<p class="feedback">${foot}</p></section>`
}
