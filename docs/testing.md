# Test plan and open release checks

This repository is a preview. Record the revision, operating system, architecture, tool versions, observed result and any recovery for each release. Test using invented records. Never attach a real report, domain or mail header.

| Scope | Repeatable evidence |
| --- | --- |
| QR-01–06 | Licence, notice, contribution templates, clean checkout and read-only Quality workflow |
| QR-07–12 | Paired language links, sitemap and metadata audit, responsive views, no-script reading path, direct routes, 404, examples and sources |
| QR-10–11 | Compare JSON-LD breadcrumbs to visible links, follow the language selector to each page, check the share image sizes and verify metadata after switching languages with a populated form |
| QR-13–16 | Unknown and skipped answers, editing, language switch, supplier questions and a migration exercise |
| QR-17–20 | Certificate and inventory boundaries, static connection report, order, comparison, independent controls and missing inputs |
| QR-21 | Redaction, A4 PDF, printing, offline HTML, JSON, CSV and CycloneDX import |
| QR-22–26 | Local client, metadata allowlist, one authorised handshake, browser offer, explicit DKIM selector lookup and offline outputs |
| QR-27–30 | Native archive smoke matrix, checksum, provenance, CLI reports read by browser parser, comparison and cleanup |
| QR-23, QR-31 | Browser deep link, one explicit CORS request, edge responses without origin calls, actual negotiation separate from local offers, unknown and reused sessions |
| QR-31–32 | Data minimisation, negative inputs, third-party notices, keyboard navigation, axe and browser tests |
| QR-37–39 | Controlled OAuth return, signed paths, quota, DNS proof, address restrictions, pause, recovery and concurrency tests. Real billing data can lag. |

## Independent checks required before 1.0

- Run an unaided pilot with five beginners per language. Give them a fictional service whose data needs ten years of protection. Record time to first useful action, gaps they can explain and any confusion. At least four out of five per language should choose a relevant action within five minutes. Review the supplier and retest steps.
- Ask three technical users to verify, run and remove a client on their own test machines. Include a physical Windows 11 machine with PowerShell 7. Check blocked execution without lowering protections.
- Manually check VoiceOver, NVDA, current Safari and Edge, keyboard, 200% zoom, reduced motion, colour-independent meaning and print output. Automated checks alone cannot close this review.
- Confirm GitHub delivery and rollback. Close blocking issues and repeat failed tasks before a 1.0 decision. Record aggregate results without personal details.
- For the hosted pilot, check a basic TLS run on your own domain. Confirm it consumes one slot and grants no DNS permission. Select advanced mode and repeat a real GitHub sign-in and DNS proof on a domain you administer. Check that the TXT value survives signing out before publication. Confirm the result and count, remove the TXT record, retest the same hostname with the same account, and review the [separate operating limits](../aws/README.md). Never exercise the public endpoint for load tests.

## Pilot på svenska

Låt fem nybörjare per språk arbeta utan ledtrådar med fiktiva uppgifter. Minst fyra av fem per språk ska välja ett relevant första steg inom fem minuter. Tre tekniska användare provar kontrollsumma, start, import, jämförelse och borttagning. Anteckna tid, missförstånd, rättelse och omtest utan personuppgifter. Kontrollera även skärmläsare, tangentbord och utskrift. Beslut om 1.0 fattas efter granskning av underlaget.
