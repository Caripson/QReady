import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

type Header = { value: string; multiValue?: unknown[] }
type Reply = { statusCode: number; headers: Record<string, Header>; body: string }
const origin = 'https://caripson.github.io'
const tls = {
  tlsVersion: 'TLSv1.3',
  cipherSuite: 'TLS_AES_128_GCM_SHA256',
  handshakeType: 'fullHandshake',
  keyExchange: 'X25519MLKEM768',
  signatureScheme: 'ecdsa_secp256r1_sha256',
  signaturePublicKeyType: 'ecdsa_secp256r1',
}
const header = 'cloudfront-viewer-tls-details'
function instance() {
  const api = {
    enabled: false,
    handler: (_event: unknown): Reply => {
      throw Error('Missing handler')
    },
  }
  runInNewContext(readFileSync('aws/browser.js', 'utf8'), api, { timeout: 1000 })
  const headers: Record<string, Header> = {
    origin: { value: origin },
    [header]: { value: JSON.stringify(tls) },
    'user-agent': { value: 'never-forward' },
  }
  const request = {
    method: 'GET',
    uri: '/browser',
    headers,
    querystring: {} as Record<string, Header>,
    cookies: { hidden: { value: 'never-forward' } },
  }
  function call() {
    const response = api.handler({ viewer: { ip: '192.0.2.10' }, request })
    assert.notEqual(response as unknown, request)
    assert.equal(response.headers['access-control-allow-origin'].value, origin)
    assert.match(response.headers['cache-control'].value, /no-store/)
    assert.equal(response.headers['set-cookie'], undefined)
    assert.doesNotMatch(JSON.stringify(response), /192\.0\.2\.10|never-forward|ecdsa_secp256/)
    return response
  }
  return { api, headers, request, call }
}

test('Browser endpoint always responds at the edge, including for errors', () => {
  const { api, headers, request, call } = instance()
  assert.equal(call().statusCode, 503)
  api.enabled = true
  assert.equal(call().statusCode, 200)
  for (const uri of ['/check', '/session', '/browser/', '/browser/anything']) {
    request.uri = uri
    assert.equal(call().statusCode, 403)
  }
  request.uri = '/browser'
  for (const method of ['POST', 'OPTIONS', 'HEAD']) {
    request.method = method
    assert.equal(call().statusCode, 403)
  }
  request.method = 'GET'
  request.querystring = { host: { value: 'never-forward' } }
  assert.equal(call().statusCode, 403)
  request.querystring = {}
  for (const key of ['authorization', 'x-qready-session']) {
    headers[key] = { value: 'never-forward' }
    assert.equal(call().statusCode, 403)
    delete headers[key]
  }
  headers.origin = { value: origin, multiValue: [{}, {}] }
  assert.equal(call().statusCode, 403)
  headers.origin = { value: 'https://example.invalid' }
  assert.equal(call().statusCode, 403)
  delete headers.origin
  assert.equal(call().statusCode, 403)
  headers.origin = { value: origin }
  for (const value of ['null', '{', '[]', 'x'.repeat(1025), JSON.stringify({ tlsVersion: 'other' })]) {
    headers[header] = { value }
    assert.equal(call().statusCode, 503)
  }
  headers[header] = { value: JSON.stringify(tls), multiValue: [] }
  assert.equal(call().statusCode, 503)
  delete headers[header]
  assert.equal(call().statusCode, 503)
})

test('Browser evidence comes from the actual group and distinguishes missing and resumed exchanges', () => {
  const { api, headers, call } = instance()
  api.enabled = true
  const measure = (patch: Partial<typeof tls>) => {
    headers[header] = { value: JSON.stringify({ ...tls, ...patch }) }
    const out = call()
    assert.equal(out.statusCode, 200)
    return JSON.parse(out.body)
  }
  assert.deepEqual(measure({}), {
    protocol: 'TLS 1.3',
    group: 'X25519MLKEM768',
    cipher: tls.cipherSuite,
    handshake: 'fullHandshake',
  })
  for (const [sent, expected] of [
    ['secp256r1mlkem768', 'SecP256r1MLKEM768'],
    ['x25519', 'X25519'],
    ['prime256v1', 'P-256'],
    ['secp384r1', 'P-384'],
    ['NONE', ''],
    ['', ''],
    ['unknownMLKEM', ''],
  ]) {
    assert.equal(measure({ keyExchange: sent, handshakeType: 'connectionReused' }).group, expected)
  }
  assert.equal(measure({ handshakeType: 'sessionResumed' }).group, 'X25519MLKEM768')
  const older = {
    tlsVersion: 'TLSv1.2',
    cipherSuite: 'ECDHE-RSA-AES128-GCM-SHA256',
    keyExchange: 'secp256r1',
  }
  assert.equal(measure(older).group, 'P-256')
  assert.equal(measure({ ...older, handshakeType: 'sessionResumed' }).group, '')
  assert.equal(measure({ ...older, keyExchange: 'X25519MLKEM768' }).group, '')
  assert.deepEqual(
    measure({ keyExchange: 'never-forward', cipherSuite: 'never-forward', handshakeType: 'never-forward' }),
    { protocol: 'TLS 1.3', group: '', cipher: '', handshake: '' },
  )
})
