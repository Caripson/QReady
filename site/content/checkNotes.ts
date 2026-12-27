import { type Check, type Lang, type Page, ui } from '../shared'

// Keep the interpretation readable before a file is selected and without JavaScript.
export function checkNotes(lang: Lang, id: Check) {
  const { t, link } = ui(lang)
  const notes: Partial<Record<Check, [string, string, string, Page]>> = {
    t1: [
      t('Läs två fält i exempelcertifikatet', 'Read two fields in the sample certificate'),
      t(
        'Den publika nyckeln använder kurvan P-256. Signaturen är ECDSA med SHA-256. Första fältet beskriver certifikatets nyckel. Det andra berättar hur utfärdaren signerade certifikatet.',
        'The public key uses the P-256 curve. The signature uses ECDSA with SHA-256. The first field describes the certificate’s key. The second tells you how its issuer signed it.',
      ),
      t(
        'För att avgöra om en anslutning använde ett hybridnyckelutbyte behöver du även en mätning av TLS. En certifikatfil innehåller ingen sådan förhandling.',
        'To find out whether a connection used hybrid key agreement, you also need a TLS measurement. A certificate file contains no record of that negotiation.',
      ),
      'tls',
    ],
    t2: [
      t('Vad säger inventeringen om tjänsten?', 'What can an inventory tell you?'),
      t(
        'I exemplet finns X25519MLKEM768 och ECDSA. Den första metoden skapar nyckelmaterial och den andra används för signaturer. En lista över algoritmer räcker för att börja ställa frågor.',
        'The example lists X25519MLKEM768 and ECDSA. The first establishes key material and the second is used for signatures. A list of algorithms gives you a starting point for questions.',
      ),
      t(
        'Öppna en QReady-rapport om du vill följa en observation till dess källa och tidpunkt. När en CBOM saknar mätdata lämnas den faktiska användningen öppen.',
        'Open a QReady report to trace an observation to its source and time. When a CBOM lacks measurement data, actual use remains unverified.',
      ),
      'inventory',
    ],
    t3: [
      t('Hitta nyckelutbytet i rapporten', 'Find the key exchange in a report'),
      t(
        'I exemplet valde klienten och servern X25519MLKEM768 i TLS 1.3. Där ingår ML-KEM som ger postkvantstöd för nyckelutbytet. Certifikatet har en klassisk ECDSA-signatur.',
        'In this example, the client and server chose X25519MLKEM768 in TLS 1.3. Its ML-KEM component provides post-quantum protection for key agreement. The certificate has a traditional ECDSA signature.',
      ),
      t(
        'Titta också på mättiden. En sparad rapport beskriver vad som hände då. För att se vad samma tjänst använder i dag behöver du göra ett nytt test.',
        'Check the measurement time too. A saved report records what happened then. Run a fresh check to see what the same service negotiates today.',
      ),
      'tls',
    ],
    t4: [
      t('En ändring och en lucka i exempelparet', 'One change and one gap in the example pair'),
      t(
        'Den 10 december har certifikatet en ECDSA-signatur. I det fiktiva omtestet den 24 december har den bytts till ML-DSA. Båda rapporterna gäller Tjänst A.',
        'On 10 December the certificate has an ECDSA signature. In the fictional follow-up on 24 December it has changed to ML-DSA. Both reports cover Service A.',
      ),
      t(
        'Den äldre integrationen saknas däremot i den andra filen. Be om ett nytt prov för den innan du avslutar uppföljningen.',
        'The legacy integration is missing from the second file. Request a separate test for it before closing the follow-up.',
      ),
      'repeat',
    ],
  }
  const note = notes[id]
  if (!note) return ''
  const [title, example, limit, next] = note
  return `<section class="reading check-notes"><h2>${title}</h2><p>${example}</p><p>${limit}</p>
   <p>${link(next)} · ${link('method')}</p></section>`
}
