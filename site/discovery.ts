import { base, guidePages, host, isCheck, systems, ui, url, type Lang, type Page } from './shared'

export function parentPage(id: Page): Page {
  if (isCheck(id) || id === 'report' || id === 'dkim') return 'checks'
  if (guidePages.some((page) => page === id)) return 'guides'
  if (systems.some((page) => page === id)) return 'tools'
  if (id === 'qday') return 'start'
  return 'home'
}

// Use the same names, order and links for visitors and search engines.
export function trail(lang: Lang, id: Page) {
  const { t, n } = ui(lang)
  const parent = parentPage(id)
  const path: Page[] = parent === 'home' ? ['home', id] : ['home', parent, id]
  return path.map((page) => ({
    name: page === 'home' ? t('Hem', 'Home') : n[page],
    path: url(lang, page),
  }))
}

// Input is the published page copy only. Reports, answers, domain names,
// account state and URL fragments must never appear in page metadata.
export function discovery(lang: Lang, id: Page | 'portal', title: string, description: string) {
  const { t } = ui(lang)
  const canonical = host + (id === 'portal' ? base : url(lang, id))
  const image = host + base + 'assets/share-' + lang + '.png'
  const imageAlt = t(
    'QReady – Hur redo är ni för kvantdatorer?',
    'QReady – Are you ready for quantum computers?',
  )
  const og: Record<string, string> = {
    'og:type': 'website',
    'og:site_name': 'QReady',
    'og:title': title,
    'og:description': description,
    'og:url': canonical,
    'og:locale': t('sv_SE', 'en_GB'),
    'og:locale:alternate': t('en_GB', 'sv_SE'),
    'og:image': image,
    'og:image:alt': imageAlt,
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
  }
  const breadcrumb =
    id === 'home' || id === 'portal'
      ? undefined
      : {
          '@type': 'BreadcrumbList',
          itemListElement: trail(lang, id).map((step, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: step.name,
            item: host + step.path,
          })),
        }
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    url: canonical,
    inLanguage: id === 'portal' ? ['sv', 'en'] : lang,
    description,
    creator: { '@type': 'Person', name: 'Johan Caripson' },
    breadcrumb,
  }
  return { canonical, og, json: JSON.stringify(data).replaceAll('<', '\\u003c') }
}
