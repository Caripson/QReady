import data from './measurements.json'
import {type Lang,ui,icon,button,source} from '../shared'

const h=data.hostinger,p=data.pluto
const format=(lang:Lang,n:number,digits=1)=>n.toLocaleString(lang==='sv'?'sv-SE':'en-GB',{minimumFractionDigits:digits,maximumFractionDigits:digits})
const pct=(lang:Lang,n:number,digits=1)=>format(lang,n,digits)+(lang==='sv'?' %':'%')
const when=(lang:Lang,date:string)=>`<time datetime="${date}">${new Intl.DateTimeFormat(lang==='sv'?'sv-SE':'en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date))}</time>`

export function citations(lang:Lang,key:'hostinger'|'pluto'){
 const {t}=ui(lang)
 return `<p class="study-source">${source(key,key==='hostinger'?'Hostinger':'Pluto Security')} <span>${t('Publicerad','Published')} ${when(lang,data[key].published)}</span> <span>${t('Kontrollerad','Checked')} ${when(lang,data.checked)}</span></p>`
}
function circle(lang:Lang){
 return `<div class="ratio-ring"><svg aria-hidden="true" viewBox="0 0 140 140"><circle r="61" cx="70" cy="70" fill="none" stroke="var(--strong)" stroke-width="11"/><circle r="61" cx="70" cy="70" fill="none" stroke="var(--accent)" stroke-width="11" stroke-dasharray="${h.share} ${100-h.share}" pathLength="100" transform="rotate(-90 70 70)"/></svg><strong>${pct(lang,h.share)}</strong></div>`
}
export function miniStats(lang:Lang){
 const {t,link}=ui(lang)
 return `<section class="wrap study-mini">${circle(lang)}<div><div class="over">${t('Mätning · 9 december 2026','Measurement · 9 December 2026')}</div><h2>${t('Hur långt har webben kommit?','How far has the web come?')}</h2><p>${t('Av 247,1 miljoner domäner som svarade över HTTPS erbjöd 72,4 % postkvantstöd för nyckelutbytet.','Of 247.1 million domains responding over HTTPS, 72.4% offered post-quantum key exchange.')}</p>${citations(lang,'hostinger')}</div>
 ${link('statistics',t('Se statistiken','Explore the data')+icon('ArrowRight',17),'btn secondary')}</section>`
}

