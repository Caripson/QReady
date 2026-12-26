# Preview and release procedure

Created by Johan Caripson · QR-03, QR-05, QR-30–36

The intended public project is [Caripson/QReady](https://github.com/Caripson/QReady), branch `main`. Site root [caripson.github.io/QReady](https://caripson.github.io/QReady/). The release owner is the repository maintainer. Only publish tested builds of this repository. Leave account-wide Pages, DNS and other repositories unchanged.

## Site

1. Confirm the Apache licence and notices. Inspect the complete staged changes and history for private material. Check out the exact proposed revision in a new directory. Follow [the build steps](../README.md#verification). Use Node 22.x, Go as specified in `go.mod` and a clean dependency install. The Pages builder uploads only `dist/QReady/`.
2. Keep the protected default branch free from force pushes and deletion. Require the Verify check for contributions. Restrict changes to publishing workflows to reviewed revisions. Pull requests use `pull_request` with read-only permissions. They have no deployment, tag, AWS or attestation rights.
3. Wait for Quality on a main push. Run Publish Pages manually from main. A successful main push at the exact SHA is required. Only the publish job has Pages and OIDC permissions. It never checks out or executes contributor code. Verify `revision.txt`, the root, both language home pages, a direct inner route, 404, sitemap, examples, reports, privacy and every download.
4. Save the commit, run URLs, checksums, tested environments, known limitations and the previous working SHA. Keep the preview label until the pilot, accessibility review and explicit release decision are complete.

## Packages

Run Build and verify clients manually at a reviewed main revision. It packages the static viewer and the unprivileged launcher, builds twice and compares digests. Native jobs open the packaged viewer, read both languages, generate examples, reimport and compare reports and verify cleanup. Debian runs offline. The isolated attestation job signs the checked archives and manifest using GitHub build provenance. The workflow cannot publish a release.

Download the exact `clients` artifact. Verify every file and the source revision, for example with `gh attestation verify FILE --repo Caripson/QReady --signer-workflow Caripson/QReady/.github/workflows/clients.yml --source-digest SHA`. Check the SHA256SUMS file with the operating system's native utility. Promote those same bytes under a new version, mark preview packages as prereleases, then verify the public release assets again. Update the version cards from this verified release and run Quality before publishing. There is no Apple notarisation or Windows Authenticode signature. Do not instruct users to bypass a warning or weaken device policy.

## Rollback and corrections

Record the current `revision.txt` before changing Pages. If delivery fails, run Publish Pages from main with `source` set to the last known good full main SHA. The workflow checks its successful main build, rebuilds with its locked dependencies and publishes the isolated project path. Verify the served revision and smoke-test both languages. If a rollback commit predates this workflow, revert the breaking change on a new branch, run Quality and publish the reviewed revert. Never rewrite public history or a version tag.

For a compromised package remove its download links, withdraw affected artifacts, publish an advisory when appropriate and release a different version. Keep the web exercises available. The separate AWS adapter has no deployment step in these workflows. To withdraw online checks, stop the dedicated Lambda and CloudFront distribution, then publish an earlier site without a configured pilot or clear the endpoint and client ID in `site/pages-service.json` and publish the reviewed change. Local builds keep `site/service.json` disabled.

## Ownership and maintenance

The maintainer triages issues, security reports and pull requests. Compare source claims with their primary sources on each release and when a standard or provider changes. Check key references and broken links quarterly. Review dependency advisories and licence notices with each update. For a changed measurement, preserve the publication date and denominator, update `site/content/measurements.json` and the related test. Update both language summaries, the source list and the changelog. For changed rules update the rule ID or version, recompute its checksum by rebuilding, rerun paired fixtures and confirm old reports stay distinguishable. Use a private report for confidential material.
