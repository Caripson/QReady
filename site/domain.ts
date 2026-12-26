import {signedIn} from './assets/auth'
import config from './service.json'
import {type Lang,ui,icon,button,base,url,type T} from './shared'
import {artwork} from './home'
import {escapeHTML as e} from '../core/export'
import type {State} from './checks'

// Primer Octicons mark-github-24 · upstream path unchanged. See site/licenses/octicons.txt.
const githubMark = `<svg class="github-mark" aria-hidden="true" focusable="false" width="22" height="22" fill="currentColor" viewBox="0 0 24 24"><path d="M10.226 17.284c-2.965-.36-5.054-2.493-5.054-5.256 0-1.123.404-2.336 1.078-3.144-.292-.741-.247-2.314.09-2.965.898-.112 2.111.36 2.83 1.01.853-.269 1.752-.404 2.853-.404 1.1 0 1.999.135 2.807.382.696-.629 1.932-1.1 2.83-.988.315.606.36 2.179.067 2.942.72.854 1.101 2 1.101 3.167 0 2.763-2.089 4.852-5.098 5.234.763.494 1.28 1.572 1.28 2.807v2.336c0 .674.561 1.056 1.235.786 4.066-1.55 7.255-5.615 7.255-10.646C23.5 6.188 18.334 1 11.978 1 5.62 1 .5 6.188.5 12.545c0 4.986 3.167 9.12 7.435 10.669.606.225 1.19-.18 1.19-.786V20.63a2.9 2.9 0 0 1-1.078.224c-1.483 0-2.359-.808-2.987-2.313-.247-.607-.517-.966-1.034-1.033-.27-.023-.359-.135-.359-.27 0-.27.45-.471.898-.471.652 0 1.213.404 1.797 1.235.45.651.921.943 1.483.943.561 0 .92-.202 1.437-.719.382-.381.674-.718.944-.943"/></svg>`