export function studies(lang:Lang){
 const {t,link,cta}=ui(lang)
 const millions=(x:number)=>format(lang,x)+' '+t('miljoner','million')
 const category=(label:string,value:number)=>`<div class="stat-line"><strong>${label}</strong>${[value,100-value].map((n,i)=>`<div class="stat-series" data-share="${i}" ${i?'hidden':''}><progress max="100" value="${n.toFixed(1)}" aria-label="${label} · ${i?t('Utan stöd','Without support'):t('Med stöd','With support')}" aria-valuetext="${pct(lang,n)}"></progress><b>${pct(lang,n)}</b></div>`).join('')}</div>`
 const group=(n:number,title:string,detail:string,action='')=>`<article class="panel number-panel"><small>${format(lang,n,0)} ${t('av','of')} ${p.companies} ${t('företag','companies')}</small><strong>${pct(lang,100*n/p.companies,0)}</strong><h3>${title}</h3><p>${detail}</p>${action}</article>`
 return `<section class="study-hero panel">
 ${circle(lang)}
 <div><span class="over">HTTPS · ${when(lang,h.completedBy)}</span>
 <h2>${t('Nyckelutbyte med postkvantstöd','Post-quantum key exchange')}</h2>
 <p>${t('Hostinger undersökte','Hostinger examined')} ${millions(h.domainsMillions)} ${t('domäner. Av dem svarade','domains. Of those,')} <strong>${millions(h.httpsMillions)}</strong> ${t('över HTTPS. Det är den grupp som procenttalen gäller.','responded over HTTPS. The percentages refer to this group.')}</p>
 <div class="ratio-legend">
 <div><b>${millions(h.offeringMillions)} · ${pct(lang,h.share)}</b>${t('Erbjöd postkvantnyckelutbyte','Offered post-quantum key exchange')}</div>
 <div><b>${millions(h.otherMillions)} · ${pct(lang,100-h.share)}</b>${t('Saknade sådant stöd i mätningen','No such support in this measurement')}</div>
 </div>
 ${citations(lang,'hostinger')}</div></section>
 <aside class="study-aside">${icon('Info',20)}<p>${t('Utanför HTTPS-gruppen uppskattade Hostinger att ungefär 15 miljoner webbplatser bara använde okrypterad HTTP. Övriga domäner som inte svarade över HTTPS kan ha varit inaktiva eller använt en annan adress, till exempel www.','Outside the HTTPS group, Hostinger estimated that about 15 million sites used plain HTTP only. Other domains that did not respond over HTTPS may have been inactive or used a different address, such as www.')}</p></aside>
 <section class="study-major"><h2>${t('Skillnader mellan toppdomäner','Differences by top-level domain')}</h2>
 <p>${t('Jämför generiska toppdomäner som .com och .net med nationella toppdomäner. En domänändelse säger inte var användarna eller servern finns.','Compare generic top-level domains such as .com and .net with country-code domains. A suffix does not identify the location of users or servers.')}</p>
 <div class="panel graph">
 <div class="actions js" role="group" aria-label="${t('Postkvantstöd för nyckelutbyte','Post-quantum key exchange support')}">${button('show-pq',t('Med stöd','With support'),'btn small secondary','aria-pressed="true"')}${button('show-other',t('Utan stöd','Without support'),'btn small secondary','aria-pressed="false"')}</div>
 <div id="stat-chart" aria-live="polite">
 ${category(t('Generiska','Generic'),h.generic)}${category(t('Nationella','Country-code'),h.countryCode)}
 <h3>${t('Fyra nationella exempel','Four country-code examples')}</h3>
 ${h.examples.map(([k,v])=>category(String(k),Number(v))).join('')}</div></div>
 ${citations(lang,'hostinger')}
 <div class="study-notes"><div><h3>${t('Urval och metod','Sampling and method')}</h3><p>${t('Huvudmätningen slutfördes senast 9 december 2026. Hostinger testade domänen utan www. En del resultat för servrar med trafikbegränsning uppskattades från ett långsammare stickprov. För nationella toppdomäner användes publika certifikatloggar, så urvalet är ofullständigt.','The main survey was complete by 9 December 2026. Hostinger tested bare domains without www. Some results for rate-limited servers were estimated from a slower sample. Public certificate logs provided the country-code domain list, so coverage is incomplete.')}</p></div><div><h3>${t('Så läser du siffrorna','How to read the figures')}</h3>
 <p>${t('Antalen har avrundats var för sig. Därför blir summan 247,2 miljoner medan källan redovisar 247,1 miljoner totalt. Andelen gäller domäner, oavsett hur mycket trafik de får.','Counts are individually rounded. They add up to 247.2 million while the source reports 247.1 million in total. Every domain counts equally regardless of traffic.')}</p></div></div></section>
 <section class="study-major"><span class="over">Fortune 500 · ${when(lang,p.published)}</span><h2>${t('Webb och e-post hos Fortune 500-företag','Web and email security in the Fortune 500')}</h2>
 <p>${t('Pluto Security undersökte','Pluto Security examined')} ${format(lang,p.sites,0)} ${t('webbplatser hos 495 företag i Fortune 500. Ett enda fynd kunde räcka för att företaget skulle ingå i en kategori.','sites across 495 Fortune 500 companies. A single observation could place a company in a category.')}</p>
 <div class="grid trio">
 ${group(p.rsaCertificate,t('RSA i certifikat','RSA certificates'),t('Minst en webbplats visade ett certifikat med en publik RSA-nyckel.','At least one site presented a certificate with an RSA public key.'))}
 ${group(p.missingExchange,t('Lucka i nyckelutbytet','Gaps in key exchange'),t('Minst en webbplats saknade stöd för postkvantnyckelutbyte.','At least one site lacked post-quantum key exchange support.'))}
 ${group(p.publishedDKIM,t('E-postsignering','Email signing'),t('Företaget hade publicerat en RSA-nyckel för DKIM i DNS. Det visar inte om den används för att signera e-post.','The company published an RSA key for DKIM in DNS. This does not confirm whether it signs email with that key.'),link('dkim',t('Kontrollera DKIM','Check DKIM')+icon('ArrowRight',17),'textlink'))}
 </div>${citations(lang,'pluto')}
 <div class="study-takeaway"><h3>${t('Vad betyder det för din domän?','What does this mean for your domain?')}</h3>
 <p>${t('Samma tjänst kan ha ett klassiskt certifikat och ändå erbjuda ett hybridnyckelutbyte. Företagen kan ingå i flera kategorier. Procentsatserna går varken att summera eller att jämföra direkt med Hostingers domänmätning.','A service can use a traditional certificate and offer hybrid key agreement. A company can appear in more than one category. These shares cannot be added or compared directly with Hostinger’s domain survey.')}</p>
 <p>${t('QReady visar vad som förhandlades i en enskild anslutning. Den här statistiken är en daterad ögonblicksbild och påverkar inte din rapport.','QReady reports what one connection negotiated. These dated statistics do not affect your report.')}</p><div class="actions">${cta('home',t('Testa en domän','Check a domain'))}${link('tls')}</div></div></section>`
}
