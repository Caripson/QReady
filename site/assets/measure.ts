import type { State } from '../checks'
import { normalizeHost, isLocal } from '../domain'
import { base } from '../shared'
import configuration from '../service.json'
import { postOnline, signIn, signedIn, signOut, clearProof, validLink, proofBody } from './auth'

type Result = { issue?: string; reset?: number }

// The user requested one measurement. Each attempt still needs a fresh,
// body-bound link. A repeat never puts the one-time token into the DOM.
async function checkOnline(s: State, signal: AbortSignal) {
  const now = Math.floor(Date.now() / 1000)
  if (s.challenge && s.expires > now + 1) return postOnline(s, signal)
  const response = await postOnline({ ...s, challenge: '' }, signal)
  if (!response.ok) return response
  const { challenge, expires, verifyURL, verifiedUntil, remaining, record, recordExpires, newRecord, mode } =
    await response.json()
  if (
    mode !== s.mode ||
    typeof challenge !== 'string' ||
    !/^qready=\d{10}\.[a-zA-Z0-9_-]{22}\.[a-zA-Z0-9_-]{43}$/.test(challenge) ||
    !Number.isSafeInteger(expires) ||
    expires > s.sessionUntil ||
    Number(challenge.slice(7, 17)) !== expires ||
    !(await validLink(verifyURL, s.session, expires, JSON.stringify(proofBody(s.host, challenge, s.mode))))
  )
    throw Error('failed')
  if (signal.aborted) return
  const link = { challenge, expires, verifyURL }
  if (Number.isInteger(remaining) && remaining > 0 && remaining <= 5) s.remaining = remaining
  if (s.mode === 'basic' || (Number.isSafeInteger(verifiedUntil) && verifiedUntil >= expires))
    return postOnline({ ...s, ...link }, signal)
  if (s.report) throw Error('expired')
  if (
    typeof record !== 'string' ||
    !/^qready=[a-zA-Z0-9_-]{54}$/.test(record) ||
    !Number.isSafeInteger(recordExpires) ||
    recordExpires < expires ||
    recordExpires > now + 7 * 86400 + 60 ||
    typeof newRecord !== 'boolean'
  )
    throw Error('failed')
  Object.assign(s, link, { record, recordExpires })
  // A returning user may have finished the DNS change days ago. Check the
  // existing record on this explicit click. Never test on sign-in or reload.
  if (!newRecord) return postOnline(s, signal)
}

let controller: AbortController | undefined
export function cancelCheck() {
  controller?.abort()
  controller = undefined
}
export async function scan(s: State, refresh: (focus?: string) => void) {
  if (s.reading) return
  const host = normalizeHost(s.host)
  const local = isLocal()
  const enabled = local || !!configuration.endpoint
  if (!host || (enabled && !s.authorized)) {
    s.issue = host ? 'permission' : 'blocked'
    refresh()
    document.getElementById(host ? 'consent' : 'domain-input')?.focus()
    return
  }
  s.host = host
  if (!enabled) {
    s.issue = 'local'
    refresh('handoff')
    document.querySelector('#scan-result')?.scrollIntoView({ block: 'nearest' })
    return
  }
  const login = !local && !signedIn(s)
  if (login && s.session) signOut(s)
  s.issue = ''
  s.reading = true
  refresh()
  const abort = (controller = new AbortController())
  const timer = setTimeout(() => abort.abort(), login ? 180000 : 12500)
  try {
    if (login) {
      await signIn(s, abort.signal)
      if (abort.signal.aborted) s.issue = 'login'
      return
    }
    const response = local
      ? await fetch(base + 'api/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          credentials: 'omit',
          body: JSON.stringify({ host, authorized: true }),
          signal: abort.signal,
        })
      : await checkOnline(s, abort.signal)
    if (!response) return
    const raw = await response.text()
    if (controller !== abort) return
    if (response.status === 429 && !raw) {
      s.issue = 'busy'
      return
    }
    if (!response.ok) {
      const reply: Result = JSON.parse(raw)
      s.issue =
        reply.issue &&
        [
          'login',
          'weekly',
          'domain',
          'dns',
          'blocked',
          'busy',
          'limit',
          'proof',
          'expired',
          'paused',
        ].includes(reply.issue)
          ? reply.issue
          : 'failed'
      if (s.issue === 'login') signOut(s)
      if (s.issue === 'expired' || s.issue === 'weekly') clearProof(s)
      if (s.issue === 'weekly') {
        s.remaining = 0
        s.resetAt = reply.reset || 0
      }
      return
    }
    const { parseReport } = await import('../../core/files')
    if (controller !== abort) return
    const report = parseReport(raw, new Date().toISOString())
    if (report.scope !== 'tls') throw Error('format')
    if (!local && report.client.handshake && !!report.client.advanced !== (s.mode === 'advanced'))
      throw Error('format')
    s.report = report
    if (!local) {
      const remaining = response.headers.get('X-QReady-Remaining')
      s.remaining = remaining && /^[0-4]$/.test(remaining) ? Number(remaining) : Math.max(0, s.remaining - 1)
      const until = Number(response.headers.get('X-QReady-Verified-Until'))
      s.verifiedUntil =
        s.mode === 'advanced' && Number.isSafeInteger(until) && until > 0 && until < 1e11 ? until : 0
    }
    clearProof(s)
  } catch (err) {
    if (controller === abort) {
      const code = err instanceof Error ? err.message : ''
      s.issue = abort.signal.aborted
        ? 'limit'
        : ['version', 'expired', 'login'].includes(code)
          ? code
          : 'failed'
      if (s.issue === 'expired') clearProof(s)
      if (s.issue === 'login') signOut(s)
    }
  } finally {
    clearTimeout(timer)
    if (controller === abort) {
      controller = undefined
      s.reading = false
      refresh(s.report ? 'step' : login ? 'scan' : undefined)
      if (!s.report) document.querySelector('#scan-result')?.scrollIntoView({ block: 'nearest' })
    }
  }
}
