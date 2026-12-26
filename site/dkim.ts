import type {State} from './checks'
import {type Lang,type T,ui,icon,button,url,source} from './shared'
import {escapeHTML as e} from '../core/export'
import {isLocal} from './domain'
import {dkimFields,isLookup,type DkimRow,type DkimState} from './assets/dkim'

function message(t:T,issue:string){
 const labels:Record<string,[string,string]>={
  empty:[t('Tom TXT-post','Empty TXT record'),t('DNS svarade med en tom sträng. Ingen nyckel visades för den här väljaren.','DNS returned an empty string. This selector did not expose a key.')],
  missing:[t('Ingen DKIM-post hittades','No DKIM record found'),t('Kontrollera d= och s=. Andra väljare kan ha nycklar.','Check d= and s=. Other selectors may have keys.')],
  ambiguous:[t('Flera möjliga poster','Ambiguous response'),t('Det går inte att välja en entydig post. Kontrollera DNS-inställningarna.','A unique record could not be selected. Review the DNS settings.')],
  size:[t('För stort svar','Response too large'),t('Gränsen är 8 KiB per TXT-post.','The limit is 8 KiB per TXT record.')],
  invalid:[t('Kunde inte läsa nyckeln','Cannot read the key'),t('Kontrollera att hela det publika TXT-värdet inklusive p= finns med.','Check that the complete public TXT value, including p=, is present.')],
  unsupported:[t('Okänd nyckeltyp','Unknown key type'),t('QReady känner igen RSA och Ed25519 i DKIM-poster.','QReady recognises RSA and Ed25519 in DKIM records.')],
  revoked:[t('Återkallad nyckel','Revoked key'),t('Fältet p= är tomt. Enligt RFC 6376 är nyckeln återkallad.','The p= tag is empty. RFC 6376 treats this as a revoked key.')],
  service:[t('Gäller inte e-post','Not for email'),t('Nyckelpostens s= tillåter inte e-post.','The key record’s s= tag does not allow email.')],
  dns:[t('DNS-svar saknas','No DNS response'),t('Försök igen senare. Nyckeln kunde inte bedömas.','Retry later. The key could not be assessed.')],
  name:[t('Kontrollera namnen','Check the names'),t('Ange en publik domän och en till tre olika väljare. Fullständiga postnamn måste gälla samma domän.','Enter one public domain and one to three distinct selectors. Full record names must use the same domain.')],
  permission:[t('Bekräfta ditt tillstånd','Confirm permission'),t('Kontrollera namnen och markera rutan före uppslaget.','Review the names and tick the box before the lookup.')],
  busy:[t('Vänta sex sekunder','Wait six seconds'),t('Vänta en stund mellan uppslagen och försök sedan igen.','Allow time between lookups, then try again.')],
  unavailable:[t('Kontrollen avbröts','Check interrupted'),t('Kontrollera att din lokala klient är uppdaterad och försök igen.','Check that your local client is up to date and try again.')]
 }
 return labels[issue]??labels.unavailable
}

