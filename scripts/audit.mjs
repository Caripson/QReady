import assert from 'node:assert/strict'
import { readdirSync, readFileSync, lstatSync } from 'node:fs'
import { parse } from 'parse5'
import sharp from 'sharp'

const root = 'dist/QReady/'
const host = 'https://caripson.github.io'
const base = '/QReady/'
const site = host + base
const files = new Set(
  readdirSync(root, { recursive: true }).filter((p) => !lstatSync(root + p).isDirectory()),
)
const titles = new Set(),
  descriptions = new Set(),
  pages = new Map(),
  fragments = [],
  ids = new Map()
const read = (path) => readFileSync(root + path, 'utf8')
function* tree(node) {
  if (node.tagName) yield node
  // Translation templates are inert. Each translation has its own public page.
  for (const n of node.childNodes || []) yield* tree(n)
}
const attr = (node, key) => node?.attrs?.find((a) => a.name === key)?.value
const text = (node) => node.value ?? (node.childNodes || []).map(text).join('')

function pageLinks(nodes, file, canonical) {
  const links = new Set()
  for (const node of nodes) {
    if (node.tagName === 'img') assert.notEqual(attr(node, 'alt'), undefined, file)
    const candidates = attr(node, 'srcset')
    if (candidates)
      for (const part of candidates.split(',')) {
        const [src, size] = part.trim().split(/\s+/)
        assert.ok(src.startsWith(base) && files.has(src.slice(base.length)) && /^\d+w$/.test(size), src)
      }
    for (const key of ['href', 'src']) {
      const value = attr(node, key)
      if (!value) continue
      const u = new URL(value, canonical)
      if (u.origin === 'http://127.0.0.1:4173' && node.tagName === 'a' && key === 'href') continue
      assert.equal(u.protocol, 'https:', file)
      if (u.origin !== host) continue
      assert.ok(u.pathname.startsWith(base), u.href)
      const target = u.pathname.slice(base.length) + (u.pathname.endsWith('/') ? 'index.html' : '')
      assert.ok(files.has(target), 'Missing ' + value + ' in ' + file)
      if (u.hash) fragments.push([target, decodeURIComponent(u.hash.slice(1)), file])
      // Neither hreflang nor a sitemap entry counts as a navigable link.
      if (node.tagName === 'a' && target.endsWith('index.html')) links.add(host + u.pathname)
    }
  }
  return links
}

function checkDiscovery(nodes, file, lang, canonical) {
  const all = (tag, field, value) =>
    nodes.filter((n) => n.tagName === tag && (!field || attr(n, field) === value))
  const one = (tag, field, value) => {
    const matches = all(tag, field, value)
    assert.equal(matches.length, 1, `${file} must have one ${value || tag}${field ? ' (' + field + ')' : ''}`)
    return matches[0]
  }
  const meta = (name) => attr(one('meta', name.startsWith('og:') ? 'property' : 'name', name), 'content')
  const title = text(one('title')).trim()
  const desc = meta('description')?.trim()
  assert.ok(
    title && desc && !titles.has(title) && !descriptions.has(desc),
    'Missing or duplicate metadata ' + file,
  )
  titles.add(title)
  descriptions.add(desc)
  assert.ok(meta('viewport').includes('width=device-width'), file)
  assert.equal(attr(one('link', 'rel', 'canonical'), 'href'), canonical, file)
  const alts = Object.fromEntries(
    all('link', 'rel', 'alternate').map((n) => [attr(n, 'hreflang'), attr(n, 'href')]),
  )
  assert.equal(all('link', 'rel', 'alternate').length, 3, file)
  assert.equal(alts[file === 'index.html' ? 'x-default' : lang], canonical, file)
  assert.ok(alts.sv.startsWith(site + 'sv/') && alts.en.startsWith(site + 'en/'), file)
  assert.equal(alts['x-default'], alts.sv === site + 'sv/' ? site : alts.en, file)

  const data = JSON.parse(text(one('script', 'type', 'application/ld+json')))
  assert.equal(data['@context'], 'https://schema.org')
  assert.equal(data['@type'], 'WebPage')
  assert.equal(data.name, title, file)
  assert.equal(data.description, desc, file)
  assert.equal(data.url, canonical, file)
  assert.deepEqual(data.inLanguage, file === 'index.html' ? ['sv', 'en'] : lang, file)
  const crumb = nodes.find((node) => attr(node, 'class') === 'crumb')
  if (file === 'index.html' || attr(one('body'), 'data-page') === 'home') {
    assert.equal(crumb, undefined, file)
    assert.equal(data.breadcrumb, undefined, file)
  } else {
    assert.ok(crumb, file)
    const steps = crumb.childNodes.filter((node) => ['a', 'span'].includes(node.tagName))
    assert.ok(steps.length >= 2, file)
    assert.equal(attr(steps.at(-1), 'aria-current'), 'page', file)
    assert.equal(data.breadcrumb['@type'], 'BreadcrumbList')
    assert.deepEqual(
      data.breadcrumb.itemListElement,
      steps.map((step, i) => ({
        '@type': 'ListItem',
        name: text(step),
        position: i + 1,
        item: i === steps.length - 1 ? canonical : new URL(attr(step, 'href'), site).href,
      })),
      file,
    )
  }

  assert.equal(meta('og:title'), title, file)
  assert.equal(meta('og:description'), desc, file)
  assert.equal(meta('og:url'), canonical, file)
  assert.equal(meta('og:locale'), lang === 'sv' ? 'sv_SE' : 'en_GB', file)
  assert.equal(meta('og:locale:alternate'), lang === 'sv' ? 'en_GB' : 'sv_SE', file)
  assert.equal(meta('og:site_name'), 'QReady')
  assert.equal(meta('twitter:card'), 'summary_large_image')
  assert.equal(meta('og:image'), site + 'assets/share-' + lang + '.png', file)
  assert.ok(meta('og:image:alt')?.trim(), file)
  assert.equal(meta('og:image:type'), 'image/png')
  const png = readFileSync(root + meta('og:image').slice(site.length))
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  assert.equal(png.readUInt32BE(16), Number(meta('og:image:width')))
  assert.equal(png.readUInt32BE(20), Number(meta('og:image:height')))
  return alts
}

