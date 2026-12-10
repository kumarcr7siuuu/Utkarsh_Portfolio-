'use client'

import { useEffect, useMemo, useRef } from 'react'
import type { PortfolioProject } from '@/data/projects'

export type IntroPhase =
  | 'idle'
  | 'dealing'
  | 'arranging'
  | 'expanding'
  | 'revealing'
  | 'rest'

interface ProjectIntroStageProps {
  projects: PortfolioProject[]
  active: boolean
  onPhaseChange?: (phase: IntroPhase) => void
  onComplete: () => void
}

interface ThumbSlot {
  k: number
  zIndex: number
  project: PortfolioProject
  rxNorm: number
  ryNorm: number
  deckScale: number
}

const THUMB_BASE_W = 160
const THUMB_BASE_H = 178
const HERO_MID_W = 480
const HERO_MID_H = 534
const THUMB_STRIDE = 218 // 178 card height + 40 gap
const DEAL_ORDER_K = [-3, 3, -2, 2, -1, 1] as const

const DEAL_START_S = 0.2
const PILE_HOLD_S = 0.55
const PHASE2_DUR_S = 1.164
const COLUMN_HOLD_S = 0.15
const PHASE3_DUR_S = 1.2
const REVEAL_LOCK_S = 0.35

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function power1InOut(t: number) {
  const x = clamp(t, 0, 1)
  return -(Math.cos(Math.PI * x) - 1) / 2
}

function power2InOut(t: number) {
  const x = clamp(t, 0, 1)
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}

