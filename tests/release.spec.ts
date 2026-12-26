import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const release: typeof import('../site/content/release.json') = JSON.parse(
  readFileSync('site/content/release.json', 'utf8'),
)
const { version: toolVersion } = JSON.parse(readFileSync('package.json', 'utf8'))

test('QR-27–30 every platform links the attested archive and shows the matching local launch command', async ({
  page,
}) => {
  test.skip(!release.tag, 'The next release has no archives yet')
  expect(release.tag).toBe('v' + toolVersion)
  expect(release.source).toMatch(/^[a-f0-9]{40}$/)
  expect(release.assets).toHaveLength(6)
  const root = 'https://github.com/Caripson/QReady/releases/download/' + release.tag + '/'
  for (const lang of ['sv', 'en']) {
    for (const os of ['windows', 'macos', 'linux']) {
      await page.goto(lang + '/' + (lang === 'sv' ? 'verktyg' : 'tools') + '/' + os + '/')
      const guides = page.locator('main .client-build')
      const files = release.assets.filter((x) => x.name.includes('-' + os + '-'))
      expect(files).toHaveLength(os === 'windows' ? 1 : 2)
      await expect(guides).toHaveCount(files.length)
      await expect(
        page
          .locator('main .code')
          .filter({ hasText: os === 'windows' ? '-Mode Serve -Language ' + lang : ' serve --lang ' + lang }),
      ).toHaveCount(1)
      for (const file of files) {
        const guide = guides.filter({ hasText: file.name })
        expect(file.sha256).toMatch(/^[a-f0-9]{64}$/)
        await expect(guide.locator('a')).toHaveAttribute('href', root + file.name)
        await guide.locator('summary').click()
        await expect(guide.locator('details')).toContainText(file.sha256)
        await expect(guide.locator('details')).toContainText('--source-digest ' + release.source)
      }
      await expect(page.locator('main a[href="' + root + 'SHA256SUMS"]')).toHaveCount(1)
    }
  }
})
