import { test, expect, type Page } from '@playwright/test'

const origin = 'https://caripson.github.io'

async function verifyHead(page: Page, path: string, lang: 'sv' | 'en', steps: number) {
  const canonical = origin + '/QReady/' + path
  const head = await page.evaluate(() => {
    const meta = (name: string) =>
      document.head.querySelector<HTMLMetaElement>('meta[property="' + name + '"]')?.content
    return {
      lang: document.documentElement.lang,
      title: document.title,
      description: document.head.querySelector<HTMLMetaElement>('meta[name=description]')!.content,
      canonical: document.head.querySelector<HTMLLinkElement>('link[rel=canonical]')!.href,
      titleCard: meta('og:title'),
      locale: meta('og:locale'),
      image: meta('og:image'),
      imageText: meta('og:image:alt'),
      url: meta('og:url'),
      summary: meta('og:description'),
      data: JSON.parse(document.head.querySelector('script[type="application/ld+json"]')!.textContent!),
      labels: [...document.querySelectorAll('.crumb a,.crumb [aria-current]')].map((e) => e.textContent),
    }
  })
  expect(head.lang).toBe(lang)
  expect(head.canonical).toBe(canonical)
  expect(head.url).toBe(canonical)
  expect(head.titleCard).toBe(head.title)
  expect(head.summary).toBe(head.description)
  expect(head.locale).toBe(lang === 'sv' ? 'sv_SE' : 'en_GB')
  expect(head.image).toBe(origin + '/QReady/assets/share-' + lang + '.png')
  expect(head.imageText).toContain(lang === 'sv' ? 'kvantdatorer' : 'quantum computers')
  expect(head.data).toMatchObject({
    '@type': 'WebPage',
    url: canonical,
    inLanguage: lang,
    name: head.title,
    description: head.description,
  })
  expect(head.labels).toHaveLength(steps)
  if (steps) {
    const crumbs = head.data.breadcrumb.itemListElement
    expect(crumbs.map((item: { name: string }) => item.name)).toEqual(head.labels)
    expect(crumbs.at(-1).item).toBe(canonical)
  } else expect(head.data.breadcrumb).toBeUndefined()
  return head
}

test('QR-11 language switches keep public metadata aligned and exclude form input', async ({ page }) => {
  await page.goto('sv/')
  const start = await verifyHead(page, 'sv/', 'sv', 0)
  const marker = 'private-marker.example.com'
  await page.fill('#domain-input', marker)
  await page.locator('[data-action=browser-view]').click()
  await page.locator('[data-lang=en]').click()
  await expect(page).toHaveURL(/\/en\/#browser$/)
  const other = await verifyHead(page, 'en/', 'en', 0)
  expect(other.title).not.toBe(start.title)
  expect(await page.locator('head').innerHTML()).not.toContain(marker)
  await page.locator('[data-action=domain-view]').click()
  await page.locator('[data-lang=sv]').click()
  expect(await verifyHead(page, 'sv/', 'sv', 0)).toEqual(start)
  await expect(page.locator('#domain-input')).toHaveValue(marker)
  await page.goto('sv/guider/inventera/')
  await verifyHead(page, 'sv/guider/inventera/', 'sv', 3)
  await page.locator('[data-lang=en]').click()
  await verifyHead(page, 'en/guides/map/', 'en', 3)
  await page.locator('.form-jump').click()
  await expect(page.locator('#exercise')).toBeInViewport()
})

test('QR-08 QR-11 the language selector fits a tablet and links to the browser check through the catalogue', async ({
  page,
}) => {
  await page.goto('./')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 801, 940, 970, 1024]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await page.locator('main a[lang=en]').click()
  await page.locator('#nav a[href$="/en/checks/"]').click()
  await page.locator('main a[href$="/en/#browser"]').click()
  await expect(page.locator('[data-action=browser-view]')).toHaveAttribute('aria-pressed', 'true')
})

test('QR-10 the example in the TLS guide remains readable without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
    viewport: { width: 360, height: 800 },
  })
  try {
    const page = await context.newPage()
    for (const path of ['sv/guider/tls/', 'en/guides/tls/']) {
      await page.goto(path)
      await expect(page.locator('.guide-steps li')).toHaveCount(3)
      await expect(page.locator('.guide-fields dt')).toHaveText([
        'X25519MLKEM768',
        'ECDSA-SHA256',
        'TLS_AES_256_GCM_SHA384',
        'h2',
      ])
      await expect(page.locator('.guide-fields dd').last()).toContainText('HTTP/2')
      await expect(page.locator('.guide-example')).toBeVisible()
    }
  } finally {
    await context.close()
  }
})
