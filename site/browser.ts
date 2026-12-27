import { button, host, icon, ui, url, type Lang, type T } from './shared'
import type { State } from './checks'
import { escapeHTML as e } from '../core/export'
import { hybridGroups } from '../core/details'

const hybrids: readonly string[] = hybridGroups
export const browserGroups = [...hybrids, 'X25519', 'P-256', 'P-384', 'P-521']
export const hybridGroup = (name: string) => hybrids.includes(name)
export type BrowserResult =
  | { kind: 'offer'; tls13: boolean; groups: string[] }
  | {
      kind: 'negotiated'
      protocol: 'TLS 1.2' | 'TLS 1.3'
      group: string
      cipher: string
      handshake: 'fullHandshake' | 'sessionResumed' | 'connectionReused' | ''
    }

export function browserIntro(t: T, local: boolean) {
  return local
    ? {
        title: t('Vad erbjuder <em>din webbläsare?</em>', 'What does <em>your browser offer?</em>'),
        lead: t(
          'Se vilka grupper din webbläsare erbjuder för nyckelutbyte i TLS. Testet körs på din dator.',
          'See which key exchange groups your browser offers in TLS. This test runs on your device.',
        ),
      }
    : {
        title: t('Är din webbläsare <em>kvantredo?</em>', 'Is your browser <em>quantum ready?</em>'),
        lead: t(
          'Se om anslutningen från din webbläsare till QReady använder postkvantskydd för nyckelutbytet.',
          'Check whether the connection from your browser to QReady uses post-quantum key agreement.',
        ),
      }
}

function row(title: string, value: string) {
  return `<div><dt>${title}</dt><dd>${e(value) || '—'}</dd></div>`
}

function browserFinding(t: T, o: BrowserResult) {
  if (o.kind === 'offer') {
    const hybrid = o.groups.filter(hybridGroup)
    const classic = o.groups.filter((a) => !hybridGroup(a))
    return `<div class="offer-result ${hybrid.length ? '' : 'neutral'}">
    <h2>${icon(hybrid.length ? 'CircleCheck' : 'CircleHelp', 22)}${hybrid.length ? t('Webbläsaren erbjuder postkvantstöd', 'Browser offers post-quantum support') : t('Ingen hybridgrupp observerad', 'No hybrid group observed')}</h2>
    <dl>${row('TLS 1.3', o.tls13 ? t('Erbjuds', 'Offered') : t('Ej observerat', 'Not observed'))}
    ${row(t('Hybridgrupper', 'Hybrid groups'), hybrid.join(', '))}
    ${row(t('Klassiska grupper', 'Traditional groups'), classic.join(', '))}</dl>
    <p>${t('Här visas kända grupper i webbläsarens ClientHello. Vilken grupp som används beror också på servern.', 'These are the recognised groups in the browser’s ClientHello. The server also affects which group is used.')}</p>
   </div>`
  }
  const hybrid = hybridGroup(o.group)
  const title = hybrid
    ? t('Nyckelutbyte med postkvantskydd', 'Post-quantum key agreement confirmed')
    : o.group
      ? t('Klassiskt nyckelutbyte', 'Traditional key agreement')
      : t('Nyckelutbytet är okänt', 'Key agreement unknown')
  const note = hybrid
    ? t(
        'Anslutningen till QReady kombinerade en klassisk metod med ML-KEM. Andra webbplatser kan välja en annan grupp.',
        'The connection to QReady combined a traditional method with ML-KEM. Other websites may select a different group.',
      )
    : o.group
      ? t(
          'Den här anslutningen använde en klassisk grupp. Webbläsaren kan ändå ha postkvantstöd. Servern eller en proxy kan påverka resultatet.',
          'This connection used a traditional group. Your browser may still support a hybrid group. The server or a proxy can affect the result.',
        )
      : o.handshake === 'sessionResumed' && o.protocol === 'TLS 1.2'
        ? t(
            'En tidigare TLS 1.2-session återupptogs utan nytt nyckelutbyte. Prova i ett nytt privat fönster.',
            'An earlier TLS 1.2 session resumed without a new key exchange. Try a new private window.',
          )
        : t(
            'CloudFront kunde inte ange en känd grupp för den här anslutningen. Webbläsarens stöd är därför okänt.',
            'CloudFront did not report a recognised group for this connection. Browser support is unknown.',
          )
  const kind = {
    fullHandshake: t('Ny TLS-session', 'New TLS session'),
    sessionResumed: t('Återupptagen session', 'Resumed session'),
    connectionReused: t('Befintlig anslutning', 'Existing connection'),
    '': '',
  }[o.handshake]
  return `<div class="offer-result ${hybrid ? '' : 'neutral'}" data-evidence="negotiated">
    <h2>${icon(hybrid ? 'CircleCheck' : 'Info', 22)}${title}</h2>
    <dl>${row(t('Nyckelutbyte', 'Key agreement'), o.group || t('Okänt', 'Unknown'))}
    ${row(t('TLS-version', 'TLS version'), o.protocol)}
    ${o.cipher ? row(t('Kryptosvit', 'Cipher suite'), o.cipher) : ''}
    ${kind ? row(t('Anslutning', 'Connection'), kind) : ''}</dl>
    <p>${note}</p>
  </div>`
}

export function browserPanel(lang: Lang, state: State, local: boolean, remote: boolean) {
  const { t, link } = ui(lang)
  const online = `<a href="${host}${url(lang, 'home')}#browser" class="textlink" rel="noreferrer">${t('Testa online utan installation', 'Test online without installing the app')}${icon('ArrowUpRight', 16)}</a>`
  if (!local && !remote) return `<div class="browser-card">${online}</div>`
  const result = state.browserResult
  const action = state.reading
    ? t('Mäter anslutningen…', 'Checking connection…')
    : result || state.issue
      ? t('Testa igen', 'Test again')
      : t('Testa min webbläsare', 'Test my browser')
  const notice = local
    ? t('Bara på denna dator. Ingen extern trafik.', 'On this device only. No external traffic.')
    : t(
        'Ett anrop till AWS CloudFront. Ingen installation eller inloggning behövs. Din kvot för domäntester påverkas inte.',
        'One request to AWS CloudFront. No installation or sign-in required. Your domain test quota is unaffected.',
      )
  const issue =
    state.issue === 'busy'
      ? t('Vänta sex sekunder innan du provar igen.', 'Wait six seconds before retrying.')
      : t(
          'Kunde inte mäta anslutningen. Kontrollera nätverket och försök igen.',
          'Could not measure the connection. Check your network and try again.',
        )
  return `<div class="browser-card">
  <div aria-live="polite" aria-atomic="true">${result ? browserFinding(t, result) : ''}${state.issue ? `<p class="warning" role="alert">${issue}</p>` : ''}</div>
  ${button('browser-test', icon(result || state.issue ? 'RotateCcw' : 'Monitor', 18) + action, 'btn primary js', state.reading ? 'disabled' : '')}
  <div class="scan-facts">${icon('LockKeyhole', 15)}${notice} ${local ? '' : link('privacy')}</div>
  ${local ? online : ''}</div>`
}
