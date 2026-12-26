import type { State } from '../checks'
import { normalizeHost, isLocal } from '../domain'
import { base } from '../shared'
import configuration from '../service.json'
import { postOnline, signIn, signedIn, signOut, clearProof, validLink, proofBody } from './auth'

type Result = { issue?: string; challenge?: string; verifyURL?: string; expires?: number; reset?: number }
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
  if (login && s.session) {
    signOut(s)
    s.issue = 'login'
    refresh('scan')
    return
  }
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
    const verify = !local && s.challenge !== ''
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
      : await postOnline(s, abort.signal)
    const raw = await response.text()
    if (controller !== abort) return
    if (response.status === 429 && !raw) {
      s.issue = 'busy'
      return
    }
    if (!response.ok || (!local && !verify)) {
      const reply: Result = JSON.parse(raw)
      if (
        response.ok &&
        reply.challenge &&
        /^qready=\d{10}\.[a-zA-Z0-9_-]{22}\.[a-zA-Z0-9_-]{43}$/.test(reply.challenge) &&
        typeof reply.expires === 'number' &&
        typeof reply.verifyURL === 'string' &&
        reply.expires <= s.sessionUntil &&
        Number(reply.challenge.slice(7, 17)) === reply.expires &&
        (await validLink(
          reply.verifyURL,
          s.session,
          reply.expires,
          JSON.stringify(proofBody(host, reply.challenge)),
        ))
      ) {
        if (controller !== abort) return
        s.verifyURL = reply.verifyURL
        s.challenge = reply.challenge
        s.expires = reply.expires
        return
      }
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
    s.report = report
    if (!local) signOut(s)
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
