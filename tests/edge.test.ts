import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import crypto from 'node:crypto'

test('QR-39 viewer rejects mismatched credentials, payloads and preflights before Lambda', () => {
  const source = readFileSync('aws/edge.js', 'utf8')
  const api = {
    require: (s: string) => {
      assert.equal(s, 'crypto')
      return crypto
    },
    enabled: false,
    handler: (_event: unknown) => ({ statusCode: 0 }),
  }
  runInNewContext(source, api, { timeout: 1000 })
  const headers: Record<string, { value: string; multiValue?: unknown[] }> = {
    origin: { value: 'https://caripson.github.io' },
    'content-type': { value: 'application/json' },
    'x-amz-content-sha256': { value: 'a'.repeat(64) },
  }
  const now = Math.floor(Date.now() / 1000)
  const token = (exp: number) => 'v1.' + 'a'.repeat(43) + '.' + exp + '.' + 'b'.repeat(43)
  const valid = token(now + 100)
  const path = '/check/' + crypto.createHash('sha256').update(valid).digest('hex')
  const request = {
    uri: path,
    method: 'POST',
    headers,
    querystring: {} as Record<string, { value: string }>,
    cookies: { hidden: { value: 'never-forward' } },
  }
  const handle = () => api.handler({ request })
  assert.equal(handle().statusCode, 503)
  api.enabled = true
  assert.equal(handle().statusCode, 401)
  request.method = 'OPTIONS'
  assert.equal(handle().statusCode, 204)
  request.method = 'POST'
  for (const value of ['forged', token(now - 1), token(now + 3600), valid.replace('v1.a', 'v1.b')]) {
    headers['x-qready-session'] = { value }
    assert.equal(handle().statusCode, 401)
  }
  headers['x-qready-session'] = { value: valid }
  headers.authorization = { value: 'never-forward' }
  headers.referer = { value: 'never-forward' }
  assert.equal(handle(), request)
  assert.equal(headers.authorization, undefined)
  assert.equal(headers.referer, undefined)
  assert.deepEqual(Object.keys(request.cookies), [])
  request.uri = path + '/' + headers['x-amz-content-sha256'].value
  const reserved = {
    Expires: { value: String(now + 100) },
    'Key-Pair-Id': { value: 'KTEST' },
    Signature: { value: 'opaque' },
    'Hash-Algorithm': { value: 'SHA256' },
  }
  request.querystring = reserved
  assert.equal(handle(), request)
  assert.equal(request.querystring, reserved)
  headers['x-amz-content-sha256'].value = 'b'.repeat(64)
  assert.equal(handle().statusCode, 403)
  headers['x-amz-content-sha256'].value = 'a'.repeat(64)
  request.querystring = { unexpected: { value: '1' } }
  assert.equal(handle().statusCode, 403)
  request.querystring = {}
  request.uri = '/check'
  assert.equal(handle().statusCode, 403)
  request.uri = '/session'
  assert.equal(handle().statusCode, 403)
  delete headers['x-qready-session']
  assert.equal(handle(), request)
  headers['content-length'] = { value: '1025' }
  assert.equal(handle().statusCode, 403)
  delete headers['content-length']
  headers.origin.value = 'https://other.invalid'
  assert.equal(handle().statusCode, 403)
})
