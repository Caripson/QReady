import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const pages = 'https://caripson.github.io'
const config = JSON.parse(readFileSync('site/service.json', 'utf8'))
const dist = resolve('dist', 'QReady')

test('Browser deep link runs once per click with no domain, login, quota or local client', async ({
  page,
  context,
}) => {
  const requests: string[] = []
  const unexpected: string[] = []
  const actions = page.locator('[data-action=browser-test]')
  const result = page.locator('[data-evidence=negotiated]')
  const hybrid = {
    protocol: 'TLS 1.3',
    group: 'X25519MLKEM768',
    cipher: 'TLS_AES_128_GCM_SHA256',
    handshake: 'fullHandshake',
  }
  let data: Record<string, string> = hybrid
  let status = 200
  // The Pages job builds with the public configuration. No real network calls in CI.
  await context.route('**/*', async (r) => {
    const req = r.request()
    const u = new URL(req.url())
    if (u.origin === pages && u.pathname.startsWith('/QReady/')) {
      return r.fulfill({
        path: resolve(dist, u.pathname.slice(8) + (u.pathname.endsWith('/') ? 'index.html' : '')),
      })
    }
    if (config.endpoint && req.url() === config.endpoint + '/browser') {
      requests.push(req.method())
      expect(req.postData()).toBeNull()
      for (const h of ['cookie', 'authorization', 'referer', 'x-qready-session'])
        expect(req.headers()[h]).toBeUndefined()
      return r.fulfill({
        status,
        headers: { 'Access-Control-Allow-Origin': pages, 'Cache-Control': 'private, no-store' },
        json: data,
      })
    }
    unexpected.push(u.origin)
    return r.abort()
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(pages + '/QReady/en/#browser')
  await expect(page.locator('[data-action=browser-view]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('a[href*="127.0.0.1"],#domain-input,#consent,.github-login')).toHaveCount(0)
  expect(requests).toEqual([])
  expect(unexpected).toEqual([])
  if (!config.endpoint) {
    await expect(page.locator('.browser-card a')).toHaveAttribute('href', pages + '/QReady/en/#browser')
    await expect(actions).toHaveCount(0)
    return
  }
  await expect(actions).toHaveAccessibleName('Test my browser')
  await expect(actions).toBeInViewport()
  await expect(page.locator('.hero h1')).toBeInViewport()
  await actions.click()
  await expect(result).toContainText('Post-quantum key agreement confirmed')
  await expect(result).toContainText('X25519MLKEM768')
  await expect(result).toContainText('New TLS session')
  await page.getByRole('link', { name: 'Svenska', exact: true }).first().click()
  await expect(result).toContainText('Nyckelutbyte med postkvantskydd')
  await expect(page).toHaveURL(pages + '/QReady/sv/#browser')
  expect(requests).toEqual(['GET'])
  await page.setViewportSize({ width: 320, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  data = { ...hybrid, group: 'X25519', handshake: 'connectionReused' }
  await actions.click()
  await expect(result).toContainText('Klassiskt nyckelutbyte')
  await expect(result).toContainText('Befintlig anslutning')
  await expect(result).not.toContainText('MLKEM')
  data = { protocol: 'TLS 1.2', group: '', cipher: '', handshake: 'sessionResumed' }
  await actions.click()
  await expect(result).toContainText('Nyckelutbytet är okänt')
  await expect(result).toContainText('utan nytt nyckelutbyte')
  data = { ...hybrid, group: 'unrecognised' }
  await actions.click()
  await expect(page.getByRole('alert')).toContainText('Kunde inte mäta')
  await expect(result).toHaveCount(0)
  data = hybrid
  status = 503
  await actions.click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(result).toHaveCount(0)
  status = 200
  await actions.click()
  await expect(result).toContainText('X25519MLKEM768')
  await page.locator('[data-action=domain-view]').click()
  await page.fill('#domain-input', 'permitted.example.com')
  await page.evaluate(() => {
    location.hash = 'browser'
  })
  await expect(actions).toHaveAccessibleName('Testa min webbläsare')
  await expect(result).toHaveCount(0)
  await actions.click()
  await expect(result).toContainText('X25519MLKEM768')
  await page.locator('[data-action=domain-view]').click()
  await expect(page.locator('#domain-input')).toHaveValue('permitted.example.com')
  await expect(page.locator('[data-action=scan]')).toHaveAccessibleName('Logga in med GitHub')
  expect(requests).toEqual(Array(7).fill('GET'))
  expect(unexpected).toEqual([])
  expect(await context.storageState({ indexedDB: true })).toEqual({ cookies: [], origins: [] })
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
})
