'use client'

import { useEffect, useRef } from 'react'

interface FilmGrainOverlayProps {
  /** Overall grain strength (0–1). Defaults to 0.22 with soft-light blending. */
  opacity?: number
  /** Target grain refresh rate in frames per second. */
  fps?: number
  /** Seamless noise tile size in physical pixels. */
  tileSize?: number
}

/**
 * Generates a seamless, fine-grained 2D noise tile centered at mid-gray (128)
 * with subtle micro-smoothing so soft-light blending looks like fine 35mm grain.
 */
function createOrganicNoiseTile(size: number): HTMLCanvasElement {
  const tile = document.createElement('canvas')
  tile.width = size
  tile.height = size
  const ctx = tile.getContext('2d')
  if (!ctx) return tile

  // Triangular distribution around 128 for gentle contrast without harsh speckles
  const raw = new Float32Array(size * size)
  for (let i = 0; i < raw.length; i += 1) {
    const sample = 128 + (Math.random() + Math.random() - 1) * 145
    raw[i] = Math.max(0, Math.min(255, sample))
  }

  // Light toroidal micro-smooth [0.5,1,0.5; 1,6,1; 0.5,1,0.5] / 12 keeps grain tight & small
  const img = ctx.createImageData(size, size)
  const data = img.data

  for (let y = 0; y < size; y += 1) {
    const ym = (y - 1 + size) % size
    const yp = (y + 1) % size
    for (let x = 0; x < size; x += 1) {
      const xm = (x - 1 + size) % size
      const xp = (x + 1) % size

      const smoothed =
        (raw[ym * size + xm] * 0.5 +
          raw[ym * size + x] +
          raw[ym * size + xp] * 0.5 +
          raw[y * size + xm] +
          raw[y * size + x] * 6 +
          raw[y * size + xp] +
          raw[yp * size + xm] * 0.5 +
          raw[yp * size + x] +
          raw[yp * size + xp] * 0.5) /
        12

      const v = Math.round(smoothed)
      const px = (y * size + x) * 4
      data[px] = v
      data[px + 1] = v
      data[px + 2] = v
      data[px + 3] = 255
    }
  }

  ctx.putImageData(img, 0, 0)
  return tile
}

/**
 * Lightweight HiDPI Canvas 2D fine film grain overlay scoped to its parent image container.
 */
export function FilmGrainOverlay({
  opacity = 0.22,
  fps = 14,
  tileSize = 256,
}: FilmGrainOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const tiles = Array.from({ length: 6 }, () => createOrganicNoiseTile(tileSize))
    const patterns = tiles
      .map((tile) => ctx.createPattern(tile, 'repeat'))
      .filter((p): p is CanvasPattern => p !== null)

    const syncSize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.max(1, Math.round((rect?.width ?? canvas.clientWidth) * dpr))
      const h = Math.max(1, Math.round((rect?.height ?? canvas.clientHeight) * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
    }

    syncSize()
    const resizeObserver = new ResizeObserver(syncSize)
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement)
    }

    const frameIntervalMs = Math.max(16, Math.round(1000 / fps))
    let frameIdx = 0
    let lastDraw = 0
    let rafId = 0

    const draw = (now: number) => {
      if (now - lastDraw >= frameIntervalMs || lastDraw === 0) {
        lastDraw = now
        syncSize()
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        const pattern = patterns[frameIdx % patterns.length]
        if (pattern) {
          ctx.fillStyle = pattern
          ctx.fillRect(0, 0, canvas.width, canvas.height)
        }
        frameIdx += 1
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw)
      }
    }

    rafId = window.requestAnimationFrame(draw)

    return () => {
      resizeObserver.disconnect()
      window.cancelAnimationFrame(rafId)
    }
  }, [fps, tileSize])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full mix-blend-soft-light"
      style={{ opacity }}
    />
  )
}
