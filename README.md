# QReady

**Created by Johan Caripson · Skapat av Johan Caripson**

[English](https://caripson.github.io/QReady/en/) · [Svenska](https://caripson.github.io/QReady/sv/) · [Example report](https://caripson.github.io/QReady/en/report/) · [Releases](https://github.com/Caripson/QReady/releases)

QReady helps you identify data that needs long-term protection, review the evidence for one service and agree on a next step. It includes a static bilingual site and an optional local client for macOS, Windows and Linux.

**0.1.0 preview.** A self-assessment or a single observation cannot certify an organisation. You can use the site and local client without an account. Online domain checks use GitHub sign-in. Only an advanced domain check needs a DNS record.

## Try it in English

[Test your browser](https://caripson.github.io/QReady/en/#browser) without installing an app or signing in. The test shows the key exchange observed on the connection to QReady through AWS CloudFront. It uses no domain test credits.

1. [Take the quick check](https://caripson.github.io/QReady/en/checks/quick-check/) or follow [the fictional example](https://caripson.github.io/QReady/en/report/). The example assesses two of four controls. Evidence about an archive and a legacy integration is missing.
2. Use [the checks](https://caripson.github.io/QReady/en/checks/) to inspect one public certificate, a filtered inventory, an earlier report, a CycloneDX 1.6 CBOM or a public DKIM TXT value. You can compare two QReady reports. The browser reads the data in memory.
3. To check a domain [online](https://caripson.github.io/QReady/en/), select **Basic test** for one TLS connection to a public hostname. Confirm the connection and sign in with GitHub. **Advanced test** compares up to six TLS profiles and inspects the certificate path. Only this mode requires DNS control. You have seven days to add and verify the TXT record. Once verified, remove it and retest that exact hostname for seven days with the same account. Both modes share five measurements per account in seven rolling days. You can also use the local client for TLS, browser offers and DKIM lookups. A normal handshake shows what one client and one endpoint negotiated. Read key agreement, the certificate’s public key and its issuer signature separately. A DNS key alone cannot verify a sent message.
4. Save the findings and a plan. Check the preview and hide identifiers before sharing. Print uses the same locally generated PDF pages.

## Prova på svenska

[Testa din webbläsare](https://caripson.github.io/QReady/sv/#browser) utan installation eller inloggning. Testet visar vilket nyckelutbyte som användes på anslutningen till QReady via AWS CloudFront. Det påverkar inte kvoten för domäntester.

1. Gör [snabbtestet](https://caripson.github.io/QReady/sv/tester/snabbtest/) eller öppna [exempelrapporten](https://caripson.github.io/QReady/sv/rapport/). Två av fyra kontroller är bedömda. Underlag för arkiv och äldre integration saknas.
2. Läs ett publikt certifikat eller en inventering, jämför rapporter eller [granska en DKIM-post](https://caripson.github.io/QReady/sv/tester/dkim/). Använd bara uppgifter du har rätt att hantera.
3. På [startsidan](https://caripson.github.io/QReady/sv/) kan du välja **Grundtest** för en TLS-anslutning till ett publikt värdnamn. Godkänn anslutningen och logga in med GitHub. **Fördjupat test** jämför upp till sex TLS-profiler och granskar certifikatkedjan. Bara det läget kräver DNS-bevis. Du har sju dygn på dig att lägga in och verifiera TXT-posten. Ta sedan bort den. Samma konto kan testa exakt samma värdnamn i sju dygn efter verifieringen. Lägena delar på fem tester per konto under sju rullande dygn. Med den lokala klienten kan du testa TLS, se vad webbläsaren erbjuder och slå upp DKIM utan inloggning. En enskild TLS-anslutning visar bara vad som förhandlades vid det tillfället. En publicerad nyckel bevisar inte att ett mejl har signerats.
4. Granska rapporten före delning. Skriv ut eller hämta samma formgivna PDF. Spara handlingsplanen och planera omtest.

## Run locally · Kör lokalt

[Download 0.1.0](https://github.com/Caripson/QReady/releases/tag/v0.1.0) · [Build and platform evidence](docs/verification.md)

Use the [platform guides](https://caripson.github.io/QReady/en/tools/) or [guiderna på svenska](https://caripson.github.io/QReady/sv/verktyg/). Only use archives linked to a tested version. Verify the SHA-256 digest and GitHub build attestation. Respect your device’s application policy.

For a development checkout use Node.js 22.17 or newer, npm, Go 1.26.12 and Python 3.12+ for packaging. No AWS credentials or GitHub token are needed. The first dependency installation and browser download require network access.

```sh
git clone https://github.com/Caripson/QReady.git
cd QReady
npm ci
npm run build
go run ./cli serve --lang en
```

Open [English on loopback](http://127.0.0.1:4173/QReady/en/) or [svenska lokalt](http://127.0.0.1:4173/QReady/sv/). Stop with Ctrl+C. To use a different loopback port, append `--port 4180`. The optional handoff from Pages uses 4173. The static output is `dist/QReady/`, mounted under `/QReady/`.

```sh
go run ./cli help --lang sv
go run ./cli demo --out ./example-results --lang en
go run ./cli preview --file ./fixtures/example.pem
```

Use a fresh output directory for each run. Demo and file modes work offline in a downloaded client. See [English](docs/quick-en.txt) and [svenska](docs/quick-sv.txt) for commands, exit codes and cleanup.

## Verification

```sh
npm run check
go test -race ./...
(cd aws && go mod verify && go vet ./... && go test ./...)
npx playwright install --with-deps chromium firefox webkit
npm run e2e
npm run package
python3 scripts/smoke.py --keep-results
npx tsx scripts/parity.ts
```

The Playwright suite uses synthetic examples, controlled browser routes and loopback. The optional adapter tests run without AWS. See [release and rollback](docs/release.md), [testing](docs/testing.md), [security](SECURITY.md) and [contributing](CONTRIBUTING.md).

## Design and data

- `site/` contains paired Swedish and English routes. `core/` contains browser-side rules, file readers and exports. `rules/assessment.json` is shared with the Go client. The report carries the rule version and digest.
- `internal/client/` contains the offline CLI, loopback viewer, browser offer, one TLS measurement and explicit DKIM selector lookups. `schemas/` defines accepted formats. All committed examples are synthetic.
- The [statistics](https://caripson.github.io/QReady/en/statistics/) are dated external observations. The underlying [data](site/content/measurements.json) preserves the denominators. They never influence local findings.
- GitHub Pages serves static resources. Entered answers and reports stay in the tab unless you explicitly save, copy or print. The optional handoff sends just a hostname to a local window. The DNS resolver and authorised TLS peer see their respective queries. A lookup never sends mail. No tracking, cookies, external fonts or local storage are used by QReady. [Privacy](https://caripson.github.io/QReady/en/privacy/) · [Integritet](https://caripson.github.io/QReady/sv/integritet/)
- The [hosted TLS pilot](aws/README.md) uses AWS in Northern Virginia and a global CloudFront distribution. GitHub may use cookies on its own site. No workflow deploys AWS resources. Only the public endpoint and GitHub client ID belong in the site configuration.

The default development language is English. Public content, reports and support paths are available in English and Swedish. [Apache-2.0](LICENSE) · [Notice](NOTICE) · [Commercial use](COMMERCIAL.md) · [Third-party notices](THIRD_PARTY.md)
