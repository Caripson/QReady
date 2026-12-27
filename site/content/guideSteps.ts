import { base, source, type Lang, ui } from '../shared'
import type { Guide } from './guides'

type Walkthrough = {
  steps: [string, string, string]
  heading: string
  explanation: string
  more: string
}

function walkthrough(lang: Lang, id: Guide): Walkthrough {
  const { t, link } = ui(lang)
  switch (id) {
    case 'first':
      return {
        steps: [
          t(
            'Välj en uppgift i avtalet, till exempel ett pris. Om priset blev offentligt om fem år, vem skulle påverkas?',
            'Pick one detail in the contract, such as a price. If it became public in five years, who would be affected?',
          ),
          t(
            'Följ ett undertecknat avtal. Finns en kopia i mejlen, hos den som sköter signeringen eller i ett arkiv?',
            'Trace a signed contract. Is there a copy in an inbox, with the signing provider or in an archive?',
          ),
          t(
            'Välj den kopia du vet minst om. Bestäm vem som ska ta reda på hur den skyddas och när du vill ha svar.',
            'Choose the copy you know least about. Decide who will check how it is protected and when you need an answer.',
          ),
        ],
        heading: t('Ett avtal kan behöva två olika skydd', 'A contract can need two kinds of protection'),
        explanation: t(
          'Priset kan vara hemligt tills nästa upphandling. Ni kan behöva bevisa vem som skrev under långt senare. Sätt ett datum för sekretessen och ett för hur länge underskriften ska kunna kontrolleras.',
          'The price may be sensitive until the next tender. You may need to prove who signed the contract years later. Record one date for confidentiality and another for how long the signature must remain verifiable.',
        ),
        more: link('p2') + link('map'),
      }
    case 'map':
      return {
        steps: [
          t(
            'Ge tjänsten ett påhittat namn i mallen nedan. Ange ansvarig roll och hur länge uppgifterna behöver skydd.',
            'Give the service a fictional name in the template below. Enter the owner’s role and how long the data needs protection.',
          ),
          t(
            'Beskriv vägen i fältet System. Skriv till exempel ”Webbläsare → signering → arkiv”. Markera var en leverantör tar över.',
            'Use the System field to describe the path. Try “Browser → signing service → archive”. Mark where another provider takes over.',
          ),
          t(
            'Koppla varje uppgift till en källa och ett datum. Saknas en källa, skriv vem som ska ta fram den och när.',
            'Give each finding a source and date. If evidence is missing, record who will obtain it and by when.',
          ),
        ],
        heading: t('Vem skyddar nästa anslutning?', 'Who protects the next connection?'),
        explanation: t(
          'Om en proxy avslutar TLS och öppnar en ny anslutning till arkivet görs två separata nyckelutbyten. Ett test från webbläsaren kan bara beskriva den första sträckan. Be den som driver proxyn om ett daterat underlag för nästa.',
          'A proxy that terminates TLS and opens another TLS connection to an archive performs a separate key exchange on each leg. A browser check can describe only the first leg. Ask the proxy operator for dated evidence about the second.',
        ),
        more: link('ask') + source('inventory', t('NIST om inventering', 'NIST on inventories')),
      }
    case 'ask':
      return {
        steps: [
          t(
            'Ange vilken version ni kör, var den finns och vilken anslutning frågan gäller. Be om ett besked för just er installation.',
            'Name the version you run, where it is deployed and which connection matters. Ask for an answer that applies to that installation.',
          ),
          t(
            'Be leverantören visa vad som är påslaget i dag, vad som kräver uppgradering och vad som händer med äldre klienter.',
            'Ask what is enabled today, what requires an upgrade and how older clients behave.',
          ),
          t(
            'Bestäm tillsammans hur ni ska prova. Skriv in en ansvarig roll, ett underlag och ett datum för uppföljning i mallen.',
            'Agree on a test. Use the template to record an owner, the evidence you expect and a follow-up date.',
          ),
        ],
        heading: t('Ett svar som går att kontrollera', 'An answer you can verify'),
        explanation: t(
          'Be om en avidentifierad rapport med datum, klientversion, förhandlad TLS-grupp och certifikatets signaturalgoritm. Om leverantören bara visar en lista över möjliga grupper, fråga vilken grupp som valdes i provet.',
          'Request a redacted report with the date, client version, negotiated TLS group and certificate signature algorithm. If the supplier lists possible groups, ask which one the test connection used.',
        ),
        more: link('tls') + link('action'),
      }
    case 'action':
      return {
        steps: [
          t(
            'Inom 30 dagar väljer ni en tjänst och en ansvarig. Skriv upp vad ni vet om varje kopia av avtalet och vilken uppgift ni behöver först.',
            'By day 30, select a service and name an owner. List what you know about each copy of the contract and the first question you need answered.',
          ),
          t(
            'Inom 60 dagar provar ni med en ny och en äldre klient i en godkänd testmiljö. Spara resultaten med datum och version.',
            'By day 60, try a current client and an older one in an approved test environment. Save each result with the date and version.',
          ),
          t(
            'Inom 90 dagar jämför ni resultaten. Skriv ned vad som kan införas, vad som kräver mer arbete och vem som fattar beslutet.',
            'By day 90, compare results. Record what you can roll out, what needs more work and who will make the decision.',
          ),
        ],
        heading: t('Bestäm i förväg vad som räknas som klart', 'Define success before the trial'),
        explanation: t(
          'Ett möjligt villkor är att den nya klienten väljer en hybridgrupp och att den äldre klarar det avtalade arbetsflödet. Spara ett eget resultat för varje klient. Om överföringen till arkivet ännu saknar mätning får den en ny ansvarig och ett eget datum.',
          'For example, the new client must negotiate a hybrid group and the older client must complete the agreed workflow. Keep separate results for each. If the transfer to the archive remains untested, give it its own owner and date.',
        ),
        more: link('repeat') + link('method'),
      }
    case 'inventory':
      return {
        steps: [
          t(
            'Leta upp tjänsten i listan över komponenter. I exempelfilen heter den Service A och har identifieraren service-A.',
            'Find the service in the component list. The example uses Service A with the identifier service-A.',
          ),
          t(
            'Följ tjänstens beroenden. I exemplet leder algorithm-1 till X25519MLKEM768 och algorithm-2 till ECDSA.',
            'Follow the service dependencies. In the example, algorithm-1 leads to X25519MLKEM768 and algorithm-2 to ECDSA.',
          ),
          t(
            'Jämför uppgifterna med en daterad anslutningsrapport. Markera vilka delar som bara finns i inventeringen.',
            'Compare the list with a dated connection report. Flag anything that appears only in the inventory.',
          ),
        ],
        heading: t('Så hänger fälten i en CBOM ihop', 'How CBOM fields fit together'),
        explanation: t(
          'I CycloneDX 1.6 pekar <code>dependencies[].dependsOn</code> på komponenternas <code>bom-ref</code>. Fältet <code>primitive</code> anger algoritmens uppgift. Här betyder <code>key-agree</code> nyckelutbyte och <code>signature</code> signering. QReady läser ett urval av fälten. Öppna originalfilen för att följa beroendena.',
          'In CycloneDX 1.6, <code>dependencies[].dependsOn</code> points to component <code>bom-ref</code> values. The <code>primitive</code> field describes the algorithm’s purpose. Here, <code>key-agree</code> means key agreement and <code>signature</code> means signing. QReady reads a subset of the fields. Follow the dependencies in the original file.',
        ),
        more: `<a href="${base}examples/example.cbom.json" download>${t('Hämta exemplet', 'Download example')} (JSON)</a>${source('cbom', 'CycloneDX 1.6')}${link('report')}`,
      }
    case 'repeat':
      return {
        steps: [
          t(
            'Spara första rapporten oförändrad. Anteckna värdnamn, port, testläge, klientversion och tidpunkt på en säker plats.',
            'Keep the original report unchanged. Record the hostname, port, test mode, client version and time in a secure place.',
          ),
          t(
            'Upprepa provet med samma förutsättningar så långt det går. Anteckna om klient, nätverk eller regler har ändrats.',
            'Repeat the check under the same conditions where possible. Record changes to the client, network or rules.',
          ),
          t(
            'Öppna Jämför två mätningar och välj exempelparet eller egna filer. Läs först vilka kontroller som ingår i båda.',
            'Open Compare two reports and choose the sample pair or your own files. First identify which checks appear in both.',
          ),
        ],
        heading: t('När resultatet ändras', 'When a result changes'),
        explanation: t(
          'En ny klient kan erbjuda en hybridgrupp som den gamla saknade. Servern kan då välja en annan grupp utan att någon har ändrat servern. Jämför datumen, klientens erbjudande och den valda gruppen innan ni tillskriver en uppgradering effekten.',
          'A new client may offer a hybrid group that an older one lacked. The server can then choose a different group even if its own settings are unchanged. Compare dates, client offers and negotiated groups before attributing the result to an upgrade.',
        ),
        more: link('method') + link('tls'),
      }
    case 'tls':
      return {
        steps: [
          t(
            'Börja med vilken anslutning som testades. Domäntestet använder QReadys klient. Webbläsartestet använder din egen anslutning till QReady.',
            'Identify the connection being measured. A domain test uses QReady’s client. The browser test examines your own connection to QReady.',
          ),
          t(
            'Läs gruppen för nyckelutbytet. Den visar vilken metod parterna använde för att skapa en gemensam hemlighet.',
            'Read the negotiated key exchange group. It shows how the two parties established a shared secret.',
          ),
          t(
            'Titta sedan på certifikatet. Skilj serverns publika nyckel från den signatur som utfärdaren satte på certifikatet.',
            'Next, inspect the certificate. Distinguish the server’s public key from the signature the issuer placed on the certificate.',
          ),
        ],
        heading: t('Fyra rader i samma TLS-rapport', 'Four lines from the same TLS report'),
        explanation: t(
          'Webbläsaren eller testklienten erbjuder flera alternativ. Under en TLS 1.3-förhandling väljer servern bland dem. I exempelrapporten för Tjänst A betyder raderna följande.',
          'The browser or test client offers several options. The server chooses from them during the TLS 1.3 handshake. Here is how to read the sample report for Service A.',
        ),
        more: link('report') + source('mlkem', 'NIST FIPS 203') + source('http2', 'HTTP/2 · RFC 9113'),
      }
  }
}