function power3InOut(t: number) {
  const x = clamp(t, 0, 1)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

function computeResponsiveScale(w: number, h: number) {
  const gutter = Math.min(40, w * 0.08)
  return clamp(Math.min((w - 2 * gutter) / HERO_MID_W, (0.75 * h) / HERO_MID_H), 0.32, 1)
}

/**
 * Post-reveal intro choreography for the work stage:
 * 1. Rapidly deals cards into a central scattered pile with the hero landing on top
 * 2. Un-scatters flanking cards into a vertical column as the center hero scales up
 * 3. Expands the hero full-bleed with subtle zoom & contrast dim while pushing thumbnails off-screen
 */
export function ProjectIntroStage({
  projects,
  active,
  onPhaseChange,
  onComplete,
}: ProjectIntroStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const baseCardRef = useRef<HTMLDivElement | null>(null)
  const thumbRefs = useRef<(HTMLDivElement | null)[]>([])
  const heroOuterRef = useRef<HTMLDivElement | null>(null)
  const heroInnerRef = useRef<HTMLDivElement | null>(null)
  const heroImgRef = useRef<HTMLImageElement | null>(null)
  const heroScrimRef = useRef<HTMLDivElement | null>(null)

  const onPhaseChangeRef = useRef(onPhaseChange)
  onPhaseChangeRef.current = onPhaseChange
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  const heroProject = projects[0]
  const baseSeedProject = projects[2 % projects.length] ?? heroProject

  const thumbSlots = useMemo<ThumbSlot[]>(() => {
    const count = projects.length
    return DEAL_ORDER_K.map((k, idx) => {
      const wrappedIdx = ((k % count) + count) % count
      let rxNorm = Math.random() * 2 - 1
      const ryNorm = Math.random() * 2 - 1
      if (Math.abs(rxNorm) < 0.45 && Math.abs(ryNorm) < 0.45) {
        rxNorm *= 1.8
      }
      const deckScale = 1 + (Math.random() * 0.72 - 0.22) * 1.2
      return {
        k,
        zIndex: 3 + idx,
        project: projects[wrappedIdx] ?? heroProject,
        rxNorm,
        ryNorm,
        deckScale,
      }
    })
  }, [projects, heroProject])

  useEffect(() => {
    if (!active || !heroProject) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (reducedMotion) {
      onPhaseChangeRef.current?.('rest')
      onCompleteRef.current()
      return
    }

    const stageEl = stageRef.current
    if (!stageEl) return

    // Precompute randomized dealing cadence (0.12s - 0.16s per card)
    const stepTimes: number[] = [DEAL_START_S]
    for (let i = 1; i <= 7; i += 1) {
      const prev = stepTimes[i - 1]
      stepTimes.push(prev + 0.12 + Math.random() * 0.04)
    }
    const dealEnd = stepTimes[7]
    const phase2Start = dealEnd + PILE_HOLD_S
    const phase2End = phase2Start + PHASE2_DUR_S
    const phase3Start = phase2End + COLUMN_HOLD_S
    const phase3End = phase3Start + PHASE3_DUR_S
    const revealEnd = phase3End + REVEAL_LOCK_S

    let boxW = stageEl.clientWidth || 720
    let boxH = stageEl.clientHeight || 720
    const syncSize = () => {
      const rect = stageEl.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        boxW = rect.width
        boxH = rect.height
      }
    }
    syncSize()
    const resizeObserver = new ResizeObserver(syncSize)
    resizeObserver.observe(stageEl)

    let lastEmittedPhase: IntroPhase = 'dealing'
    onPhaseChangeRef.current?.('dealing')

    const emitPhase = (next: IntroPhase) => {
      if (next !== lastEmittedPhase) {
        lastEmittedPhase = next
        onPhaseChangeRef.current?.(next)
      }
    }

    let startMs: number | null = null
    let rafId = 0
    let finished = false

    const applyHeroBox = (
      curW: number,
      curH: number,
      zoom: number,
      imgOpacity: number,
      imgBrightness: number,
      scrimOpacity: number,
    ) => {
      const outer = heroOuterRef.current
      const inner = heroInnerRef.current
      const img = heroImgRef.current
      const scrim = heroScrimRef.current
      if (!outer || !inner) return

      const sx = clamp(curW / boxW, 0.001, 2)
      const sy = clamp(curH / boxH, 0.001, 2)
      const coverScale = Math.max(curW / boxW, curH / boxH)
      const innerSx = (coverScale * zoom) / sx
      const innerSy = (coverScale * zoom) / sy

      outer.style.width = `${boxW}px`
      outer.style.height = `${boxH}px`
      outer.style.transform = `translate3d(-50%, -50%, 0) scale3d(${sx.toFixed(5)}, ${sy.toFixed(5)}, 1)`

      inner.style.width = `${boxW}px`
      inner.style.height = `${boxH}px`
      inner.style.transform = `translate3d(-50%, -50%, 0) scale3d(${innerSx.toFixed(5)}, ${innerSy.toFixed(5)}, 1)`

      if (img) {
        img.style.opacity = imgOpacity.toFixed(4)
        img.style.filter = `brightness(${imgBrightness.toFixed(4)})`
      }
      if (scrim) {
        scrim.style.opacity = scrimOpacity.toFixed(4)
      }
    }

    const tick = (nowMs: number) => {
      if (startMs === null) startMs = nowMs
      const t = (nowMs - startMs) / 1000
      const s1 = computeResponsiveScale(boxW, boxH)
      const thumbW = THUMB_BASE_W * s1
      const thumbH = THUMB_BASE_H * s1

      // Phase 1: Rapidly deal cards into scattered center pile
      if (t < phase2Start) {
        emitPhase('dealing')

        if (baseCardRef.current) {
          const baseVisible = t >= stepTimes[0] && t < stepTimes[7]
          baseCardRef.current.style.visibility = baseVisible ? 'visible' : 'hidden'
          baseCardRef.current.style.width = `${thumbW}px`
          baseCardRef.current.style.height = `${thumbH}px`
          baseCardRef.current.style.transform = 'translate3d(-50%, -50%, 0)'
        }

        thumbSlots.forEach((slot, idx) => {
          const el = thumbRefs.current[idx]
          if (!el) return
          const visible = t >= stepTimes[idx + 1]
          el.style.visibility = visible ? 'visible' : 'hidden'
          el.style.width = `${thumbW}px`
          el.style.height = `${thumbH}px`
          const deckX = slot.rxNorm * 60 * 1.2 * s1
          const deckY = slot.ryNorm * 52 * 1.2 * s1
          el.style.transform = `translate3d(calc(-50% + ${deckX.toFixed(2)}px), calc(-50% + ${deckY.toFixed(2)}px), 0) scale(${slot.deckScale.toFixed(4)})`
        })

        if (heroOuterRef.current) {
          heroOuterRef.current.style.visibility =
            t >= stepTimes[7] ? 'visible' : 'hidden'
        }
        applyHeroBox(thumbW, thumbH, 1, 1, 1, 0)
      } else if (t < phase3Start) {
        // Phase 2: Un-scatter into aligned vertical column & scale center hero
        emitPhase('arranging')

        if (baseCardRef.current) {
          baseCardRef.current.style.visibility = 'hidden'
        }
        if (heroOuterRef.current) {
          heroOuterRef.current.style.visibility = 'visible'
        }

        const q = power2InOut((t - phase2Start) / PHASE2_DUR_S)
        const heroT = clamp((q - 0.145) / (1 - 0.145), 0, 1)
        const heroEase = heroT * heroT
        const curHeroW = lerp(thumbW, HERO_MID_W * s1, heroEase)
        const curHeroH = lerp(thumbH, HERO_MID_H * s1, heroEase)

        applyHeroBox(curHeroW, curHeroH, 1, 1, 1, 0)

        const extraHalfHero = (curHeroH - thumbH) / 2
        const gapBoost = lerp(0, 20 * s1, q)

        thumbSlots.forEach((slot, idx) => {
          const el = thumbRefs.current[idx]
          if (!el) return
          el.style.visibility = 'visible'
          el.style.width = `${thumbW}px`
          el.style.height = `${thumbH}px`

          const stagger = (Math.abs(slot.k) - 1) * 0.036
          const tThumb = clamp((q - stagger) / (0.854 - stagger), 0, 1)
          const thumbEase = 1 - Math.pow(1 - tThumb, 2)

          const deckX = slot.rxNorm * 60 * 1.2 * s1
          const deckY = slot.ryNorm * 52 * 1.2 * s1
          const targetY =
            Math.sign(slot.k) *
            (Math.abs(slot.k) * THUMB_STRIDE * s1 + extraHalfHero + gapBoost)

          const curX = lerp(deckX, 0, thumbEase)
          const curY = lerp(deckY, targetY, thumbEase)
          const curScale = lerp(slot.deckScale, 1, thumbEase)

          el.style.transform = `translate3d(calc(-50% + ${curX.toFixed(2)}px), calc(-50% + ${curY.toFixed(2)}px), 0) scale(${curScale.toFixed(4)})`
        })
      } else if (t < phase3End) {
        // Phase 3: Full-bleed expansion & 45-50% contrast dim while thumbnails push off-screen
        emitPhase('expanding')

        const rawP3 = clamp((t - phase3Start) / PHASE3_DUR_S, 0, 1)
        const p = power3InOut(rawP3)

        const curHeroW = lerp(HERO_MID_W * s1, boxW, p)
        const curHeroH = lerp(HERO_MID_H * s1, boxH, p)
        const zoom = lerp(1, 1.12, p)

        const dimT = power1InOut(clamp((rawP3 - 0.4) / 0.6, 0, 1))
        const imgOpacity = lerp(1, 0.55, dimT)
        const imgBrightness = lerp(1, 0.95, dimT)

        applyHeroBox(curHeroW, curHeroH, zoom, imgOpacity, imgBrightness, dimT)

        const extraHalfHero = (curHeroH - thumbH) / 2
        const gapBoost = 20 * s1

        thumbSlots.forEach((slot, idx) => {
          const el = thumbRefs.current[idx]
          if (!el) return
          const targetY =
            Math.sign(slot.k) *
            (Math.abs(slot.k) * THUMB_STRIDE * s1 + extraHalfHero + gapBoost)
          el.style.width = `${thumbW}px`
          el.style.height = `${thumbH}px`
          el.style.transform = `translate3d(-50%, calc(-50% + ${targetY.toFixed(2)}px), 0) scale(1)`
        })
      } else if (t < revealEnd) {
        // Phase 4: Hand off full-bleed hero to live stack while MetadataDrum reveals
        emitPhase('revealing')
        stageEl.style.visibility = 'hidden'
      } else {
        emitPhase('rest')
        finished = true
        onCompleteRef.current()
        return
      }

      if (!finished) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      resizeObserver.disconnect()
      window.cancelAnimationFrame(rafId)
    }
  }, [active, heroProject, thumbSlots])

  if (!heroProject) return null

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden bg-[#000000]"
    >
      {/* Initial center card dealt first at z-index 2 before being covered */}
      <div
        ref={baseCardRef}
        className="absolute top-1/2 left-1/2 overflow-hidden bg-[#050505] will-change-transform"
        style={{ zIndex: 2, visibility: 'hidden' }}
      >
        <img
          src={baseSeedProject.coverImage}
          alt=""
          className="h-full w-full object-cover"
          decoding="async"
        />
      </div>

      {/* 6 flanking thumbnail cards forming the scattered pile & vertical column */}
      {thumbSlots.map((slot, idx) => (
        <div
          key={`intro-thumb-${slot.k}`}
          ref={(el) => {
            thumbRefs.current[idx] = el
          }}
          className="absolute top-1/2 left-1/2 overflow-hidden bg-[#050505] shadow-[0_12px_36px_rgba(0,0,0,0.45)] will-change-transform"
          style={{ zIndex: slot.zIndex, visibility: 'hidden' }}
        >
          <img
            src={slot.project.coverImage}
            alt=""
            className="h-full w-full object-cover"
            decoding="async"
          />
        </div>
      ))}

      {/* Hero card landing atop the pile (z-index 9) -> 480x534 -> full-bleed */}
      <div
        ref={heroOuterRef}
        className="absolute top-1/2 left-1/2 overflow-hidden bg-[#000000] will-change-transform"
        style={{ zIndex: 9, visibility: 'hidden' }}
      >
        <div
          ref={heroInnerRef}
          className="absolute top-1/2 left-1/2 will-change-transform"
        >
          <img
            ref={heroImgRef}
            src={heroProject.coverImage}
            alt=""
            className="h-full w-full object-cover"
            decoding="async"
          />
          <div
            ref={heroScrimRef}
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#000000]/45 via-transparent to-[#000000]/30"
            style={{ opacity: 0 }}
          />
        </div>
      </div>
    </div>
  )
}
