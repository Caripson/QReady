import {type Lang,ui,icon,button,systems,github} from '../shared'
import {toolVersion} from '../../core/model'
import {escapeHTML as e} from '../../core/export'
type System=typeof systems[number]
export function platform(lang:Lang,id:System){
 const {t,n,link,cta}=ui(lang),win=id==='windows',mac=id==='macos'
 const name=`QReady-${toolVersion}-${id}-amd64.${win||mac?'zip':'tar.gz'}`
 const runtime=win?'.\\QReady.ps1':'/bin/sh ./qready-'+id+'.sh'
 const out=t('resultat','results')
 const verify=win?'Get-FileHash -Algorithm SHA256 -LiteralPath .\\'+name:(mac?'shasum -a 256 ':'sha256sum ')+name
 const run=win?`${runtime} -Mode Demo -Language ${lang} -OutputDirectory .\\${out}`:`${runtime} demo --lang ${lang} --out ./${out}`
 const code=(s:string)=>`<div class="code"><code>${e(s)}</code>${button('copy-code',icon('Copy',16)+t('Kopiera','Copy'),'btn small secondary js')}</div>`
 const status=t('Förhandsversion för lokal granskning. Inget publikt installationspaket har godkänts.','Preview for local review. No public install package has been approved.')
 return `<div class="reading"><div class="facts"><span>${icon('Clock3')}10 min</span><span>IT · ${win?'PowerShell 7': 'Terminal · /bin/sh'}</span><span>v${toolVersion}</span></div>
 <p class="feedback">${status}</p>${cta('report',t('Prova utan terminal','Try without a terminal'))}
 <h2>1. ${t('Kontrollera stödet','Check support')}</h2><p>${t('Provmatris','Test matrix')} · ${win?'Windows 11 x64 · PowerShell 7':mac?'macOS · Intel x64 / Apple Silicon arm64':'Ubuntu LTS / Debian · x64 / arm64'}. ${t('Koden nedan visar x64. Välj alltid samma arkitektur, verktyg och version som i verifieringsunderlaget.','Commands below use x64. Match the architecture, tools and version to the verification record.')}</p>
 <p><a href="${github}/blob/main/scripts/${win?'QReady.ps1':'qready-'+id+'.sh'}">${t('Granska startskriptet','Review launcher')}</a> · ${link('changes')}</p>
 <h2>2. ${t('Verifiera arkivet','Verify archive')}</h2><p>${t('Kontrollera hela SHA-256-värdet mot listan för samma release. Det räcker inte för att bekräfta utgivaren. Verifiera även byggintyget. Avbryt om uppgifter saknas eller avviker.','Compare the complete SHA-256 value with the same release. A checksum alone cannot identify the publisher. Also verify the build attestation. Stop on any mismatch or missing information.')}</p>${code(verify)}${code('gh attestation verify '+name+' --repo Caripson/QReady')}
 <h2>3. ${t('Packa upp och läs','Extract and inspect')}</h2><p>${win?t('Välj Extrahera alla.','Choose Extract All.'):mac?t('Packa upp i Finder.','Extract in Finder.'):t('Använd arkivhanteraren.','Use your archive manager.')} ${t('Välj en egen skrivbar mapp. Läs skriptet och öppna mappen i terminalen. Kör som vanlig användare.','Choose a writable folder. Inspect the script and open the folder in your terminal. Run as a regular user.')}</p>
 <h2>4. ${t('Kör ett exempel','Run a sample')}</h2>${code(run)}<p>${t('Öppna','Open')} <code>${out}/report.html</code>. ${t('Två av fyra kontroller ska vara bedömda. Arkiv och äldre integration saknar underlag.','Two of four checks should be assessed. The archive and legacy integration lack evidence.')} ${link('t2',t('Läs in','Import')+' '+out+'/report.json')}</p>
 <h2>5. ${t('Välj omfattning','Select scope')}</h2>${code(win?runtime+' -Mode Preview -Language '+lang+' -InputFile .\\example.pem -OutputDirectory .\\'+out+'2':runtime+' preview --lang '+lang+' --file ./example.pem --out ./'+out+'2')}<p>${t('Förhandsvisningen läser inte filen. Använd bara tillåtna publika certifikat och filtrerad metadata. En nätanslutning kräver ett separat val.','Preview does not read the file. Only use authorised public certificates and filtered metadata. Network access is separate.')}</p>
 <h2>6. ${t('Felsök och avsluta','Troubleshoot and finish')}</h2><p>${t('Om körningen blockeras, följ organisationens policy och be IT om hjälp. Vid behörighetsfel, välj en ny skrivbar mapp. Saknat mätstöd, tidsgräns eller ogiltigt certifikat lämnar resultatet öppet.','If blocked, follow your organisation’s policy and ask IT. For permission errors, choose a new writable directory. Missing measurement support, timeout or an invalid certificate leaves the check unverified.')}</p><p>${t('Rensa visaren. Radera uppackad mapp och rapporter när de inte behövs. Behåll originalet om ni ska jämföra senare.','Clear the viewer. Delete the extracted folder and reports when no longer needed. Keep the original for future comparisons.')}</p>
 ${cta('t4')}<p>${link('method')} · ${t('Kontrollerad 26 december 2026','Checked 26 December 2026')}</p></div>`
}
