# Contribute · Bidra

**Created by Johan Caripson · Skapat av Johan Caripson**

## English

Start with [an issue](https://github.com/Caripson/QReady/issues/new/choose) in English or Swedish. Private security reports belong in [Security](SECURITY.md). Use invented records and reserved examples only. Do not include real domains, customer reports, mail headers, log files, credentials or identifiable screenshots.

A good first task might clarify a technical term in both languages, check keyboard focus on a narrow screen, add a synthetic missing-evidence example or write a regression test for an empty file.

1. Fork, branch from `main` and install with `npm ci`. Follow [the build steps](README.md#verification).
2. Keep content IDs, routes, navigation, errors, exports and both translations aligned. Use plain language. For data changes include the primary URL, publication date, date checked, measured population, rounding and limitations.
3. When a rule changes, update its evidence, identifier, version, tests and [changelog](CHANGELOG.md). Compare a prior report and explain which results are no longer comparable. For dependencies commit the lockfile, check licences and run `node scripts/notices.mjs`.
4. Run `npm run check` and relevant browser tests. Test a valid case, missing input and an error. Verify keyboard interaction, both themes, narrow screens and printing when relevant.
5. Open a pull request against `main` with a summary, test results and limitations. A maintainer checks the evidence and both languages before merging. Fork workflows cannot publish. Do not use privileged events to run contributor code.

Submit only material you can license under [Apache-2.0](LICENSE). Follow the [code of conduct](CODE_OF_CONDUCT.md).

## Svenska

Öppna ett [ärende](https://github.com/Caripson/QReady/issues/new/choose) på svenska eller engelska. Anmäl säkerhetsproblem [privat](SECURITY.md). Använd fiktiva exempel. Utelämna riktiga domäner, rapporter, mejlhuvuden, loggar, hemligheter och identifierande skärmbilder.

En första uppgift kan vara att förklara ett svårt ord, prova tangentbord på en smal skärm, visa ett fall med saknat underlag eller skriva ett filtest.

Gör en fork, skapa en gren från `main` och kör `npm ci`. Ändra båda språken och behåll innehålls-id. Ange primärkälla, publiceringsdatum, kontrolldatum, urval och begränsningar. Uppdatera regelversion, exempel och ändringslogg vid behov. Kör `npm run check` och berörda webbläsartester. Prova lyckat fall, saknat underlag och relevant fel. Skicka en pull request med testresultat och begränsningar. Ansvarig granskar båda språken före sammanslagning.

Bidra bara med material du kan ge ut under [Apache-2.0](LICENSE). Följ [uppförandekoden](CODE_OF_CONDUCT.md).