export function isLocal(){
 return typeof location!=='undefined'&&location.hostname==='127.0.0.1'
}
export function normalizeHost(value:string){
 const raw=value.trim().toLowerCase()
 if(raw.length>253||!raw.includes('.')||!raw.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))return ''
 if(!/[a-z]/.test(raw.split('.').at(-1)!)||/\.(?:localhost|local|lan|home|localdomain|internal|onion|example|arpa|invalid|test|alt|private|corp)$/.test(raw))return ''
 return raw
}
export function domainIntro(lang:Lang,s:State){
 const {t,link}=ui(lang)
 const local=isLocal()
 const remote=!local&&!!config.endpoint
 const login=remote&&!signedIn(s)
 const action=login
  ? githubMark+t('Logga in med GitHub','Sign in with GitHub')
  : (s.record?t('Verifiera och testa','Verify and test'):remote||local?t('Testa domän','Test domain'):t('Fortsätt','Continue'))+icon('ArrowRight',18)
 const flow=remote?t('AWS · USA','AWS · USA'):local?t('Lokal klient','Local client'):t('Lokal klient krävs','Local client required')
 const deep=remote&&s.mode==='advanced'
 const tip=remote?t('5 tester per konto på 7 dygn. Vi sparar kodade värden för konto och domän. GitHub kan sätta kakor vid inloggning.','5 tests per account in 7 days. We store coded account and domain details. GitHub may set cookies at sign-in.'):local?t('Klienten gör ett DNS-uppslag och en TLS-anslutning på port 443.','The client makes one DNS lookup and a TLS connection on port 443.'):t('Domänen skickas inte till GitHub.','The domain is never sent to GitHub.')
 return `<section class="hero"><div class="wrap split hero-in">
 <div class="hero-copy"><div class="over">${t('Kvantberedskap · TLS','Quantum readiness · TLS')}</div>
 <h1>${s.browserView?t('Vad stöder <em>din webbläsare?</em>','What does <em>your browser offer?</em>'):t('Hur kvantredo är <em>din domän?</em>','Is your domain <em>quantum ready?</em>')}</h1>
 <p class="lead">${s.browserView?t('Se om din webbläsare erbjuder hybridnyckelutbyte i TLS 1.3.','Check if your browser offers hybrid key agreement in TLS 1.3.'):t('Kontrollera TLS, nyckelutbyte och certifikatkedja. Se vad som används i dag och vad ni behöver följa upp.','Check TLS, key agreement and the certificate chain. See what’s in use today and what to review next.')}</p>
 <div class="test-tabs" id="browser">
 ${button('domain-view',icon('Globe',17)+t('Domän','Domain'),'tab',`aria-pressed="${!s.browserView}"`)}
 ${button('browser-view',icon('Monitor',17)+t('Webbläsare','Browser'),'tab js',`aria-pressed="${s.browserView}"`)}
 ${link('dkim',icon('KeyRound',17)+'DKIM')}${link('t1',icon('FileCheck2',17)+t('Certifikat','Certificate'))}${link('t2',icon('FolderOpen',17)+t('Rapport','Report'))}</div>
 ${s.browserView?browserPanel(lang,s):`
 ${remote?`<div class="test-modes" role="radiogroup" aria-label="${t('Välj TLS-test','Choose a TLS test')}">
 <label><input id="mode-basic" type="radio" name="check-mode" value="basic" ${!deep?'checked':''} ${s.reading?'disabled':''}><span>${t('Grundtest','Basic test')}<small>${t('1 profil · Utan TXT','1 profile · No TXT')}</small></span></label>
 <label><input id="mode-advanced" type="radio" name="check-mode" value="advanced" ${deep?'checked':''} ${s.reading?'disabled':''}><span>${t('Fördjupat test','Advanced test')}<small>${t('6 profiler · DNS TXT','6 profiles · DNS TXT')}</small></span></label>
 </div>${deep?`<p class="mode-detail">${t('Jämför tre hybridgrupper med klassisk TLS 1.3, TLS 1.2 och standardklienten. Du har sju dygn på dig att verifiera domänen med en TXT-post.','Compare three hybrid groups with traditional TLS 1.3, TLS 1.2 and the default client. You have seven days to verify your domain with a TXT record.')}</p>`:''}`:''}
 <div class="domain-entry${remote?' hosted':''}"><input id="domain-input" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="253" aria-label="${t('Domännamn','Domain name')}" aria-describedby="scan-notice" placeholder="${t('exempel.se','example.com')}" value="${e(s.host)}" ${s.reading?'disabled':''}>
 ${button('scan',action,login?'btn github-login js':'btn primary js',s.reading?'disabled':'')}</div>
 <div id="scan-notice">${remote||local?`<label class="redact consent"><input type="checkbox" id="consent" ${s.authorized?'checked':''} ${s.reading?'disabled':''}>${deep?t('Jag har tillstånd att göra upp till sex TLS-anslutningar på port 443.','I have permission to make up to six TLS connections on port 443.'):remote?t('Jag godkänner en TLS-anslutning på port 443.','I agree to one TLS connection on port 443.'):t('Jag äger domänen eller har tillstånd att testa den.','I own this domain or have permission to test it.')}</label>`:''}
 <div class="scan-facts">${icon('LockKeyhole',15)}<strong>${flow}</strong> · ${tip} ${remote?link('privacy'):''}</div>
 ${remote?`<div class="local-choice">${button('handoff',t('Öppna lokal klient','Open local client'),'btn small plain',s.reading?'disabled':'')}${link('tools',t('Hämta klienten','Get the client'))}</div>`:''}
 ${remote&&!login?`<p class="scan-facts">${s.remaining} ${t('av 5 försök kvar','of 5 attempts left')} ${button('logout',t('Logga ut','Sign out'),'btn small plain',s.reading?'disabled':'')}</p>`:''}</div>
 <div class="no-script warning">${t('Öppna exempelrapporten eller aktivera JavaScript för att testa.','Read the sample report or enable JavaScript to run a check.')}</div>
 <div id="scan-result" aria-live="polite">${s.record?`<div class="feedback dns-ticket">
 <b>${t('Bekräfta kontroll över domänen','Confirm control of this domain')}</b>
 <p>${t('Lägg till TXT-posten inom sju dygn och välj Verifiera och testa. Du kan stänga sidan och återkomma med samma GitHub-konto.','Add the TXT record within seven days and select Verify and test. You can close this page and return with the same GitHub account.')}</p>
 <strong>${t('Namn','Name')}</strong><div class="code"><code>_qready.${e(s.host)}</code>${button('copy-code',t('Kopiera namn','Copy name'),'btn secondary small')}</div>
 <strong>${t('Värde','Value')}</strong><div class="code"><code>${e(s.record)}</code>${button('copy-code',t('Kopiera värde','Copy value'),'btn secondary small')}</div>
 <small>${t('Koden gäller till','Code valid until')} ${localTime(lang,s.recordExpires)}</small>
 </div>`:''}${error(lang,s)}${s.reading?`<div class="scan-progress" role="status"><progress></progress>${login?t('Inväntar GitHub…','Waiting for GitHub…'):t('Kontrollerar anslutningen…','Checking the connection…')} ${button('cancel-scan',t('Avbryt','Cancel'),'btn small plain')}</div>`:''}</div>
`}
 <div class="quick-paths">${link('report',icon('FileText',18)+t('Se ett exempel','See an example'),'textlink')}${link('p1',t('Gör snabbtestet','Take the quick check')+icon('ArrowRight',16),'textlink')}</div>
 </div>${artwork()}</div></section>`
}
function localTime(lang:Lang,seconds:number){
 const at=new Date(seconds*1000)
 const label=new Intl.DateTimeFormat(lang==='sv'?'sv-SE':'en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'short'}).format(at)
 return `<time datetime="${at.toISOString()}">${e(label)}</time>`
}
export function hostedStatus(lang:Lang,s:State){
 if(isLocal()||!config.endpoint||(!s.session&&!s.issue&&!s.reading))return ''
 const {t}=ui(lang)
 if(s.reading)return `<div class="retest" role="status">${s.session?t('Testar igen…','Testing again…'):t('Inväntar GitHub…','Waiting for GitHub…')}${button('cancel-scan',t('Avbryt','Cancel'),'btn small plain')}</div>`
 if(!s.session)return error(lang,s)
 const valid=s.mode==='advanced'&&s.verifiedUntil>Date.now()/1000
 const again=signedIn(s)&&(s.mode==='basic'||valid)&&s.remaining>0&&s.issue!=='expired'
 return `<div class="retest"><div role="status">
 ${valid?`<strong>${t('Verifierad till','Verified until')} ${localTime(lang,s.verifiedUntil)}</strong> ${t('Du kan ta bort TXT-posten.','You can remove the TXT record.')}<br>`:''}
 <strong>${s.mode==='basic'?t('Grundtest','Basic test'):t('Fördjupat test','Advanced test')}</strong> · ${s.remaining} ${t('av 5 försök kvar','of 5 attempts left')}
 </div><div class="actions">${again?button('retest',icon('RotateCcw',16)+t('Testa igen','Test again'),'btn secondary small'):''}${button('logout',t('Logga ut','Sign out'),'btn small plain')}</div></div>${error(lang,s)}`
}
function error(lang:Lang,s:State){
 const {t,link}=ui(lang)
 const hints:Record<string,string>={
 login:t('Logga in på nytt med GitHub för att fortsätta.','Please sign in again with GitHub to continue.'),
 weekly:t('Du har använt dina fem försök under de senaste sju dygnen.','You have used your five attempts in the last seven days.')+(s.resetAt>0&&s.resetAt<1e11?' '+t('Nästa försök','Next attempt')+' '+new Date(s.resetAt*1000).toISOString().slice(0,16).replace('T',' ')+' UTC.':''),
 domain:t('Gränsen för den här domänen är nådd. Försök igen om ett dygn.','Domain quota reached. Try again in 24 hours.'),
 offline:t('Den lokala klienten svarade inte. Starta den på port 4173 och försök igen.','The local client did not respond. Start it on port 4173 and try again.'),
 popup:t('Tillåt ett nytt fönster för inloggning.','Allow a new window for sign-in.'),
 proof:t('Vi ser inte TXT-posten än. Om namn och värde stämmer kan du vänta och försöka igen med samma kod. Inget försök har dragits.','We can’t see the TXT record yet. If the name and value are correct, wait and try again with the same code. This did not use an attempt.'),
 expired:t('Länken har gått ut. Välj Testa domän igen. En giltig TXT-post kan ligga kvar.','This link has expired. Select Test domain again. An unexpired TXT record can stay in place.'),
 paused:t('Onlinetjänsten är pausad. Använd klienten för att köra lokalt.','The online service is paused. Use the local client instead.'),
 blocked:t('Ange ett publikt domännamn utan https, port eller sökväg. IP-adresser och interna namn stöds inte.','Enter a public hostname without a scheme, port or path. IP addresses and internal names are not supported.'),
 permission:!isLocal()&&config.endpoint&&s.mode==='basic'?t('Godkänn anslutningen före testet.','Confirm the connection before starting the test.'):t('Bekräfta att du har tillstånd innan du startar kontrollen.','Confirm that you have permission to run this check.'),
 dns:t('Vi fick inget användbart DNS-svar. Kontrollera stavningen och att domänen är publik.','No usable DNS answer. Check spelling and public DNS records.'),
 busy:t('Vänta tio sekunder före nästa kontroll.','Wait ten seconds before the next check.'),
 failed:t('Inget mätresultat. Kontrollera att klienten är igång och prova igen.','No measurement returned. Check that the client is running and try again.'),
 version:t('Klienten och sidan behöver använda samma regelversion.','The client and site must use the same rule version.'),
 limit:t('Mätningen tog för lång tid. Kontrollera anslutningen och prova igen.','The measurement timed out. Check connectivity and try again.')
 }
 if(!s.issue)return ''
 if(s.issue==='sent')return `<p class="feedback" role="status">${t('Domänen har fyllts i på din dator. Bekräfta tillstånd där för att starta mätningen.','The domain has been filled in on your computer. Confirm permission there to start the check.')}</p>`
 if(!config.endpoint&&['local','offline','popup'].includes(s.issue))return `<div class="feedback handoff">
 <strong>${s.issue==='offline'?t('Ingen kontakt med klienten','Client did not respond'):s.issue==='popup'?t('Webbläsaren blockerade ett nytt fönster','Your browser blocked a new window'):t('Fortsätt på din dator','Continue on your computer')}</strong>
 <p>${t('Starta QReady i läget serve. Knappen fyller i namnet i din lokala klient på port 4173. Bekräfta där att du har tillstånd innan testet börjar.','Start QReady in serve mode. The button fills in the name in your local client on port 4173. Confirm permission there before the check begins.')}</p>
 <div class="actions">${button('handoff',t('Öppna lokal klient','Open local client')+icon('ArrowRight',17),'btn primary js')}${link('tools',t('Hämta klienten','Get the client'))}</div></div>`
 return `<p class="warning" role="alert">${hints[s.issue]??hints.failed}</p>`
}
export function browserPanel(lang:Lang,state:State){
 const {t,link}=ui(lang)
 if(!isLocal())return `<div class="browser-card"><p>${t('Låt den lokala klienten läsa vilka TLS-grupper just den här webbläsaren erbjuder. Testet stannar på din dator.','Use the local client to read the TLS groups offered by this browser. The test stays on your computer.')}</p><div class="actions"><a class="btn primary" href="http://127.0.0.1:4173${url(lang,'home')}#browser">${t('Öppna lokal klient','Open local client')}${icon('ArrowRight',17)}</a>${link('tools',t('Hämta klienten','Get the client'))}</div></div>`
 const o=state.offer
 const hybrid=o?.groups.filter(a=>['X25519MLKEM768','SecP256r1MLKEM768','SecP384r1MLKEM1024'].includes(a))??[]
 const classic=o?.groups.filter(a=>!hybrid.includes(a))??[]
 const measured=o?`<div class="offer-result"><h2>${icon(hybrid.length?'CircleCheck':'CircleHelp',22)}${hybrid.length?t('Webbläsaren erbjuder postkvantstöd','Browser offers post-quantum support'):t('Inget hybridutbyte observerat','No hybrid exchange observed')}</h2><dl>
 <div><dt>TLS 1.3</dt><dd>${o.tls13?t('Erbjuds','Offered'):t('Ej observerat','Not observed')}</dd></div>
 <div><dt>${t('Hybridgrupper','Hybrid groups')}</dt><dd>${e(hybrid.join(', '))||'—'}</dd></div>
 <div><dt>${t('Klassiska grupper','Traditional groups')}</dt><dd>${e(classic.join(', '))||'—'}</dd></div></dl>
 <p>${t('Visar kända grupper i webbläsarens ClientHello. Vilken grupp som används beror också på servern.','Shows recognised groups in the browser’s ClientHello. The server also affects which group is used.')}</p></div>`:''
 return `<div class="browser-card"><div aria-live="polite">${measured}${!o?`<p>${t('Webbläsaren inleder en TLS-anslutning på den här datorn. QReady läser vilka grupper den erbjuder och avslutar direkt.','The browser starts a TLS connection on this computer. QReady reads the offered groups and immediately closes it.')}</p>`:''}
 ${state.issue?`<p class="warning" role="alert">${state.issue==='busy'?t('Vänta sex sekunder innan du provar igen.','Wait six seconds before retrying.'):t('Webbläsaren kunde inte mätas. Inget resultat finns.','Unable to observe this browser. No result is available.')}</p>`:''}</div>
 ${button('browser-test',icon('Monitor',18)+(state.reading?t('Läser erbjudna grupper…','Reading offered groups…'):o?t('Prova igen','Test again'):t('Testa min webbläsare','Test my browser')),'btn primary js',state.reading?'disabled':'')}
 <div class="scan-facts">${icon('LockKeyhole',15)}${t('Bara på denna dator. Ingen domän, inloggning eller extern trafik.','On this computer only. No domain, sign-in or external traffic.')}</div></div>`
}
