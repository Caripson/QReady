# 0.1.0 preview evidence

[Source revision](https://github.com/Caripson/QReady/tree/6c8ffe85771b56cd01a12a299ca6411eecd25284) · [Release](https://github.com/Caripson/QReady/releases/tag/v0.1.0) · [Download metadata](../site/content/release.json) · 26 December 2026 UTC

This record covers the downloadable 0.1.0 clients and the original Pages preview. The hosted checks were added later. [Changes since the preview](../CHANGELOG.md) · [Current Pages source](https://caripson.github.io/QReady/revision.txt) · [Latest verification runs](https://github.com/Caripson/QReady/actions/workflows/quality.yml)

| Check | Evidence |
| --- | --- |
| [Quality](https://github.com/Caripson/QReady/actions/runs/52008896385) | 17 Node checks, Go and AWS adapter tests, 71 URLs and 87 browser tests passed. Browser-specific exclusions are in the job log. |
| [Build and verify clients](https://github.com/Caripson/QReady/actions/runs/52008896567) | Two package runs produced the same hashes. The client jobs passed before GitHub issued attestations. |
| macOS | macOS 15 Intel and Apple Silicon. The released Intel archive also passed on macOS 13.7.8 with the loopback viewer, both languages, offline example, import, comparison and cleanup. |
| Linux | Ubuntu 24.04 on x64 and ARM64 plus an offline, unprivileged Debian 12 x64 container without a listener. |
| Windows | Windows Server 2025 x64 and PowerShell 7. Physical Windows 11 remains open. |
| Files | The five archives and SHA256SUMS passed GitHub provenance verification for the source revision and clients.yml. Public downloads matched all six verified files byte for byte and matched GitHub’s reported SHA-256 values. |

## Public web preview

The [Pages deployment of e8e696d](https://github.com/Caripson/QReady/actions/runs/52011406365) passed [90 browser tests](https://github.com/Caripson/QReady/actions/runs/52010864980). A live check on 26 December 2026 verified the 71 sitemap pages, reciprocal guides and download digests, example files, static assets and custom 404.

Mobile Lighthouse on that deployment, three runs per language, median values. These lab measurements describe a single setup. Field results depend on the device, network and edge location.

| Language | Performance | Accessibility | Best practices | SEO | Largest contentful paint | Layout shift |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Swedish | 99 | 100 | 100 | 100 | 2.0 s | 0.037 |
| English | 99 | 100 | 100 | 100 | 1.9 s | 0.037 |

This release has no Apple notarisation or Windows Authenticode signature. Do not bypass system policy. Keep the [independent user and accessibility trials](testing.md) open until completed. The [release procedure](release.md) covers corrections and rollback. The original verified Pages deployment was [7bf954c](https://github.com/Caripson/QReady/actions/runs/52006374495).
