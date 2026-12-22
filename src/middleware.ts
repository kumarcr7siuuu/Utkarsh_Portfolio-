import { NextResponse, type NextRequest } from 'next/server'

const ALLOWED_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

const BLOCKED_PROBE_PREFIXES = [
  '/.env',
  '/.git',
  '/.hg',
  '/.svn',
  '/.htaccess',
  '/.htpasswd',
  '/wp-admin',
  '/wp-login',
  '/wp-content',
  '/wp-includes',
  '/xmlrpc.php',
  '/phpinfo',
  '/phpmyadmin',
  '/cgi-bin',
  '/actuator',
  '/_next/image',
] as const

const PERMISSIONS_POLICY = [
  'accelerometer=()',
  'autoplay=()',
  'camera=()',
  'display-capture=()',
  'encrypted-media=()',
  'fullscreen=(self)',
  'geolocation=()',
  'gyroscope=()',
  'hid=()',
  'idle-detection=()',
  'magnetometer=()',
  'microphone=()',
  'midi=()',
  'payment=()',
  'picture-in-picture=()',
  'publickey-credentials-get=()',
  'screen-wake-lock=()',
  'serial=()',
  'usb=()',
  'xr-spatial-tracking=()',
].join(', ')

function generateNonce(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function buildContentSecurityPolicy(nonce: string, isDev: boolean): string {
  const scriptDirectives = isDev
    ? `'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`
    : `'self' 'nonce-${nonce}' 'strict-dynamic'`

  const connectDirectives = isDev ? "'self' ws: wss:" : "'self'"

  const directives = [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
    `script-src ${scriptDirectives}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${connectDirectives}`,
    "media-src 'none'",
    "worker-src 'none'",
    "manifest-src 'self'",
  ]

  if (!isDev) {
    directives.push('upgrade-insecure-requests')
  }

  return directives.join('; ')
}

function applySecurityHeaders(
  response: NextResponse,
  cspHeader: string,
  isDev: boolean,
) {
  response.headers.set('Content-Security-Policy', cspHeader)
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('Permissions-Policy', PERMISSIONS_POLICY)
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin')
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin')
  response.headers.set('X-Permitted-Cross-Domain-Policies', 'none')
  response.headers.set('X-DNS-Prefetch-Control', 'off')
  response.headers.set('Origin-Agent-Cluster', '?1')

  if (!isDev) {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload',
    )
  }
}

export function middleware(request: NextRequest) {
  const isDev = process.env.NODE_ENV === 'development'

  // 1. Strict HTTP method allowlist (read-only static/SSR portfolio)
  if (!ALLOWED_METHODS.has(request.method.toUpperCase())) {
    return new NextResponse('Method Not Allowed', {
      status: 405,
      headers: {
        Allow: 'GET, HEAD, OPTIONS',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    })
  }

  // 2. Reject forged Next.js Server Action requests (no Server Actions exist)
  if (
    request.headers.has('next-action') ||
    request.headers.has('x-action')
  ) {
    return new NextResponse('Forbidden', {
      status: 403,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    })
  }

  // 3. Guard against oversized URLs / query strings
  const { pathname, search } = request.nextUrl
  if (pathname.length > 512 || search.length > 1024) {
    return new NextResponse('URI Too Long', {
      status: 414,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    })
  }

  // 4. Reject path traversal, null-byte, or backslash injection attempts
  let decodedPath = pathname
  try {
    decodedPath = decodeURIComponent(pathname)
  } catch {
    return new NextResponse('Bad Request', {
      status: 400,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    })
  }

  if (
    decodedPath.includes('\0') ||
    decodedPath.includes('\\') ||
    decodedPath.includes('..')
  ) {
    return new NextResponse('Bad Request', {
      status: 400,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    })
  }

  // 5. Block common automated vulnerability scanner probes
  const lowerPath = decodedPath.toLowerCase()
  if (
    BLOCKED_PROBE_PREFIXES.some((prefix) => lowerPath.startsWith(prefix)) ||
    lowerPath.endsWith('.php') ||
    lowerPath.endsWith('.asp') ||
    lowerPath.endsWith('.aspx') ||
    lowerPath.endsWith('.jsp') ||
    lowerPath.endsWith('.env')
  ) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-store',
      },
    })
  }

  // 6. Attach per-request cryptographic nonce & strict CSP
  const nonce = generateNonce()
  const cspHeader = buildContentSecurityPolicy(nonce, isDev)

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', cspHeader)

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })

  applySecurityHeaders(response, cspHeader, isDev)
  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static asset files and Next.js static bundles,
     * which still receive baseline security headers from next.config.mjs.
     */
    {
      source:
        '/((?!_next/static|_next/image|_vercel|favicon\\.svg|icons\\.svg|logo\\.svg|images/).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
