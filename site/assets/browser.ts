import { base, host as pages } from '../shared'
import { isLocal } from '../domain'
import config from '../service.json'
import type { State } from '../checks'
import { browserGroups as groups, hybridGroup, type BrowserResult } from '../browser'

let active: AbortController | undefined
export function cancelBrowser() {
  active?.abort()
  active = undefined
}
const options = {
  cache: 'no-store',
  credentials: 'omit',
  referrerPolicy: 'no-referrer',
  redirect: 'error',
} as const

// This path has no hostname, credentials, query string or client attributes.
// Only a manual click from the published site can start the viewer check.
async function negotiated(signal: AbortSignal): Promise<BrowserResult> {
  if (!config.endpoint || location.origin !== pages) throw Error('browser')
  const reply = await fetch(config.endpoint + '/browser', { ...options, method: 'GET', mode: 'cors', signal })
  if (!reply.ok || !reply.headers.get('content-type')?.startsWith('application/json')) throw Error('browser')
  const text = await reply.text()
  if (text.length > 512) throw Error('browser')
  const data = JSON.parse(text)
  const { protocol, group, cipher, handshake } = data
  if (
    Object.keys(data).sort().join(',') !== 'cipher,group,handshake,protocol' ||
    (protocol !== 'TLS 1.2' && protocol !== 'TLS 1.3') ||
    (group !== '' && !groups.includes(group)) ||
    (protocol === 'TLS 1.2' && (hybridGroup(group) || (handshake === 'sessionResumed' && group !== ''))) ||
    typeof cipher !== 'string' ||
    (cipher !== '' &&
      (!/^[A-Z0-9_-]{1,64}$/.test(cipher) ||
        !cipher.startsWith(protocol === 'TLS 1.3' ? 'TLS_' : 'ECDHE-'))) ||
    !['', 'fullHandshake', 'sessionResumed', 'connectionReused'].includes(handshake)
  )
    throw Error('browser')
  return { kind: 'negotiated', protocol, group, cipher, handshake }
}

// The local app reads ClientHello before a certificate is sent. No request
// leaves the device and these offers are never labelled as a negotiated group.
async function offered(signal: AbortSignal): Promise<BrowserResult> {
  const call = async (body: unknown) => {
    const reply = await fetch(base + 'api/browser', {
      ...options,
      signal,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!reply.ok) throw Error(reply.status === 429 ? 'busy' : 'browser')
    return reply.json()
  }
  const { port, key } = await call({ start: true })
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || typeof key !== 'string')
    throw Error('browser')
  const connection = fetch('https://127.0.0.1:' + port + '/', {
    ...options,
    signal,
    mode: 'cors',
    method: 'HEAD',
  }).catch(() => {})
  const data = await call({ key })
  await connection
  if (
    data.available !== true ||
    typeof data.tls13 !== 'boolean' ||
    !Array.isArray(data.groups) ||
    data.groups.length > groups.length ||
    data.groups.some((x: string) => !groups.includes(x))
  )
    throw Error('browser')
  return { kind: 'offer', tls13: data.tls13, groups: data.groups }
}

export async function inspectBrowser(state: State, refresh: (focus?: string) => void) {
  if (state.reading || !state.browserView || state.report) return
  const abort = (active = new AbortController())
  const time = setTimeout(() => abort.abort(), 8000)
  state.browserResult = undefined
  state.reading = true
  state.issue = ''
  refresh()
  try {
    const result = await (isLocal() ? offered : negotiated)(abort.signal)
    if (active === abort && !abort.signal.aborted) state.browserResult = result
    else if (active === abort) state.issue = 'browser'
  } catch (err) {
    if (active === abort) state.issue = err instanceof Error && err.message === 'busy' ? 'busy' : 'browser'
  } finally {
    clearTimeout(time)
    if (active === abort) {
      active = undefined
      state.reading = false
      refresh('browser-test')
    }
  }
}