function sessionRows(lang: Lang) {
  const { t } = ui(lang)
  const rows = [
    [
      'X25519MLKEM768',
      t(
        'Nyckelutbytet kombinerar klassisk X25519 med den postkvantbaserade metoden ML-KEM-768. Det gäller den här anslutningen.',
        'Key agreement combines traditional X25519 with the post-quantum mechanism ML-KEM-768 for this connection.',
      ),
    ],
    [
      'ECDSA-SHA256',
      t(
        'Utfärdaren signerade servercertifikatet med ECDSA och SHA-256. Signaturen är klassisk även när anslutningen har ett hybridnyckelutbyte.',
        'The issuer signed the server certificate using ECDSA and SHA-256. This traditional signature authenticates the certificate.',
      ),
    ],
    [
      'TLS_AES_256_GCM_SHA384',
      t(
        'Kryptosviten anger AES-256-GCM för att kryptera trafiken och upptäcka ändringar. SHA-384 är hashfunktionen i TLS 1.3:s nyckelschema. Gruppen för nyckelutbytet visas på en egen rad.',
        'The cipher suite uses AES-256-GCM to encrypt traffic and detect changes. SHA-384 is the hash in the TLS 1.3 key schedule. The key exchange group has its own field.',
      ),
    ],
    [
      'h2',
      t(
        'Parterna valde HTTP/2 genom ALPN. TLS-versionen är fortfarande 1.3. Testet hämtar ingen webbsida från domänen.',
        'The peers chose HTTP/2 using ALPN. The TLS version is still 1.3. The test does not fetch a web page from the domain.',
      ),
    ],
  ]
  return `<dl class="guide-fields">${rows.map(([key, value]) => `<div><dt><code>${key}</code></dt><dd>${value}</dd></div>`).join('')}</dl>`
}

export function guideSteps(lang: Lang, id: Guide) {
  const { t } = ui(lang)
  const content = walkthrough(lang, id)
  const steps = `<h2 id="steps">${t('Så gör du', 'What to do')}</h2><ol class="guide-steps">${content.steps.map((step) => `<li>${step}</li>`).join('')}</ol>`
  const detail = `<h2 id="details">${content.heading}</h2><p>${content.explanation}</p>${id === 'tls' ? sessionRows(lang) : ''}<p class="guide-links">${content.more}</p>`
  return { steps, detail, heading: content.heading }
}
