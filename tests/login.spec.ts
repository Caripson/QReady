import { test, expect } from '@playwright/test'
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'

test('QR-37 QR-38 only an explicit OAuth return can contact a hosted service', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'isolated two-origin pilot harness')
  const pages = 'https://caripson.github.io'
  const endpoint = 'https://isolated.cloudfront.net'
  const dist = resolve('dist', 'QReady')
  const compile = async (file: string) =>
    (
      await build({
        entryPoints: [file],
        write: false,
        bundle: true,
        format: 'iife',
        target: 'es2022',
        plugins: [
          {
            name: 'fixture',
            setup(b) {
              b.onLoad({ filter: /service[.]json$/ }, () => ({
                contents: JSON.stringify({ endpoint, clientId: 'example-client', region: 'us-east-1' }),
                loader: 'json',
              }))
            },
          },
        ],
      })
    ).outputFiles[0].text
  const script = await compile('site/assets/main.ts')
  const callback = await compile('site/assets/callback.ts')
  const calls: string[] = []
  const domain = 'permitted.example.com'
  const code = 'temporary-code'
  let challenge = ''
  const requests: string[] = []
  const expiry = Math.floor(Date.now() / 1000) + 1200
  const token = 'v1.' + 'a'.repeat(43) + '.' + expiry + '.' + 'b'.repeat(43)
  const sha = (s: string) => createHash('sha256').update(s).digest('hex')
  const challengePath = '/check/' + sha(token)
  const record = 'qready=' + 'P'.repeat(54)
  const recordExpires = expiry - 1200 + 7 * 86400
  let completed = 0
  let expectedMode: 'advanced' | 'basic' = 'advanced'
  let issued = 0
  let proof = '',
    verifyPath = '',
    verifyPayload = '',
    verifyURL = ''
  const url = (path: string, until: number) =>
    endpoint +
    path +
    '?Expires=' +
    until +
    '&Signature=' +
    'x'.repeat(96) +
    '&Key-Pair-Id=EXAMPLEKEY&Hash-Algorithm=SHA256'
  const checkURL = url(challengePath, expiry)
  let flow: 'foreign' | 'quota' | 'waiting' | 'success' = 'foreign'
  let newRecord = true
  await context.route('**/*', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    requests.push(u.href)
    if (u.origin === pages) {
      if (u.pathname === '/QReady/auth/') {
        await route.fulfill({
          contentType: 'text/html',
          body: '<script src="/QReady/assets/callback.js"></script>',
        })
      } else if (u.pathname.endsWith('assets/callback.js')) {
        await route.fulfill({ contentType: 'application/javascript', body: callback })
      } else if (u.pathname.endsWith('assets/main.js')) {
        await route.fulfill({ contentType: 'application/javascript', body: script })
      } else if (u.pathname.endsWith('sv/')) {
        const html = readFileSync(resolve(dist, 'sv/index.html'), 'utf8').replace(
          /connect-src 'self' [^;]*/,
          "connect-src 'self' " + endpoint,
        )
        await route.fulfill({ contentType: 'text/html', body: html })
      } else {
        await route.fulfill({ path: resolve(dist, u.pathname.slice(8)) })
      }
    } else if (u.origin === 'https://github.com') {
      expect(u.pathname).toBe('/login/oauth/authorize')
      expect(u.searchParams.get('scope')).toBe('')
      expect(u.searchParams.get('code_challenge_method')).toBe('S256')
      challenge = u.searchParams.get('code_challenge')!
      const target = new URL(u.searchParams.get('redirect_uri')!)
      target.searchParams.set('state', u.searchParams.get('state')!)
      target.searchParams.set('code', code)
      await route.fulfill({
        contentType: 'text/html',
        body: '<script>location.replace(' + JSON.stringify(target.href) + ')</script>',
      })
    } else if (u.origin === endpoint) {
      const headers = {
        'Access-Control-Allow-Origin': pages,
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Expose-Headers': 'X-QReady-Remaining, X-QReady-Verified-Until',
        'Access-Control-Allow-Headers': 'x-amz-content-sha256,content-type,x-qready-session',
      }
      calls.push(req.method() + ' ' + u.pathname)
      if (req.method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers })
        return
      }
      const data = req.postDataJSON()
      expect(req.headers()['x-amz-content-sha256']).toBe(
        createHash('sha256').update(req.postData()!).digest('hex'),
      )
      expect(req.headers()['referer']).toBeUndefined()
      if (u.pathname === '/session') {
        expect(data.code).toBe(code)
        expect(createHash('sha256').update(data.verifier).digest('base64url')).toBe(challenge)
        expect(Object.keys(data).sort()).toEqual(['code', 'verifier'])
        await route.fulfill({
          headers,
          json: {
            session: token,
            remaining: 5 - completed,
            expires: expiry,
            checkURL: flow === 'foreign' ? checkURL.replace(endpoint, 'https://other.invalid') : checkURL,
          },
        })
      } else if (u.pathname === challengePath || u.pathname === verifyPath) {
        expect(req.headers()['x-qready-session']).toBe(token)
        expect(data.host).toEqual(domain)
        expect(data.authorized).toBe(true)
        expect(data.mode).toBe(expectedMode)
        if (u.pathname === challengePath) {
          expect(u.href).toBe(checkURL)
          expect(data.action).toBe('challenge')
          const expires = expiry - 600
          proof = 'qready=' + expires + '.' + String(++issued).padStart(22, 'n') + '.' + 'z'.repeat(43)
          verifyPayload = JSON.stringify({
            host: domain,
            authorized: true,
            action: 'verify',
            token: proof,
            mode: data.mode,
          })
          verifyPath = challengePath + '/' + sha(verifyPayload)
          verifyURL = url(verifyPath, expires)
          await route.fulfill({
            headers,
            json: {
              challenge: proof,
              expires,
              remaining: 5 - completed,
              verifyURL,
              mode: data.mode,
              verifiedUntil: completed && data.mode === 'advanced' ? recordExpires + 90 : 0,
              record: completed || data.mode === 'basic' ? '' : record,
              recordExpires: completed || data.mode === 'basic' ? 0 : recordExpires,
              newRecord,
            },
          })
        } else {
          expect(u.href).toBe(verifyURL)
          expect(req.postData()).toBe(verifyPayload)
          if (flow === 'waiting') {
            await route.fulfill({ headers, status: 422, json: { issue: 'proof' } })
          } else if (flow === 'quota') {
            await route.fulfill({
              headers,
              status: 429,
              json: { issue: 'weekly', reset: Math.floor(Date.now() / 1000) + 86400 },
            })
          } else {
            const r = JSON.parse(readFileSync(resolve(dist, 'examples/service-a.json'), 'utf8'))
            r.scope = 'tls'
            const keep = (x: { control: string }) => x.control.startsWith('tls-')
            r.observations = r.observations.filter(keep)
            r.assessments = r.assessments.filter(keep)
            if (data.mode === 'advanced')
              r.client.advanced = JSON.parse(readFileSync('fixtures/advanced.json', 'utf8'))
            completed++
            await route.fulfill({
              headers: {
                ...headers,
                'X-QReady-Remaining': String(5 - completed),
                ...(data.mode === 'advanced'
                  ? { 'X-QReady-Verified-Until': String(recordExpires + 90) }
                  : {}),
              },
              json: r,
            })
          }
        }
      } else await route.abort()
    } else await route.abort()
  })
  await page.goto(pages + '/QReady/sv/')
  const expectEphemeral = async () => {
    // Includes HttpOnly cookies and IndexedDB, which document.cookie cannot detect.
    expect(await context.storageState({ indexedDB: true })).toEqual({ cookies: [], origins: [] })
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  }
  const launch = page.locator('[data-action=scan]')
  await expect(page.locator('#scan-notice')).toContainText('GitHub kan sätta kakor vid inloggning')
  await expect(page.locator('#scan-notice a[href="/QReady/sv/integritet/"]')).toHaveText(
    'Kakor och integritet',
  )
  await expectEphemeral()
  await expect(launch).toHaveAccessibleName('Logga in med GitHub')
  const mark = launch.locator('svg.github-mark[aria-hidden=true]')
  await expect(mark).toBeVisible()
  await expect(launch.locator('svg')).toHaveCount(1)
  await page.setViewportSize({ width: 320, height: 790 })
  await expect(mark).toBeVisible()
  await expect(page.getByRole('button', { name: 'Logga in med GitHub' })).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await expect(page.locator('#mode-basic')).toBeChecked()
  const spacing = await page
    .locator('#scan-notice .consent')
    .evaluate((el) => el.nextElementSibling!.getBoundingClientRect().top - el.getBoundingClientRect().bottom)
  expect(spacing).toBeGreaterThanOrEqual(18)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#mode-advanced').check()
  const advancedSpacing = await page
    .locator('#scan-notice .consent')
    .evaluate((el) => el.nextElementSibling!.getBoundingClientRect().top - el.getBoundingClientRect().bottom)
  expect(advancedSpacing).toBeGreaterThanOrEqual(18)
  await page.locator('#mode-basic').check()
  await page.setViewportSize({ width: 1280, height: 910 })
  await page.getByRole('link', { name: 'English', exact: true }).first().click()
  await expect(launch).toHaveAccessibleName('Sign in with GitHub')
  await expect(page.locator('#scan-notice')).toContainText('GitHub may set cookies at sign-in')
  await expect(page.locator('#scan-notice a[href="/QReady/en/privacy/"]')).toHaveText('Cookies and privacy')
  await expect(mark).toBeVisible()
  await page.getByRole('link', { name: 'Svenska', exact: true }).first().click()
  await expect(launch).toHaveAccessibleName('Logga in med GitHub')
  await launch.click()
  await page.locator('#domain-input').fill('bad@host')
  await launch.click()
  await page.locator('#domain-input').fill(domain)
  await launch.click()
  await expect(page.getByRole('alert')).toContainText('Godkänn anslutningen')
  await page.locator('#consent').check()
  await page.locator('#mode-advanced').check()
  await expect(page.locator('#consent')).not.toBeChecked()
  await launch.click()
  await expect(page.getByRole('alert')).toContainText('tillstånd')
  await page.locator('#consent').check()
  expect(calls).toEqual([])
  expect(requests.every((x) => x.startsWith(pages))).toBe(true)
  await launch.click()
  await expect(page.getByRole('alert')).toContainText('Logga in')
  expect(requests.some((r) => r.includes('other.invalid'))).toBe(false)
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual(['POST /session'])
  calls.length = 0
  flow = 'quota'
  await launch.click()
  await expect(page.locator('#scan-notice')).toContainText('5 av 5')
  await expect(launch).toHaveAccessibleName('Testa domän')
  await expect(mark).toHaveCount(0)
  await expectEphemeral()
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual(['POST /session'])
  expect(requests.every((x) => !x.includes(domain))).toBe(true)
  await launch.click()
  await expect(page.locator('#scan-result')).toContainText(record)
  await expect(page.locator('#scan-result')).toContainText('sju dygn')
  await expect(page.locator('.dns-ticket time')).toHaveAttribute(
    'datetime',
    new Date(recordExpires * 1000).toISOString(),
  )
  expect(await page.content()).not.toContain(proof)
  expect(await page.content()).not.toContain('Signature=')
  await expectEphemeral()
  await launch.click()
  await expect(page.getByRole('alert')).toContainText('fem försök')
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual([
    'POST /session',
    'POST ' + challengePath,
    'POST ' + verifyPath,
  ])
  await page.locator('[data-action=logout]').click()
  await expect(launch).toHaveText('Logga in med GitHub')
  await expect(mark).toBeVisible()
  await page.locator('#consent').check()
  flow = 'waiting'
  await launch.click()
  await expect(page.locator('#scan-notice')).toContainText('5 av 5')
  await launch.click()
  await expect(page.locator('#scan-result')).toContainText(record)
  await expect(page.locator('#scan-result')).toContainText('sju dygn')
  await expect(page.locator('.dns-ticket time')).toHaveAttribute(
    'datetime',
    new Date(recordExpires * 1000).toISOString(),
  )
  expect(await page.content()).not.toContain(proof)
  await launch.click()
  await expect(page.getByRole('alert')).toContainText('Inget försök har dragits')
  await expect(page.locator('.dns-ticket')).toContainText(record)
  const firstPath = verifyPath
  // The DNS administrator is still working. A fresh login gives the same
  // TXT value and a new signed verification action.
  await page.reload()
  newRecord = false
  await page.locator('#mode-advanced').check()
  await page.locator('#domain-input').fill(domain)
  await page.locator('#consent').check()
  calls.length = 0
  await launch.click()
  await expect(launch).toHaveAccessibleName('Testa domän')
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual(['POST /session'])
  await launch.click()
  await expect(page.getByRole('alert')).toContainText('Inget försök har dragits')
  await expect(page.locator('.dns-ticket')).toContainText(record)
  expect(verifyPath).not.toBe(firstPath)
  await expect(launch).toHaveAccessibleName('Verifiera och testa')
  await expectEphemeral()
  flow = 'success'
  await launch.click()
  await expect(page.locator('#exercise')).toContainText('X25519MLKEM768')
  await expect(page.locator('.retest')).toContainText('4 av 5')
  await expect(page.locator('.retest')).toContainText('ta bort TXT-posten')
  await expect(page.locator('.profile-item')).toHaveCount(6)
  await expect(page.locator('#profiles')).toContainText('2 av 3 hybridgrupper')
  await expect(page.locator('#inspection')).toContainText('Exakt DNS-namn')
  await page.locator('.profile-item').nth(3).locator('summary').click()
  await expect(page.locator('.profile-item').nth(3)).toContainText('TLS-larm')
  await page.setViewportSize({ width: 320, height: 810 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.setViewportSize({ width: 1280, height: 910 })
  const deadline = await page.locator('.retest time').getAttribute('datetime')
  expect(deadline).toBe(new Date((recordExpires + 90) * 1000).toISOString())
  const previous = verifyPath
  calls.length = 0
  await page.clock.setFixedTime(new Date((expiry - 1200 + 120) * 1000))
  await page.getByRole('button', { name: 'Testa igen', exact: true }).click()
  await expect(page.locator('.retest')).toContainText('3 av 5')
  await expect(page.locator('.retest time')).toHaveAttribute('datetime', deadline!)
  expect(verifyPath).not.toBe(previous)
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual(['POST ' + challengePath, 'POST ' + verifyPath])
  expect(await page.content()).not.toContain(record)
  await expectEphemeral()
  // Keep the login when clearing a report, never a permission for a different host.
  await page.locator('[data-action=reset]').first().click()
  await page.locator('[data-action=discard]').click()
  await expect(launch).toHaveAccessibleName('Testa domän')
  await expect(page.locator('#consent')).not.toBeChecked()
  await expect(page.locator('#domain-input')).toHaveValue('')
  await page.locator('[data-action=logout]').click()
  await expect(mark).toBeVisible()
  await page.locator('#mode-advanced').check()
  await page.locator('#domain-input').fill(domain)
  await page.locator('#consent').check()
  calls.length = 0
  await launch.click()
  await expect(page.locator('#scan-notice')).toContainText('3 av 5')
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual(['POST /session'])
  await launch.click()
  await expect(page.locator('.retest')).toContainText('2 av 5')
  await expect(page.locator('.retest time')).toHaveAttribute('datetime', deadline!)
  await expect(page.locator('.dns-ticket')).toHaveCount(0)
  await page.locator('[data-action=logout]').click()
  await expect(page.locator('.retest')).toHaveCount(0)
  await expect(page.locator('#exercise')).toContainText('X25519MLKEM768')
  await page.locator('[data-action=reset]').first().click()
  await page.locator('[data-action=discard]').click()
  await expect(page.locator('#mode-basic')).toBeChecked()
  await page.locator('#domain-input').fill(domain)
  await page.locator('#consent').check()
  expectedMode = 'basic'
  calls.length = 0
  await launch.click()
  await expect(page.locator('#scan-notice')).toContainText('2 av 5')
  expect(calls.filter((x) => x.startsWith('POST'))).toEqual(['POST /session'])
  await launch.click()
  await expect(page.locator('.retest')).toContainText('1 av 5')
  await expect(page.locator('.retest')).toContainText('Grundtest')
  await expect(page.locator('.retest')).not.toContainText('TXT')
  await expect(page.locator('.profile-item,.dns-ticket')).toHaveCount(0)
  await expect(page.locator('.diagnostics')).toContainText('X25519MLKEM768')
  await page.locator('[data-action=retest]').click()
  await expect(page.locator('.retest')).toContainText('0 av 5')
  await expect(page.locator('[data-action=retest]')).toHaveCount(0)
  expect(requests.every((x) => !x.includes(domain) && !x.includes(token) && !x.includes(proof))).toBe(true)
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length, location.search, document.cookie]),
  ).toEqual([0, 0, '', ''])
  expect(await page.content()).not.toContain(token)
  await expectEphemeral()
})