function observation(t:T,row:DkimRow){
 if('issue' in row)return message(t,row.issue)
 const {key,bits,testing,sha256}=row.observation
 const info:string[]=[]
 if(key==='RSA'){
  if(bits<1024)info.push(t('Under minimikravet i RFC 8301.','Below the minimum in RFC 8301.'))
  else if(bits<2048)info.push(t('Kortare än de 2 048 bitar som RFC 8301 rekommenderar.','Shorter than the 2,048 bits recommended by RFC 8301.'))
  else info.push(t('Uppfyller rekommendationen om nyckellängd i RFC 8301.','Meets the key length recommendation in RFC 8301.'))
 }else info.push(t('Publikt nyckelformat enligt RFC 8463.','Public key format defined in RFC 8463.'))
 if(testing)info.push(t('Testläge (t=y).','Testing mode (t=y).'))
 if(!sha256)info.push(t('Posten tillåter inte SHA-256.','The record does not allow SHA-256.'))
 return [key+' · '+bits+t(' bitar',' bits'),info.join(' ')]
}
export function mailEvidence(lang:Lang,d:DkimState,hide:boolean){
 const {t}=ui(lang)
 const live=isLookup(d)
 const rows=d.rows.map((v,i)=>{
  const [title,detail]=observation(t,v)
  const name=live?hide?t('Väljare ','Selector ')+(i+1):v.selector:t('TXT-värde','TXT value')
  return {name,title,detail,at:v.at,found:'observation' in v}
 })
 const hasRSA=d.rows.some(v=>'observation' in v&&v.observation.key==='RSA')
 const hasKey=rows.some(v=>v.found)
 const empty=d.rows.some(v=>'issue'in v&&v.issue==='empty')
 const mode=d.example&&!live?t('Fiktivt exempel','Fictional example'):live?t('DNS-uppslag','DNS lookup'):t('Inklistrad TXT-post','Pasted TXT record')
 const headline=hasRSA?(live?t('RSA-nyckel för DKIM publicerad i DNS','RSA key for DKIM published in DNS'):t('RSA-nyckel i TXT-posten','RSA key in the TXT record')):hasKey?(live?t('Ed25519-nyckel för DKIM publicerad i DNS','Ed25519 key for DKIM published in DNS'):t('Ed25519-nyckel i TXT-posten','Ed25519 key in the TXT record')):t('Ingen nyckel kunde bekräftas','No key confirmed')
 const scope=live?t('Resultatet gäller bara de valda DNS-posterna vid mättillfället.','This result covers only the selected DNS records at the time of the check.'):t('Posten har lästs på din enhet. Publicering i DNS har inte kontrollerats.','The record was read on your device. DNS publication was not checked.')
 const limit=t('För att kontrollera signeringen av ett faktiskt mejl, leta efter dkim=pass och rätt header.d i de Authentication-Results som mottagarens egen mejltjänst lagt till.','To check the signature on a specific email, look for dkim=pass and the expected header.d in the Authentication-Results added by the receiving mail service.')
 const note=hasKey?t('RSA och Ed25519 är klassiska signaturer. En publicerad nyckel visar inte om den används. Resultatet påverkar inte TLS-testet.','RSA and Ed25519 are traditional signatures. A published key does not establish use. This result is independent of the TLS check.'):t('En okänd eller tom post avgör inte om domänen signerar mejl med andra väljare.','An unknown or empty record cannot tell you whether the domain uses other selectors to sign mail.')
 const rotation=empty?t('Amazon SES kan lämna två av tre TXT-poster tomma mellan nyckelbyten. En tom sträng skiljer sig från en återkallad nyckel med tomt p=.','Amazon SES can leave two of three TXT records empty between key rotations. An empty string differs from a revoked key with an empty p= tag.'):''
 return {mode,host:live&&!hide?d.host:'',live,headline,scope,note,limit,rotation,rows,hasKey}
}
export type MailEvidence=ReturnType<typeof mailEvidence>
function results(lang:Lang,d:DkimState){
 const {t}=ui(lang)
 if(d.issue){
  const [title,detail]=message(t,d.issue)
  return `<p class="warning" role="alert"><b>${title}.</b> ${detail}</p>`
 }
 if(!d.rows.length)return ''
 const m=mailEvidence(lang,d,false)
 return `<section class="panel dkim-results">
  <span class="over">${m.mode}</span>
  <h2>${m.headline}</h2>
  ${m.host?`<p class="dkim-name">${e(m.host)}</p>`:''}
  <p>${m.scope}</p>
  <dl>${m.rows.map(r=>`<div><dt>${e(r.name)}<time datetime="${r.at}">${r.at.slice(0,19).replace('T',' ')} UTC</time></dt><dd><strong>${icon(r.found?'CircleCheck':'CircleMinus',18)}${r.title}</strong>${r.detail}</dd></div>`).join('')}</dl>
  ${m.rotation?`<p class="feedback">${m.rotation} ${source('ses',t('Så fungerar det i SES','How SES works'))}</p>`:''}
  <p>${m.note}</p><p>${m.limit}</p>
  <div class="actions js">${button('pdf',icon('Download',18)+t('Hämta PDF','Get PDF'),'btn primary')}${button('print',icon('Printer',18)+t('Skriv ut','Print'))}</div>
 </section>`
}
export function dkimView(lang:Lang,state:State){
 const {t,link}=ui(lang),d=state.dkim,local=isLocal(),live=isLookup(d)
 const off=state.reading?' disabled':''
 const fields=dkimFields(d.host,d.selector)
 const ex=t('Visa ett exempel','Try an example')
 return `<div class="dkim-grid"><div class="dkim-work"><section class="panel dkim-form">
 <div class="test-tabs js" role="group" aria-label="${t('Välj underlag','Choose evidence')}">
 ${button('dkim-dns',icon('Globe',17)+t('Slå upp i DNS','DNS lookup'),'tab',`aria-pressed="${live}"${off}`)}
 ${button('dkim-txt-mode',icon('FileText',17)+t('Klistra in TXT','Paste TXT record'),'tab',`aria-pressed="${!live}"${off}`)}</div>
 ${live?local?`<label class="field"><span>${t('Signerande domän','Signing domain')} <code>d=</code></span><input id="dkim-host" value="${e(d.host)}" placeholder="example.com" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="253"${off}></label>
 <label class="field"><span>${t('Väljare eller hela DNS-namn','Selectors or full DNS names')} <code>s=</code></span>
 <textarea id="dkim-selector" rows="3" placeholder="mail2026" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="768" aria-describedby="selector-note"${off}>${e(d.selector)}</textarea></label>
 <p class="hint" id="selector-note">${t('Ange upp till tre väljare, en per rad. Du kan också klistra in fullständiga postnamn från din DNS-tjänst.','Enter up to three selectors, one per line. You can also paste full record names from your DNS provider.')}</p>
 <div class="dkim-query"><small>${t('Fråga till din DNS-tjänst','Query to your DNS resolver')} · TXT</small><code id="dkim-query">${e(fields?.names.join('\n')||'s._domainkey.d')}</code></div>
 <label class="redact consent"><input type="checkbox" id="dkim-permission" ${d.authorized?'checked':''}${off}>${t('Jag äger domänen eller har tillstånd att testa den.','I own this domain or have permission to check it.')}</label>`:`<h2>${t('Använd din lokala klient','Use your local client')}</h2><p>${t('Klienten gör uppslaget via din dator. Öppna den efter att du startat QReady, eller välj Klistra in TXT för att granska en post här.','The client uses your computer’s DNS resolver. Start QReady and open it below, or select Paste TXT record to inspect a value here.')}</p><div class="actions"><a class="btn primary" href="http://127.0.0.1:4173${url(lang,'dkim')}">${t('Öppna lokal klient','Open local client')}${icon('ArrowRight',17)}</a>${link('tools',t('Hämta klienten','Get the client'))}</div>`:`<label class="field"><span>${t('Offentligt TXT-värde för DKIM','Public DKIM TXT value')}</span><textarea id="dkim-txt" placeholder="v=DKIM1; k=rsa; p=…" rows="5" autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="8192" aria-describedby="txt-note"${off}>${e(d.txt)}</textarea></label>
 <p id="txt-note" class="hint">${t('Endast en offentlig TXT-post, högst 8 KiB. Ange aldrig privata nycklar eller mejl. Posten läses på din enhet utan DNS-uppslag.','One public TXT record up to 8 KiB. Never paste private keys or email. The record is read on this device without a DNS lookup.')}</p>`}
 ${!live||local?`<div class="actions js">${state.reading?`<span role="status">${t('Kontrollerar…','Checking…')}</span>${button('dkim-stop',t('Avbryt','Cancel'))}`:`${button('dkim-check',(live?t('Kontrollera DNS','Check DNS'):t('Granska post','Inspect record'))+icon('ArrowRight',18),'btn primary')}${button('dkim-clear',t('Rensa','Clear'),'btn secondary')}${button('dkim-example',ex,'btn plain',d.txt&&!d.example?'hidden':'')}`}</div>`:''}
 </section></div>
 <aside class="dkim-help">
 <h2>${t('Var hittar jag väljaren?','Where is the selector?')}</h2>
 <p>${t('Öppna originalet av ett skickat mejl hos mottagaren. Leta efter raden','Open the original message at the receiving end. Find the header named')} <code>DKIM-Signature</code>.</p>
 <div class="dkim-example"><code>d=example.com</code><span>${t('Domän','Domain')}</span><code>s=mail2026</code><span>${t('Väljare','Selector')}</span></div>
 <h3>Amazon SES</h3>
 <p>${t('Öppna domänen under Identities och välj Publish DNS records. Kopiera de tre namnen från kolumnen Name. Lämna Value och övriga fält utanför.','Open the domain under Identities and select Publish DNS records. Copy the three names from the Name column. Leave out the Value column and other fields.')}</p>
 <p>${source('ses',t('Om nyckelbyte i SES','Key rotation in SES'))}</p>
 <h3>${t('Vad kontrolleras?','What is checked?')}</h3>
 <p>${t('Nyckeltyp och längd i en DKIM-post. Inga mejl skickas eller läses. Testet avser utgående e-post och ändrar inte TLS-rapporten.','Key type and size in a DKIM record. No emails are sent or read. This concerns outbound mail and does not change the TLS report.')}</p>
 <p>${link('statistics')} · ${link('privacy')}</p>
 </aside><div id="dkim-result" aria-live="polite" tabindex="-1">${results(lang,d)}</div></div>
 <div class="dkim-refs"><h2>${t('Metod och källor','Method and sources')}</h2>
 <p>${source('dkim','RFC 6376 · DKIM')} ${source('dkimRsa','RFC 8301 · RSA')} ${source('dkimEd','RFC 8463 · Ed25519')} ${source('authResults','RFC 8601 · Authentication-Results')}</p>
 <small>${t('Källor kontrollerade 26 december 2026.','Sources checked 26 December 2026.')}</small></div>`
}
