// CloudFront Functions JS 2.0. No secrets. The only public behaviour is
// the exact /session path. The default behaviour MUST require a trusted
// key group. CloudFront itself verifies the ECDSA signature and its expiry.
// Never remove or rewrite any of the reserved query parameters here.
var crypto = require('crypto')
var enabled = false
var pages = 'https://caripson.github.io'

function stop(status) {
  return {
    statusCode: status,
    headers: {
      'access-control-allow-origin': { value: pages },
      'access-control-allow-methods': { value: 'POST' },
      'access-control-allow-headers': { value: 'content-type,x-amz-content-sha256,x-qready-session' },
      'access-control-max-age': { value: '60' },
      'cache-control': { value: 'no-store' },
      'referrer-policy': { value: 'no-referrer' },
    },
  }
}

function handler(event) {
  var r = event.request
  function header(key) {
    var h = r.headers[key]
    return h && !h.multiValue ? h.value : ''
  }
  if (!enabled) return stop(503)
  var login = r.uri === '/session'
  if (header('origin') !== pages || (!login && !/^\/check\/[a-f0-9]{64}(\/[a-f0-9]{64})?$/.test(r.uri)))
    return stop(403)
  // Signing parameters may already have been consumed by CloudFront.
  var fields = Object.keys(r.querystring)
  for (var i = 0; i < fields.length; i++) {
    var field = fields[i]
    var param = r.querystring[field]
    if (
      login ||
      !/^(Expires|Key-Pair-Id|Signature|Hash-Algorithm)$/.test(field) ||
      param.multiValue ||
      !param.value ||
      (field === 'Hash-Algorithm' && param.value !== 'SHA256')
    )
      return stop(403)
  }
  if (r.method === 'OPTIONS') return stop(204)
  var hash = header('x-amz-content-sha256')
  var length = header('content-length')
  if (
    r.method !== 'POST' ||
    header('content-type') !== 'application/json' ||
    !/^[a-f0-9]{64}$/.test(hash) ||
    (length && (!/^[1-9][0-9]{0,3}$/.test(length) || Number(length) > 1024))
  )
    return stop(403)
  var token = header('x-qready-session')
  if (login) {
    if (r.headers['x-qready-session']) return stop(403)
  } else {
    if (!/^v1\.[a-zA-Z0-9_-]{43}\.[0-9]{10}\.[a-zA-Z0-9_-]{43}$/.test(token)) return stop(401)
    var expiry = Number(token.split('.')[2])
    var now = Math.floor(Date.now() / 1000)
    var path = r.uri.split('/')
    if (
      expiry <= now ||
      expiry > now + 1200 ||
      crypto.createHash('sha256').update(token).digest('hex') !== path[2]
    )
      return stop(401)
    if (path.length === 4 && hash !== path[3]) return stop(403)
  }
  // Managed AllViewerExceptHostHeader is required for Lambda URLs on Free.
  // Discard all unnecessary viewer credentials before OAC signs the POST.
  r.cookies = {}
  delete r.headers.authorization
  delete r.headers.referer
  return r
}
