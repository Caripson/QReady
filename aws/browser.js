// Separate CloudFront viewer-request function, associated only with /browser.
// Every branch returns a response at the edge. Never return the request to
// the origin. Require the generated CloudFront-Viewer-TLS-Details header.
var enabled = false
var pages = 'https://caripson.github.io'

function reply(code, body) {
  return {
    statusCode: code,
    headers: {
      'access-control-allow-origin': { value: pages },
      'cache-control': { value: 'private, no-store' },
      'content-type': { value: 'application/json' },
      'x-content-type-options': { value: 'nosniff' },
      'referrer-policy': { value: 'no-referrer' },
    },
    body: JSON.stringify(body),
  }
}

function groupName(name) {
  switch (typeof name === 'string' ? name.toLowerCase() : '') {
    case 'x25519mlkem768':
      return 'X25519MLKEM768'
    case 'secp256r1mlkem768':
      return 'SecP256r1MLKEM768'
    case 'secp384r1mlkem1024':
      return 'SecP384r1MLKEM1024'
    case 'x25519':
      return 'X25519'
    case 'prime256v1':
    case 'secp256r1':
      return 'P-256'
    case 'secp384r1':
      return 'P-384'
    case 'secp521r1':
      return 'P-521'
    default:
      return ''
  }
}

function handler(event) {
  var r = event.request
  if (!enabled) return reply(503, {})
  var origin = r.headers.origin
  if (
    r.method !== 'GET' ||
    r.uri !== '/browser' ||
    Object.keys(r.querystring).length !== 0 ||
    !origin ||
    origin.multiValue ||
    origin.value !== pages ||
    r.headers.authorization ||
    r.headers['x-qready-session']
  )
    return reply(403, {})

  var meta = r.headers['cloudfront-viewer-tls-details']
  if (!meta || meta.multiValue || !meta.value || meta.value.length > 1024) return reply(503, {})
  var info
  try {
    info = JSON.parse(meta.value)
  } catch (e) {
    return reply(503, {})
  }
  if (!info || (info.tlsVersion !== 'TLSv1.3' && info.tlsVersion !== 'TLSv1.2')) return reply(503, {})
  var tls13 = info.tlsVersion === 'TLSv1.3'
  var group = groupName(info.keyExchange)
  var kind = info.handshakeType
  if (kind !== 'fullHandshake' && kind !== 'connectionReused' && kind !== 'sessionResumed') kind = ''
  // A resumed TLS 1.2 session has no new key exchange. Missing values and
  // unfamiliar groups remain unknown. Never infer support from a cipher suite.
  if (!tls13 && (kind === 'sessionResumed' || group.indexOf('MLKEM') !== -1)) group = ''
  var suite = info.cipherSuite
  var known = tls13
    ? /^TLS_(AES_128_GCM_SHA256|AES_256_GCM_SHA384|CHACHA20_POLY1305_SHA256)$/
    : /^ECDHE-(RSA|ECDSA)-(AES(128|256)(-GCM)?-SHA(256|384)?|CHACHA20-POLY1305)$/
  return reply(200, {
    protocol: tls13 ? 'TLS 1.3' : 'TLS 1.2',
    group: group,
    cipher: typeof suite === 'string' && known.test(suite) ? suite : '',
    handshake: kind,
  })
}
