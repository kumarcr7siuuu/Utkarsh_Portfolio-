'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

interface RadialClockProps {
  isInverted: boolean
}

interface SecondEntry {
  abs: number
  sec: number
  startMs: number
  isCollapsing: boolean
  collapseStartMs: number
}

interface StringPhysicsState {
  bend: number
  vel: number
  px: number
  py: number
  seen: boolean
  windPeriod: number
  windPhase: number
  pluckSign: number
}

const HIGHLIGHT_RGB = [255, 86, 16] as const // #ff5610
const DIGIT_EASE = [0.16, 1, 0.3, 1] as const

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Cubic ease-in-out */
function cubicInOut(e: number) {
  return e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2
}

/** Skewed tick progression (8% linear creep + 92% skewed cubic ease-in-out) */
function skewedTickEase(e: number) {
  return 0.92 * cubicInOut(Math.pow(clamp(e, 0, 1), 1.25)) + 0.08 * clamp(e, 0, 1)
}

/** Continuous clock progress f5(X) with 0.6s phase shift */
function continuousTick(secWithFrac: number) {
  const a = secWithFrac + 0.6
  const r = Math.floor(a)
  return r + skewedTickEase(a - r)
}

/** Quartic ease-out for entry overshoot */
function quarticOut(e: number) {
  return 1 - Math.pow(1 - clamp(e, 0, 1), 4)
}

/** Collapse radius curve z3(o1) */
function collapseRadiusCurve(p: number) {
  const s = clamp(p, 0, 1) * 0.855
  return Math.max(0, 1 - 0.088 * s - 1.262 * s * s)
}

