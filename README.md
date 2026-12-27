# QReady

[![Quality](https://github.com/Caripson/QReady/actions/workflows/quality.yml/badge.svg?branch=main)](https://github.com/Caripson/QReady/actions/workflows/quality.yml) [![Publish Pages](https://github.com/Caripson/QReady/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/Caripson/QReady/actions/workflows/pages.yml)

**Check what protects a connection. Learn what to verify next.**

QReady helps you test TLS, interpret certificates and plan a transition to post-quantum cryptography. Start with a fictional contract, test your browser or inspect a report on your device.

Med QReady kan du testa TLS, tolka certifikat och planera övergången till postkvantkryptografi. Börja med ett fiktivt avtal, testa webbläsaren eller granska en rapport på din dator.

[English](https://caripson.github.io/QReady/en/) · [Svenska](https://caripson.github.io/QReady/sv/) · [Download 0.1.0 preview](https://github.com/Caripson/QReady/releases/tag/v0.1.0) · [Apache 2.0](LICENSE) · Created by Johan Caripson · Skapat av Johan Caripson

## Start here · Börja här

| English | Svenska |
| --- | --- |
| [Test your browser](https://caripson.github.io/QReady/en/#browser) | [Testa webbläsaren](https://caripson.github.io/QReady/sv/#browser) |
| [Check a domain](https://caripson.github.io/QReady/en/) | [Testa en domän](https://caripson.github.io/QReady/sv/) |
| [What is Q-day?](https://caripson.github.io/QReady/en/q-day/) | [Vad är Q-day?](https://caripson.github.io/QReady/sv/q-day/) |
| [Get a plan in six questions](https://caripson.github.io/QReady/en/checks/quick-check/) | [Få en plan med sex frågor](https://caripson.github.io/QReady/sv/tester/snabbtest/) |
| [Read a TLS report](https://caripson.github.io/QReady/en/guides/tls/) | [Tolka en TLS-rapport](https://caripson.github.io/QReady/sv/guider/tls/) |
| [Check a DKIM key](https://caripson.github.io/QReady/en/checks/dkim/) | [Kontrollera en DKIM-nyckel](https://caripson.github.io/QReady/sv/tester/dkim/) |
| [Explore a sample report](https://caripson.github.io/QReady/en/report/) | [Öppna en exempelrapport](https://caripson.github.io/QReady/sv/rapport/) |
| [All checks and exercises](https://caripson.github.io/QReady/en/checks/) | [Alla tester och övningar](https://caripson.github.io/QReady/sv/tester/) |

### What the checks cover

- **Browser** checks key agreement on the connection to QReady through AWS CloudFront. It needs no installation, account or domain test credit.
- **Domain** uses GitHub sign-in. A basic test makes one TLS connection. Advanced mode compares up to six profiles and inspects the certificate chain. You have seven days to verify the exact hostname with a DNS TXT record. Remove the record once verified. The same account can retest that hostname for seven more days. Both modes share five tests in any seven-day period.
- **Files** stay on your device. Inspect a public X.509 certificate, a DKIM TXT record, a CycloneDX 1.6 CBOM or a QReady report. Compare reports, edit a plan and preview the PDF before sharing. Print uses the same pages.

One TLS handshake shows what one client and one endpoint negotiated. Read key agreement, the certificate’s public key and its issuer signature separately. A DNS key alone cannot verify a sent message.

### Vad testerna visar

- **Webbläsare** visar nyckelutbytet på anslutningen till QReady via AWS CloudFront. Ingen installation eller inloggning behövs. Domänkvoten påverkas inte.
- **Domän** kräver GitHub-inloggning. Grundtestet gör en TLS-anslutning. Fördjupat test jämför upp till sex profiler och granskar certifikatkedjan. Du har sju dygn på dig att verifiera värdnamnet med en TXT-post i DNS. Ta sedan bort posten. Samma konto kan testa värdnamnet igen i sju dygn efter verifieringen. Lägena delar på fem tester under sju rullande dygn.
- **Filer** stannar på din enhet. Granska ett publikt X.509-certifikat, en DKIM-post, en CycloneDX 1.6 CBOM eller en QReady-rapport. Jämför rapporter, redigera en plan och granska PDF-filen före delning. Utskriften använder samma sidor.

En TLS-anslutning visar vad en klient och en server valde vid mättillfället. Granska nyckelutbytet, certifikatets publika nyckel och utfärdarens signatur var för sig. En nyckel i DNS visar inte om ett mejl har signerats.

## Run locally · Kör lokalt

[Build and platform evidence](docs/verification.md) · [Release history](CHANGELOG.md) · [Known limitations](docs/testing.md)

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
go run ./cli demo --out ./results --lang en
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

The site audit checks the [sitemap](https://caripson.github.io/QReady/sitemap.xml), navigation, language pairs, headings, social cards and structured data in the generated HTML. The Playwright suite uses synthetic examples, controlled browser routes and loopback. The optional adapter tests run without AWS. See [release and rollback](docs/release.md), [testing](docs/testing.md), [security](SECURITY.md) and [contributing](CONTRIBUTING.md).

## Design and data

- `site/` contains paired Swedish and English routes. `core/` contains browser-side rules, file readers and exports. `rules/assessment.json` is shared with the Go client. The report carries the rule version and digest.
- `internal/client/` contains the offline CLI, loopback viewer, browser offer, one TLS measurement and explicit DKIM selector lookups. `schemas/` defines accepted formats. All committed examples are synthetic.
- The [statistics](https://caripson.github.io/QReady/en/statistics/) are dated external observations. The underlying [data](site/content/measurements.json) preserves the denominators. They never influence local findings.
- GitHub Pages serves static resources. Entered answers and reports stay in the tab unless you explicitly save, copy or print. The optional handoff sends just a hostname to a local window. The DNS resolver and authorised TLS peer see their respective queries. A lookup never sends mail. No tracking, cookies, external fonts or local storage are used by QReady. [Privacy](https://caripson.github.io/QReady/en/privacy/) · [Integritet](https://caripson.github.io/QReady/sv/integritet/)
- The [hosted TLS pilot](aws/README.md) uses AWS in Northern Virginia and a global CloudFront distribution. GitHub may use cookies on its own site. No workflow deploys AWS resources. Only the public endpoint and GitHub client ID belong in the site configuration.

The default development language is English. Public content, reports and support paths are available in English and Swedish. [Apache-2.0](LICENSE) · [Notice](NOTICE) · [Commercial use](COMMERCIAL.md) · [Third-party notices](THIRD_PARTY.md)