// Check the finished PNG too. A system font once pushed the English
// question mark into the illustration on the Linux builder.
for (const lang of ['sv', 'en']) {
  const gap = await sharp(root + 'assets/share-' + lang + '.png')
    .extract({ left: 544, top: 0, width: 20, height: 630 })
    .removeAlpha()
    .raw()
    .toBuffer()
  assert.ok(gap.every((v, i) => v === gap[i % 3]), 'Share card needs a clear text margin for ' + lang)
}

for (const file of files) {
  assert.match(file, /^(?:[a-z0-9-]+\/)*[a-zA-Z0-9_.-]+$/)
  assert.ok(!lstatSync(root + file).isSymbolicLink())
  assert.ok(!/\.map$|\.env|\.git|\/report\.json|\.key$|\.pem$/.test(file) || file === 'examples/example.pem')
  if (/\.(?:html|css|js|json|txt|xml)$/.test(file))
    assert.doesNotMatch(
      read(file),
      /linear\.app|PRIVATE-MARKER|BEGIN [\w ]*PRIVATE KEY|\/Users\/|localhost:\d+/,
    )
  if (!file.endsWith('.html')) continue
  const errors = []
  const nodes = [...tree(parse(read(file), { onParseError: (e) => errors.push(e.code) }))]
  assert.deepEqual(errors, [], file)
  const all = (tag) => nodes.filter((n) => n.tagName === tag)
  const list = nodes.map((n) => attr(n, 'id')).filter(Boolean)
  const targets = new Set(list)
  ids.set(file, targets)
  assert.equal(targets.size, list.length, 'Duplicate ID ' + file)
  const lang = attr(all('html')[0], 'lang')
  if (file.includes('/') && file !== 'auth/index.html') assert.equal(lang, file.split('/')[0])
  assert.equal(all('main').length, 1, file)
  assert.equal(all('h1').length, 1, file)
  let depth = 0
  for (const node of nodes.filter((n) => /^h[1-6]$/.test(n.tagName))) {
    const level = Number(node.tagName[1])
    assert.ok(level <= depth + 1 && text(node).trim(), `Bad heading ${node.tagName} in ${file}`)
    depth = level
  }
  const canonical = site + file.replace(/index.html$/, '')
  const links = pageLinks(nodes, file, canonical)
  const robots = all('meta')
    .filter((n) => attr(n, 'name') === 'robots')
    .map((n) => attr(n, 'content'))
    .join(', ')
  if (file === '404.html' || file === 'auth/index.html') {
    assert.match(robots, /\bnoindex\b/i, file)
    continue
  }
  assert.doesNotMatch(robots, /\b(?:none|noindex|nofollow)\b/i, file)
  const alts = checkDiscovery(nodes, file, lang, canonical)
  pages.set(canonical, { alts, links })
}

for (const [url, { alts }] of pages)
  for (const locale of ['sv', 'en', 'x-default']) {
    const mate = pages.get(alts[locale])
    assert.ok(mate, url)
    assert.deepEqual(mate.alts, alts, url)
  }
for (const [file, id, from] of fragments) assert.ok(ids.get(file)?.has(id), `${from} → ${file} #${id}`)
const sitemap = Array.from(read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g), (m) => m[1])
assert.deepEqual([...pages.keys()].sort(), sitemap.sort())
const depth = new Map([[site, 0]])
for (const [current, steps] of depth) {
  for (const target of pages.get(current).links) {
    assert.ok(pages.has(target), 'Unexpected navigation target ' + target)
    if (!depth.has(target)) depth.set(target, steps + 1)
  }
}
assert.deepEqual(
  [...pages.keys()].filter((page) => !depth.has(page)),
  [],
  'Unreachable pages',
)
console.log(
  'QR-07 QR-11 QR-31',
  pages.size,
  'pages, maximum depth',
  Math.max(...depth.values()),
  'links from the language selector. Titles, languages, headings, search and sharing metadata, structured data, internal links, fragments and sitemap passed.',
)