/** Deterministic per-minute seeded shuffle for staggered rollover collapse */
function getShuffledOrder(minuteIndex: number) {
  const arr = Array.from({ length: 60 }, (_, i) => i)
  let seed = (minuteIndex * 2654435761) >>> 0
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const j = seed % (i + 1)
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

/** Deterministic PRNG helper for per-second wind & pluck attributes */
function seededUnit(abs: number, salt: number) {
  let x = ((abs + 1) * 747796405 + salt * 2891336453) >>> 0
  x = ((x >> ((x >> 28) + 4)) ^ x) * 277803737
  x = (x >> 22) ^ x
  return (x >>> 0) / 4294967295
}

function formatTwoDigits(n: number) {
  return String(n).padStart(2, '0')
}

/**
 * Exact clone of quynh.moe's live radial clock:
 * - 2D Canvas Bezier strings with rotational inertia, entry pluck, sinusoidal wind, mouse pluck, & pulse gradient
 * - HTML span second labels with 9 o'clock 25.4% overshoot entry, motion blur, #ff5610 -> body ink transition, & staggered collapse
 * - Masked vertical digit-rolling HH : MM center readout
 */
export function RadialClock({ isInverted }: RadialClockProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const centerRef = useRef<HTMLDivElement | null>(null)
  const labelElsRef = useRef<Map<number, HTMLSpanElement>>(new Map())
  const physicsRef = useRef<Map<number, StringPhysicsState>>(new Map())
  const pointerRef = useRef({
    x: -9999,
    y: -9999,
    vx: 0,
    vy: 0,
    active: false,
    lastMoveMs: 0,
  })

  const isInvertedRef = useRef(isInverted)
  isInvertedRef.current = isInverted

  const [mounted, setMounted] = useState(false)
  const [timeText, setTimeText] = useState({ hours: '00', minutes: '00' })
  const [activeEntries, setActiveEntries] = useState<SecondEntry[]>([])
  const prevCharsRef = useRef<string[]>(['0', '0', '\u00a0', ':', '\u00a0', '0', '0'])
  const [digitGen, setDigitGen] = useState<number[]>([0, 0, 0, 0, 0, 0, 0])
  const [digitStagger, setDigitStagger] = useState<number[]>([0, 0, 0, 0, 0, 0, 0])

  const shuffleCacheRef = useRef<Map<number, number[]>>(new Map())

  const getRank = (minuteIdx: number, secIdx: number) => {
    let ranks = shuffleCacheRef.current.get(minuteIdx)
    if (!ranks) {
      ranks = getShuffledOrder(minuteIdx)
      shuffleCacheRef.current.set(minuteIdx, ranks)
      if (shuffleCacheRef.current.size > 4) {
        const oldest = shuffleCacheRef.current.keys().next().value
        if (oldest !== undefined) shuffleCacheRef.current.delete(oldest)
      }
    }
    return ranks[secIdx] ?? secIdx
  }

  // Track pointer velocity over the clock container for interactive string plucking
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      const nx = e.clientX - rect.left
      const ny = e.clientY - rect.top
      const now = performance.now()
      const dt = Math.max(0.008, (now - pointerRef.current.lastMoveMs) / 1000)
      if (pointerRef.current.active) {
        pointerRef.current.vx = clamp((nx - pointerRef.current.x) / dt, -1800, 1800)
        pointerRef.current.vy = clamp((ny - pointerRef.current.y) / dt, -1800, 1800)
      }
      pointerRef.current.x = nx
      pointerRef.current.y = ny
      pointerRef.current.active = true
      pointerRef.current.lastMoveMs = now
    }

    const onLeave = () => {
      pointerRef.current.active = false
      pointerRef.current.vx = 0
      pointerRef.current.vy = 0
    }

    el.addEventListener('pointermove', onMove, { passive: true })
    el.addEventListener('pointerleave', onLeave)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  // Sync active seconds list & center HH : MM digit roll transitions
  useEffect(() => {
    setMounted(true)
    let lastAbsSec = -1

    const syncClockState = () => {
      const nowMs = Date.now()
      const now = new Date(nowMs)
      const sec = now.getSeconds()
      const hrs = formatTwoDigits(now.getHours())
      const mins = formatTwoDigits(now.getMinutes())
      const minuteIdx = Math.floor(nowMs / 60000)
      const minuteStartMs = minuteIdx * 60000
      const absSec = minuteIdx * 60 + sec

      if (absSec === lastAbsSec) return
      lastAbsSec = absSec

      // Center HH : MM vertical digit roll stagger
      const nextChars = [
        hrs[0],
        hrs[1],
        '\u00a0',
        ':',
        '\u00a0',
        mins[0],
        mins[1],
      ]
      setTimeText({ hours: hrs, minutes: mins })
      setDigitGen((prevGen) => {
        const nextGen = [...prevGen]
        const nextStagger = [0, 0, 0, 0, 0, 0, 0]
        let changedCount = 0
        for (let i = 0; i < 7; i += 1) {
          if (nextChars[i] !== prevCharsRef.current[i]) {
            nextGen[i] += 1
            nextStagger[i] = changedCount * 0.05
            changedCount += 1
          }
        }
        prevCharsRef.current = nextChars
        if (changedCount > 0) {
          setDigitStagger(nextStagger)
        }
        return nextGen
      })

      // Build current minute ticks (0..sec) plus still-collapsing ticks from prior minute
      const entries: SecondEntry[] = []

      // Prior minute collapsing entries during first ~1.65s of new minute (or last 0.9s of minute)
      const prevMinuteIdx = minuteIdx - 1
      const prevMinuteEndMs = minuteStartMs
      const msIntoMinute = nowMs - minuteStartMs
      if (msIntoMinute < 1700) {
        for (let s = 0; s < 60; s += 1) {
          const rank = getRank(prevMinuteIdx, s)
          const collapseStartMs =
            prevMinuteEndMs - 900 + (rank * 1000) / 60
          if (nowMs < collapseStartMs + 550) {
            entries.push({
              abs: prevMinuteIdx * 60 + s,
              sec: s,
              startMs: prevMinuteEndMs - 60000 + s * 1000,
              isCollapsing: true,
              collapseStartMs,
            })
          }
        }
      }

      // Current minute entries
      for (let s = 0; s <= sec; s += 1) {
        const rank = getRank(minuteIdx, s)
        const collapseStartMs =
          minuteStartMs + 59100 + (rank * 1000) / 60
        entries.push({
          abs: minuteIdx * 60 + s,
          sec: s,
          startMs: minuteStartMs + s * 1000,
          isCollapsing: sec === 59 && nowMs >= collapseStartMs,
          collapseStartMs,
        })
      }

      setActiveEntries(entries)

      // Prune stale physics entries older than 2 minutes
      for (const key of physicsRef.current.keys()) {
        if (key < (minuteIdx - 1) * 60) {
          physicsRef.current.delete(key)
        }
      }
    }

    syncClockState()
    const timer = window.setInterval(syncClockState, 100)
    return () => window.clearInterval(timer)
  }, [])

  // 60fps Canvas & DOM transform loop for strings + second labels
  useEffect(() => {
    if (!mounted) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    let rafId = 0
    let lastFrameMs = performance.now()
    let lastReducedTick = -1

    const renderFrame = (frameNow: number) => {
      const container = containerRef.current
      const canvas = canvasRef.current
      if (!container || !canvas) {
        rafId = window.requestAnimationFrame(renderFrame)
        return
      }

      const rect = container.getBoundingClientRect()
      const width = rect.width
      const height = rect.height
      if (width <= 0 || height <= 0) {
        rafId = window.requestAnimationFrame(renderFrame)
        return
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const targetW = Math.round(width * dpr)
      const targetH = Math.round(height * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        rafId = window.requestAnimationFrame(renderFrame)
        return
      }

      const nowMs = Date.now()
      const now = new Date(nowMs)
      const sec = now.getSeconds()
      const ms = now.getMilliseconds()
      const secWithFrac = sec + ms / 1000

      if (reducedMotion && sec === lastReducedTick) {
        rafId = window.requestAnimationFrame(renderFrame)
        return
      }
      lastReducedTick = sec

      const dt = Math.min(0.033, Math.max(0.001, (frameNow - lastFrameMs) / 1000))
      lastFrameMs = frameNow

      // Decay pointer velocity when pointer stops moving
      if (frameNow - pointerRef.current.lastMoveMs > 45) {
        pointerRef.current.vx *= 0.8
        pointerRef.current.vy *= 0.8
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const cx = width / 2
      const cy = height / 2
      const fontSize = width < 360 ? 8 : 10
      // Keep 25.4% 9-o'clock overshoot + label inside narrow mobile & short landscape viewports
      const orbitRadius = clamp(Math.min(width * 0.36, height * 0.36) - 5, 80, 220)
      const centerWidth = centerRef.current?.offsetWidth ?? 130
      const minR = Math.min(0.6, (centerWidth / 2 + 8) / orbitRadius)
      const lineMaxRadius = Math.max(24, orbitRadius - (fontSize * 1.2) / 2 - 6)

      const bodyRgb = isInvertedRef.current ? [20, 20, 20] : [255, 255, 255]
      const bodyAlpha = 0.6
      const tSec = frameNow / 1000
      const minuteIdx = Math.floor(nowMs / 60000)
      const minuteStartMs = minuteIdx * 60000
      const l1 = reducedMotion ? sec + 1 : continuousTick(secWithFrac)

      // Iterate mounted DOM labels
      labelElsRef.current.forEach((el, abs) => {
        const entryMinuteIdx = Math.floor(abs / 60)
        const entrySec = abs % 60
        const entryStartMs = entryMinuteIdx * 60000 + entrySec * 1000
        const entryAge = (nowMs - entryStartMs) / 1000

        if (entryAge < 0) {
          el.style.opacity = '0'
          return
        }

        // Compute continuous minute-aligned tick coordinate for this entry
        const entryMinuteOffset = (entryMinuteIdx - minuteIdx) * 60
        const localTickTarget = entrySec + 1 + entryMinuteOffset

        // Angle: 180deg = 9 o'clock when l1 === localTickTarget, moving clockwise
        const angleDeg = 180 - 6 * (l1 - localTickTarget)
        const angleRad = (angleDeg * Math.PI) / 180
        const cosA = Math.cos(angleRad)
        const sinA = Math.sin(angleRad)

        // Check collapse state
        const rank = getRank(entryMinuteIdx, entrySec)
        const collapseStartMs =
          (entryMinuteIdx + 1) * 60000 - 900 + (rank * 1000) / 60
        const collapseAge = (nowMs - collapseStartMs) / 1000

        let h1 = orbitRadius
        let opacity = 1
        let blurPx = 0
        let colorStr = `rgba(${bodyRgb[0]}, ${bodyRgb[1]}, ${bodyRgb[2]}, ${bodyAlpha})`
        let lineScale = 1

        if (collapseAge > 0 && !reducedMotion) {
          // Collapsing inward during staggered rollover
          const cp = clamp(collapseAge / 0.5, 0, 1)
          const rFactor = collapseRadiusCurve(cp)
          h1 = orbitRadius * rFactor
          lineScale = rFactor
          opacity =
            rFactor <= minR ? 0 : smoothstep(minR, minR + 0.3, rFactor)
        } else if (entryAge < 0.45 && !reducedMotion) {
          // Entering at 9 o'clock: quartic ease-out from 25.4% overshoot + blur + #ff5610 flash
          const o1 = quarticOut(entryAge / 0.45)
          h1 = orbitRadius + orbitRadius * 0.254 * (1 - o1)
          lineScale = o1
          opacity = smoothstep(0, 0.1, entryAge)
          blurPx = 1.5 * (1 - o1)

          const colorMix = smoothstep(0.1, 0.28, entryAge)
          const r = Math.round(
            HIGHLIGHT_RGB[0] + (bodyRgb[0] - HIGHLIGHT_RGB[0]) * colorMix,
          )
          const g = Math.round(
            HIGHLIGHT_RGB[1] + (bodyRgb[1] - HIGHLIGHT_RGB[1]) * colorMix,
          )
          const b = Math.round(
            HIGHLIGHT_RGB[2] + (bodyRgb[2] - HIGHLIGHT_RGB[2]) * colorMix,
          )
          const a = 1 + (bodyAlpha - 1) * colorMix
          colorStr = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`
        } else if (entryMinuteIdx < minuteIdx) {
          opacity = 0
          lineScale = 0
        }

        const lx = cx + cosA * h1
        const ly = cy - sinA * h1

        el.style.transform = `translate3d(${lx.toFixed(2)}px, ${ly.toFixed(2)}px, 0px) translate(-50%, -50%)`
        el.style.opacity = opacity.toFixed(3)
        el.style.color = colorStr
        el.style.filter = blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : ''

        // Draw Canvas Bezier string with spring + inertia + wind + mouse pluck + pulse
        const lr = lineMaxRadius * lineScale
        if (lr <= 2 || opacity <= 0.005) return

        const endX = cx + cosA * lr
        const endY = cy - sinA * lr
        const vx = -(endY - cy) / lr
        const vy = (endX - cx) / lr

        let st = physicsRef.current.get(abs)
        if (!st) {
          st = {
            bend: 0,
            vel: 0,
            px: endX,
            py: endY,
            seen: false,
            windPeriod: 5 + seededUnit(abs, 1) * 6,
            windPhase: seededUnit(abs, 2) * Math.PI * 2,
            pluckSign: seededUnit(abs, 3) > 0.5 ? 1 : -1,
          }
          physicsRef.current.set(abs, st)
        }

        if (!reducedMotion) {
          if (!st.seen) {
            if (entryAge < 0.45) {
              st.vel += 260 * st.pluckSign
            }
            st.seen = true
            st.px = endX
            st.py = endY
          } else {
            // 1. Rotational inertia lag
            st.bend -=
              ((endX - st.px) * vx + (endY - st.py) * vy) * 0.5 * 1.2
          }

          // 2. Interactive mouse pluck
          if (pointerRef.current.active) {
            const pSpeed = Math.hypot(
              pointerRef.current.vx,
              pointerRef.current.vy,
            )
            if (pSpeed > 15) {
              const segDx = endX - cx
              const segDy = endY - cy
              const lenSq = segDx * segDx + segDy * segDy
              const proj = clamp(
                ((pointerRef.current.x - cx) * segDx +
                  (pointerRef.current.y - cy) * segDy) /
                  lenSq,
                0,
                1,
              )
              const closestX = cx + proj * segDx
              const closestY = cy + proj * segDy
              const dist = Math.hypot(
                pointerRef.current.x - closestX,
                pointerRef.current.y - closestY,
              )
              if (dist < 250) {
                const perpSpeed =
                  pointerRef.current.vx * vx + pointerRef.current.vy * vy
                const falloff =
                  Math.pow(1 - dist / 250, 1.7) * Math.sin(Math.PI * proj)
                st.vel += clamp(perpSpeed * 0.45, -900, 900) * falloff * (2400 / 900) * dt
              }
            }
          }

          // 3. Per-line sinusoidal wind
          const windTarget =
            Math.sin((tSec / st.windPeriod) * Math.PI * 2 + st.windPhase) * 18

          // 4. Damped harmonic spring
          const accel = -140 * (st.bend - windTarget) - 14 * st.vel
          st.vel += accel * dt
          st.bend = clamp(st.bend + st.vel * dt, -60, 60)
          st.px = endX
          st.py = endY
        } else {
          st.bend = 0
        }

        const ctrlX = (cx + endX) / 2 + vx * st.bend * 2
        const ctrlY = (cy + endY) / 2 + vy * st.bend * 2

        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY)
        ctx.lineWidth = 0.5
        ctx.lineCap = 'round'

        if (reducedMotion) {
          ctx.strokeStyle = `rgba(${bodyRgb[0]}, ${bodyRgb[1]}, ${bodyRgb[2]}, ${(bodyAlpha * 0.25 * opacity).toFixed(3)})`
        } else {
          // 7-stop animated radial pulse gradient
          const grad = ctx.createLinearGradient(cx, cy, endX, endY)
          const pulsePos = (tSec * 0.8 + entrySec * 0.04) % 1.3 - 0.15
          for (let sIdx = 0; sIdx <= 6; sIdx += 1) {
            const stop = sIdx / 6
            const distFromPulse = Math.abs(stop - pulsePos)
            const wave =
              distFromPulse < 0.3
                ? Math.pow(Math.cos((distFromPulse / 0.3) * (Math.PI / 2)), 2)
                : 0
            const stopAlpha =
              bodyAlpha * (0.25 + 0.8 * 0.75 * wave) * opacity
            grad.addColorStop(
              stop,
              `rgba(${bodyRgb[0]}, ${bodyRgb[1]}, ${bodyRgb[2]}, ${stopAlpha.toFixed(3)})`,
            )
          }
          ctx.strokeStyle = grad
        }

        ctx.stroke()
      })

      // Ensure minuteStartMs doesn't look unused
      void minuteStartMs

      rafId = window.requestAnimationFrame(renderFrame)
    }

    rafId = window.requestAnimationFrame(renderFrame)
    return () => window.cancelAnimationFrame(rafId)
  }, [mounted])

  const centerChars = useMemo(
    () => [
      timeText.hours[0],
      timeText.hours[1],
      '\u00a0',
      ':',
      '\u00a0',
      timeText.minutes[0],
      timeText.minutes[1],
    ],
    [timeText.hours, timeText.minutes],
  )

  const titleColor = isInverted ? '#1a0902' : '#FFFFFF'

  return (
    <div
      ref={containerRef}
      className="relative h-full min-h-[260px] w-full touch-none select-none sm:min-h-[340px]"
      aria-label={`Live radial clock ${timeText.hours}:${timeText.minutes}`}
    >
      {/* Canvas 2D string physics layer */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Second number spans */}
      <div className="pointer-events-none absolute inset-0">
        {activeEntries.map((entry) => (
          <span
            key={entry.abs}
            ref={(el) => {
              if (el) {
                labelElsRef.current.set(entry.abs, el)
              } else {
                labelElsRef.current.delete(entry.abs)
              }
            }}
            className="absolute top-0 left-0 font-sans text-[10px] leading-none font-bold tracking-normal tabular-nums will-change-transform"
            style={{ opacity: 0 }}
          >
            {formatTwoDigits(entry.sec)}
          </span>
        ))}
      </div>

      {/* Center HH : MM masked vertical digit roller */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        style={{ color: titleColor }}
      >
        <div
          ref={centerRef}
          className="inline-flex items-baseline font-sans text-[30px] leading-[1.1] font-bold tracking-[-0.01em] tabular-nums transition-colors duration-350 ease-in-out sm:text-[40px] lg:text-[44px]"
        >
          {centerChars.map((ch, idx) => {
            const isColon = ch === ':'
            return (
              <span
                key={idx}
                className={`relative inline-block overflow-hidden pb-[0.14em] -mb-[0.14em] ${
                  isColon ? 'top-[-0.11em]' : ''
                }`}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={`${idx}-${digitGen[idx]}`}
                    initial={{ y: '120%' }}
                    animate={{ y: '0%' }}
                    exit={{ y: '-120%', position: 'absolute', left: 0, top: 0 }}
                    transition={{
                      duration: 0.62,
                      delay: digitStagger[idx],
                      ease: DIGIT_EASE,
                    }}
                    className="inline-block"
                  >
                    {ch}
                  </motion.span>
                </AnimatePresence>
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}
