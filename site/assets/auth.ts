import config from '../service.json'
import { base, host } from '../shared'
import type { State } from '../checks'

const bytes = (text: string) => new TextEncoder().encode(text)
const encode = (buf: Uint8Array) =>
  btoa(String.fromCharCode(...buf))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)))
const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(text)))
const clock = () => Math.floor(Date.now() / 1000)

const sha = async (text: string) =>
  Array.from(await digest(text), (x) => x.toString(16).padStart(2, '0')).join('')

export function signedIn(s: State) {
  return !!s.session && !!s.checkURL && s.sessionUntil > clock()
}
export function clearProof(s: State) {
  s.record = ''
  s.recordExpires = 0
  s.challenge = ''
  s.expires = 0
  s.verifyURL = ''
}
export function signOut(s: State) {
  s.session = ''
  s.sessionUntil = 0
  s.verifiedUntil = 0
  s.checkURL = ''
  s.remaining = 0
  s.resetAt = 0
  clearProof(s)
}

// Never forward a bearer credential to a destination in an arbitrary response.
// Verification of the ECDSA signature itself happens in CloudFront.
export async function validLink(raw: unknown, session: string, expiry: number, payload = '') {
  if (
    !config.endpoint ||
    typeof raw !== 'string' ||
    raw.length > 1024 ||
    !raw.startsWith(config.endpoint + '/check/') ||
    !session ||
    !Number.isSafeInteger(expiry) ||
    expiry <= clock()
  )
    return false
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return false
  }
  const q = u.searchParams
  if (
    u.origin !== config.endpoint ||
    u.hash ||
    u.username ||
    u.password ||
    q.size !== 4 ||
    q.get('Hash-Algorithm') !== 'SHA256' ||
    q.get('Expires') !== String(expiry) ||
    !/^[A-Z0-9]{6,32}$/.test(q.get('Key-Pair-Id') || '') ||
    !/^[A-Za-z0-9_~-]{80,128}$/.test(q.get('Signature') || '')
  )
    return false
  return u.pathname === '/check/' + (await sha(session)) + (payload ? '/' + (await sha(payload)) : '')
}
export const proofBody = (host: string, token: string, mode: State['mode']) => ({
  host,
  authorized: true,
  action: token ? 'verify' : 'challenge',
  token,
  mode,
})
export async function postOnline(s: State, signal: AbortSignal) {
  const verify = !!s.challenge,
    link = verify ? s.verifyURL : s.checkURL
  const data = JSON.stringify(proofBody(s.host, s.challenge, s.mode))
  if (!signedIn(s)) throw Error('login')
  if (!(await validLink(link, s.session, verify ? s.expires : s.sessionUntil, verify ? data : '')))
    throw Error(verify ? 'expired' : 'login')
  return post(link, data, s.session, signal)
}
async function post(link: string, data: string, token: string, signal: AbortSignal) {
  if (
    !config.endpoint ||
    location.origin !== host ||
    (!token && link !== config.endpoint + '/session') ||
    (token && !link.startsWith(config.endpoint + '/check/'))
  )
    throw Error('login')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-amz-content-sha256': await sha(data),
  }
  if (token) headers['X-QReady-Session'] = token
  return fetch(link, {
    method: 'POST',
    headers,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal,
    body: data,
  })
}

// Invoked only by an explicit sign-in click. No session checks on page load.
// Browser state, verifier, code and session stay in memory, separately per tab.
export async function signIn(s: State, signal: AbortSignal) {
  if (!config.clientId || !config.endpoint || location.origin !== host || !globalThis.BroadcastChannel) {
    s.issue = 'login'
    return
  }
  signOut(s)
  const state = random(),
    verifier = random()
  const channel = new BroadcastChannel('qready-' + state)
  const popup = window.open('about:blank', '_blank')
  if (!popup) {
    channel.close()
    s.issue = 'popup'
    return
  }
  popup.opener = null
  try {
    const args = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: host + base + 'auth/',
      state,
      code_challenge: encode(await digest(verifier)),
      code_challenge_method: 'S256',
      scope: '',
      allow_signup: 'false',
    })
    if (signal.aborted) return
    const code = await new Promise<string>((resolve) => {
      channel.onmessage = ({ data }) => {
        if (data?.state !== state) return
        channel.postMessage('received')
        resolve(typeof data.code === 'string' ? data.code : '')
      }
      // GitHub may isolate its browsing context. popup.closed can become true during a valid login.
      signal.addEventListener('abort', () => resolve(''), { once: true })
      popup.location.replace('https://github.com/login/oauth/authorize?' + args)
    })
    if (signal.aborted) return
    if (!/^[a-zA-Z0-9_-]{10,128}$/.test(code)) {
      s.issue = 'login'
      return
    }
    const response = await post(config.endpoint + '/session', JSON.stringify({ code, verifier }), '', signal)
    const reply = await response.json()
    if (signal.aborted) return
    if (
      response.ok &&
      typeof reply.session === 'string' &&
      /^v1\.[a-zA-Z0-9_-]{43}\.\d{10}\.[a-zA-Z0-9_-]{43}$/.test(reply.session) &&
      Number.isSafeInteger(reply.expires) &&
      reply.expires > clock() &&
      Number.isInteger(reply.remaining) &&
      reply.remaining > 0 &&
      reply.remaining <= 5 &&
      reply.expires === Number(reply.session.split('.')[2]) &&
      reply.expires <= clock() + 1200 &&
      (await validLink(reply.checkURL, reply.session, reply.expires))
    ) {
      if (signal.aborted) return
      s.checkURL = reply.checkURL
      s.session = reply.session
      s.sessionUntil = reply.expires
      s.remaining = reply.remaining
    } else {
      if (Number.isSafeInteger(reply.reset)) s.resetAt = reply.reset
      s.issue = ['weekly', 'paused'].includes(reply.issue) ? reply.issue : 'login'
    }
  } finally {
    channel.close()
    if (!popup.closed) popup.close()
  }
}
