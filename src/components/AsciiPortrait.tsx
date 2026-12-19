'use client'

import { useEffect, useRef, useState } from 'react'

interface AsciiPayload {
  cols: number
  rows: number
  fps: number
  frames: string[]
}

let cachedPayload: AsciiPayload | null = null

interface AsciiPortraitProps {
  isInverted?: boolean
  className?: string
}

const LINE_HEIGHT = 1.12
const BASE_MEASURE_PX = 10

/**
 * Plays the pre-converted ASCII portrait animation sized to cover its full container
 * (object-fit: cover behavior) with crisp native monospace glyph rendering.
 */
export function AsciiPortrait({
  isInverted = false,
  className = '',
}: AsciiPortraitProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const preRef = useRef<HTMLPreElement | null>(null)
  const [payload, setPayload] = useState<AsciiPayload | null>(cachedPayload)
  const [fontSizePx, setFontSizePx] = useState<number>(14)

  useEffect(() => {
    if (cachedPayload) return
    let cancelled = false

    fetch('/about-ascii.json')
      .then((res) =>
        res.ok ? res.json() : Promise.reject(new Error('Failed to load ASCII data')),
      )
      .then((data: AsciiPayload) => {
        cachedPayload = data
        if (!cancelled) {
          setPayload(data)
        }
      })
      .catch(() => {
        // Ignore transient fetch cancellation
      })

    return () => {
      cancelled = true
    }
  }, [])

  // Measure actual monospace glyph aspect ratio and compute cover font-size for container
  useEffect(() => {
    const container = containerRef.current
    const preEl = preRef.current
    if (!container || !preEl || !payload) return

    const cols = Math.max(1, payload.cols)
    const rows = Math.max(1, payload.rows)

    // Measure monospace character advance ratio once using an offscreen probe span
    const probe = document.createElement('span')
    probe.textContent = 'M'.repeat(40)
    probe.style.position = 'absolute'
    probe.style.visibility = 'hidden'
    probe.style.whiteSpace = 'pre'
    probe.style.fontFamily = preEl.style.fontFamily
    probe.style.fontSize = `${BASE_MEASURE_PX}px`
    probe.style.lineHeight = String(LINE_HEIGHT)
    container.appendChild(probe)
    const probeRect = probe.getBoundingClientRect()
    probe.remove()

    const charRatio =
      probeRect.width > 0 ? probeRect.width / (40 * BASE_MEASURE_PX) : 0.6

    const syncFontSize = () => {
      const rect = container.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return

      const fsWidth = rect.width / (cols * charRatio)
      const fsHeight = rect.height / (rows * LINE_HEIGHT)
      const coverFs = Math.max(fsWidth, fsHeight)
      setFontSizePx(Math.max(5, Number(coverFs.toFixed(2))))
    }

    syncFontSize()
    const observer = new ResizeObserver(syncFontSize)
    observer.observe(container)

    return () => observer.disconnect()
  }, [payload])

  useEffect(() => {
    if (!payload || payload.frames.length === 0) return
    const preEl = preRef.current
    if (!preEl) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (reducedMotion) {
      const midIdx = Math.floor(payload.frames.length / 2)
      preEl.textContent = payload.frames[midIdx] ?? payload.frames[0]
      return
    }

    let frameIdx = 0
    const frameIntervalMs = 1000 / (payload.fps || 15)
    let lastTime = performance.now()
    let rafId = 0

    preEl.textContent = payload.frames[0]

    const tick = (now: number) => {
      if (now - lastTime >= frameIntervalMs) {
        const steps = Math.max(1, Math.floor((now - lastTime) / frameIntervalMs))
        frameIdx = (frameIdx + steps) % payload.frames.length
        preEl.textContent = payload.frames[frameIdx]
        lastTime = now - ((now - lastTime) % frameIntervalMs)
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [payload])

  return (
    <div
      ref={containerRef}
      className={`flex h-full w-full items-center justify-center overflow-hidden select-none ${className}`}
      aria-label="Animated ASCII portrait"
    >
      <pre
        ref={preRef}
        className="m-0 shrink-0 whitespace-pre font-normal tracking-normal transition-colors duration-300"
        style={{
          fontFamily:
            'ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
          fontSize: `${fontSizePx}px`,
          lineHeight: LINE_HEIGHT,
          width: payload ? `${payload.cols}ch` : undefined,
          color: isInverted ? '#141414' : '#FFFFFF',
          opacity: 0.7,
        }}
      >
        {payload?.frames[0] ?? ''}
      </pre>
    </div>
  )
}
