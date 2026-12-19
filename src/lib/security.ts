const ALLOWED_PROTOCOLS = new Set(['https:', 'http:', 'mailto:', 'tel:'])
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/

/**
 * Strictly validates navigation/link URLs against an allowlist of safe schemes
 * to prevent javascript:, data:, vbscript:, or protocol-relative open redirects.
 */
export function sanitizeHref(rawUrl: string, allowRelative = true): string {
  const trimmed = rawUrl.replace(/[\u0000-\u001F\u007F]/g, '').trim()
  if (!trimmed) return '#'

  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed
  }

  try {
    const parsed = new URL(trimmed)
    if (ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return trimmed
    }
  } catch {
    return '#'
  }

  return '#'
}

/**
 * Validates CSS hex color tokens before applying them to inline style attributes.
 */
export function sanitizeHexColor(value: string, fallback = '#141414'): string {
  return HEX_COLOR_RE.test(value.trim()) ? value.trim() : fallback
}
