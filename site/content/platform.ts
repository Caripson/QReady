import { type Lang, ui, icon, button, systems, github, host, url } from '../shared'
import { toolVersion } from '../../core/model'
import { escapeHTML as e } from '../../core/export'
import release from './release.json'

type System = (typeof systems)[number]
type Asset = { name: string; sha256: string; size: number }

export function platform(lang: Lang, id: System) {
  const { t, link, cta } = ui(lang),
    win = id === 'windows',
    mac = id === 'macos'
  const runtime = win ? '.\\QReady.ps1' : '/bin/sh ./qready-' + id + '.sh'
  const out = t('resultat', 'results')
  const run = win
    ? `${runtime} -Mode Demo -Language ${lang} -OutputDirectory .\\${out}`
    : `${runtime} demo --lang ${lang} --out ./${out}`
  const serve = win ? runtime + ' -Mode Serve -Language ' + lang : runtime + ' serve --lang ' + lang
  const code = (s: string) =>
    `<div class="code"><code>${e(s)}</code>${button('copy-code', icon('Copy', 16) + t('Kopiera', 'Copy'), 'btn small secondary js')}</div>`
  const archs = win ? ['amd64'] : mac ? ['arm64', 'amd64'] : ['amd64', 'arm64']
  const available = release.tag === 'v' + toolVersion && /^[a-f0-9]{40}$/.test(release.source)
  const download = github + '/releases/download/' + release.tag + '/'
  const builds = available
    ? archs
        .map((cpu) => {
          const name = `QReady-${toolVersion}-${id}-${cpu}.${win || mac ? 'zip' : 'tar.gz'}`
          const artifact = (release.assets as Asset[]).find((a) => a.name === name)
          if (
            !artifact ||
            !/^[a-f0-9]{64}$/.test(artifact.sha256) ||
            !Number.isSafeInteger(artifact.size) ||
            artifact.size <= 0
          )
            throw Error('Missing client digest for ' + name)
          const verify = win
            ? 'Get-FileHash -Algorithm SHA256 -LiteralPath .\\' + name
            : (mac ? 'shasum -a 256 ' : 'sha256sum ') + name
          const title = mac
            ? cpu === 'arm64'
              ? 'Apple Silicon'
              : 'Intel'
            : cpu === 'arm64'
              ? 'ARM64'
              : 'x64'
          return `<article class="client-build"><div class="cardtop"><h3>${title}</h3><a class="btn primary small" href="${download}${name}">${icon('Download', 16)}${t('Hämta', 'Download')} · ${(artifact.size / 1048576).toLocaleString(lang, { maximumFractionDigits: 1 })} MiB</a></div>
  <p><code>${name}</code></p>
  <details><summary>${t('Visa SHA-256 och verifieringskommandon', 'View SHA-256 and verification commands')}${icon('ChevronDown', 16)}</summary>
  <p>SHA-256</p><code>${artifact.sha256}</code>${code(verify)}${code('gh attestation verify ' + name + ' --repo Caripson/QReady --signer-workflow Caripson/QReady/.github/workflows/clients.yml --source-digest ' + release.source)}</details></article>`
        })
        .join('')
    : `<p><a class="textlink" href="${github}/releases">${t('Se tillgängliga paket och byggintyg på GitHub', 'See available packages and attestations on GitHub')} ${icon('ArrowUpRight', 16)}</a></p>`
  const support = win
    ? 'Windows Server 2025 x64 · PowerShell 7'
    : mac
      ? 'macOS 15 · Intel + Apple Silicon'
      : 'Ubuntu 24.04 · x64 + ARM64 · Debian 12 x64'
  const tip = win
    ? t('Windows 11 återstår att verifiera.', 'Windows 11 testing is pending.')
    : mac
      ? t(
          'Öppna Om den här datorn. Välj Apple Silicon för M-serien.',
          'Open About This Mac. Choose Apple Silicon for M-series chips.',
        )
      : t('Välj x64 för x86_64 och ARM64 för aarch64.', 'Choose x64 for x86_64 and ARM64 for aarch64.')
  return `<div class="reading"><div class="facts"><span>${icon('Clock3')}10 min</span><span>${win ? 'PowerShell 7' : 'Terminal · /bin/sh'}</span><span>v${toolVersion} · ${t('Förhandsversion', 'Preview')}</span></div>
 <p>${t('Klienten kan testa domäner, läsa vilka TLS-grupper webbläsaren erbjuder och slå upp DKIM.', 'The app can test domains, read the TLS groups your browser offers and look up DKIM.')} ${link('report', t('Se exempelrapport', 'See sample report'))}</p>
 <p><a href="${host}${url(lang,'home')}#browser" rel="noreferrer">${t('Testa webbläsaren online utan installation','Test your browser online without installing the app')}</a></p>
 <h2>1. ${t('Välj rätt paket', 'Choose your package')}</h2><p>${t('Provat på', 'Tested on')} ${support}. ${tip}</p>
 ${builds}
 <h2>2. ${t('Verifiera arkivet', 'Verify the archive')}</h2><p>${t('Jämför hela SHA-256-värdet med kontrollsumman för din version. Bekräfta sedan byggintyget med GitHub CLI. Avbryt om uppgifter saknas eller avviker.', 'Compare the complete SHA-256 value with the checksum for your version. Verify the build attestation using GitHub CLI. Stop if anything is missing or differs.')}</p>
 <p>${available ? `<a href="${download}SHA256SUMS">SHA256SUMS</a> · <a href="${github}/releases/tag/${release.tag}">${t('Utgåva', 'Release')} ${release.tag} · ${e(release.publishedAt.slice(0, 10))}</a> · ` : ''}<a href="${github}/blob/${available ? release.source : 'main'}/scripts/${win ? 'QReady.ps1' : 'qready-' + id + '.sh'}">${t('Granska startskriptet', 'Review launcher')}</a></p>
 <h2>3. ${t('Starta den lokala visaren', 'Start the local viewer')}</h2><p>${win ? t('Välj Extrahera alla.', 'Choose Extract All.') : mac ? t('Packa upp i Finder.', 'Extract in Finder.') : t('Använd arkivhanteraren.', 'Use your archive manager.')} ${t('Välj en egen skrivbar mapp. Läs skriptet och öppna mappen i', 'Choose a writable folder. Inspect the script and open the extracted folder in')} ${win ? 'PowerShell 7' : 'Terminal'}. ${t('Kör som vanlig användare.', 'Run as a regular user.')}</p>
 ${code(serve)}
 <p>${t('Öppna adressen som skrivs ut. Välj Domän, Webbläsare eller DKIM ovanför inmatningsfältet. Domäntestet kräver tillstånd. Avsluta med Ctrl+C.', 'Open the address printed by the launcher. Choose Domain, Browser or DKIM above the input field. Domain checks require permission. Stop with Ctrl+C.')}</p>
 <h2>4. ${t('Kör ett exempel utan nätverk', 'Run an offline sample')}</h2>${code(run)}<p>${t('Öppna', 'Open')} <code>${out}/report.html</code>. ${t('Två av fyra kontroller ska vara bedömda. Arkiv och äldre integration saknar underlag.', 'Two of four checks should be assessed. The archive and legacy integration lack evidence.')} ${link('t2', t('Läs in', 'Import') + ' ' + out + '/report.json')}</p>
 <h2>5. ${t('Välj omfattning', 'Select scope')}</h2>${code(win ? runtime + ' -Mode Preview -Language ' + lang + ' -InputFile .\\example.pem -OutputDirectory .\\' + out + '2' : runtime + ' preview --lang ' + lang + ' --file ./example.pem --out ./' + out + '2')}<p>${t('Förhandsvisningen läser inte filen. Använd bara tillåtna publika certifikat och filtrerad metadata. En nätanslutning kräver ett separat val.', 'Preview does not read the file. Only use authorised public certificates and filtered metadata. Network access is separate.')}</p>
 <h2>6. ${t('Felsök och avsluta', 'Troubleshoot and finish')}</h2><p>${t('Om körningen blockeras, följ organisationens policy och be IT om hjälp. Vid behörighetsfel, välj en ny skrivbar mapp. Saknat mätstöd, tidsgräns eller ogiltigt certifikat lämnar resultatet öppet.', 'If blocked, follow your organisation’s policy and ask IT. For permission errors, choose a new writable directory. Missing measurement support, timeout or an invalid certificate leaves the check unverified.')}</p><p>${t('Rensa visaren. Radera uppackad mapp och rapporter när de inte behövs. Behåll originalet om ni ska jämföra senare.', 'Clear the viewer. Delete the extracted folder and reports when no longer needed. Keep the original for future comparisons.')}</p>
 ${cta('t4')}<p>${link('method')} · ${link('changes')}</p></div>`
}
