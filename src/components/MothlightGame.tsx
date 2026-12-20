'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createMothlightWorld,
  getHudSnapshot,
  renderMothlightFrame,
  screenToGround,
  stepMothlightWorld,
  type MothlightWorld,
} from '@/lib/mothlightEngine'
import type { GameAudioCallbacks, HudSnapshot } from '@/lib/mothlightTypes'
import { VirtualJoystick, type StickVector } from './VirtualJoystick'

const PILL_ACTION_BTN_CLASS =
  'pointer-events-auto inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-white/25 bg-white/10 px-7 py-3 font-sans text-xs font-bold tracking-[0.14em] text-white uppercase shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all duration-200 hover:scale-[1.03] hover:border-white/45 hover:bg-white/18 active:scale-[0.98]'

interface MothlightGameProps {
  soundEnabled?: boolean
  onInteractiveHover?: (hovering: boolean) => void
  onStatusChange?: (status: HudSnapshot['status']) => void
}

function playSynthTone(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!ctxRef.current) ctxRef.current = new AudioCtx()
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') void ctx.resume()

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freqStart, now)
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration)
    gain.gain.setValueAtTime(gainPeak, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration + 0.01)
  } catch {
    // Ignore AudioContext restrictions silently
  }
}

/**
 * Playable 2.5D Mothlight ASCII world featuring swaying moonlight grass,
 * articulated straw-hat ronin 3-hit sword combos, wisps, stone shrines,
 * crimson corruption trees, and a responsive multi-touch virtual joystick.
 */
export function MothlightGame({
  soundEnabled = false,
  onInteractiveHover,
  onStatusChange,
}: MothlightGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const worldRef = useRef<MothlightWorld>(createMothlightWorld(0))
  const audioCtxRef = useRef<AudioContext | null>(null)

  const keysRef = useRef<Set<string>>(new Set())
  const stickRef = useRef<StickVector>({ x: 0, z: 0 })
  const pendingAttackRef = useRef<{ active: boolean; aimAngle: number | null }>({
    active: false,
    aimAngle: null,
  })
  const pendingDashRef = useRef(false)

  const soundRef = useRef(soundEnabled)
  soundRef.current = soundEnabled

  const [showJoystick, setShowJoystick] = useState(false)
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false)
  const [isExpandedFallback, setIsExpandedFallback] = useState(false)
  const [hud, setHud] = useState<HudSnapshot>(() => getHudSnapshot(worldRef.current, 60))

  const isFullscreen = isNativeFullscreen || isExpandedFallback

  useEffect(() => {
    onStatusChange?.(hud.status)
  }, [hud.status, onStatusChange])

  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(document.fullscreenElement === containerRef.current)
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current
    if (!el) return

    if (document.fullscreenElement === el) {
      await document.exitFullscreen().catch(() => {})
      return
    }
    if (isExpandedFallback) {
      setIsExpandedFallback(false)
      return
    }

    try {
      await el.requestFullscreen()
    } catch {
      setIsExpandedFallback(true)
    }
  }, [isExpandedFallback])

  const exitToReady = useCallback(() => {
    const best = Math.max(worldRef.current.bestScore, worldRef.current.score)
    const nextWorld = createMothlightWorld(best)
    nextWorld.status = 'ready'
    worldRef.current = nextWorld
    setHud(getHudSnapshot(nextWorld, 60))
  }, [])

  // Auto-enable virtual joystick on coarse-pointer / touch screens
  useEffect(() => {
    const media = window.matchMedia('(pointer: coarse)')
    const syncTouch = () => {
      if (media.matches || navigator.maxTouchPoints > 0) {
        setShowJoystick(true)
      }
    }
    syncTouch()
    media.addEventListener('change', syncTouch)
    return () => media.removeEventListener('change', syncTouch)
  }, [])

  const audioCallbacks = useMemo<GameAudioCallbacks>(
    () => ({
      onSlash: (combo) => {
        if (!soundRef.current) return
        const base = combo === 2 ? 520 : combo === 1 ? 430 : 370
        playSynthTone(audioCtxRef, base, 140, 0.11, 'triangle', 0.045)
      },
      onDash: () => {
        if (!soundRef.current) return
        playSynthTone(audioCtxRef, 260, 95, 0.12, 'sine', 0.04)
      },
      onHit: (purified) => {
        if (!soundRef.current) return
        if (purified) {
          playSynthTone(audioCtxRef, 680, 980, 0.18, 'sine', 0.05)
        } else {
          playSynthTone(audioCtxRef, 220, 90, 0.09, 'sawtooth', 0.04)
        }
      },
      onWisp: () => {
        if (!soundRef.current) return
        playSynthTone(audioCtxRef, 740, 1120, 0.15, 'sine', 0.04)
      },
      onHurt: () => {
        if (!soundRef.current) return
        playSynthTone(audioCtxRef, 160, 65, 0.18, 'sawtooth', 0.06)
      },
    }),
    [],
  )

  const startOrRestart = useCallback(() => {
    const best = Math.max(worldRef.current.bestScore, worldRef.current.score)
    const nextWorld = createMothlightWorld(best)
    nextWorld.status = 'running'
    worldRef.current = nextWorld
    setHud(getHudSnapshot(nextWorld, 60))
  }, [])

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) &&
        worldRef.current.status === 'running'
      ) {
        e.preventDefault()
      }

      keysRef.current.add(code)

      if (code === 'Escape' && isExpandedFallback) {
        setIsExpandedFallback(false)
        return
      }

      if (worldRef.current.status !== 'running') {
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault()
          startOrRestart()
        }
        return
      }

      if (code === 'KeyJ' || code === 'KeyZ' || code === 'Enter') {
        pendingAttackRef.current = { active: true, aimAngle: null }
      }
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
        pendingDashRef.current = true
      }
      if (code === 'KeyR') {
        startOrRestart()
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code)
    }

    const onBlur = () => {
      keysRef.current.clear()
      stickRef.current = { x: 0, z: 0 }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [startOrRestart, isExpandedFallback])

  // Main 60fps simulation & Retina canvas loop
  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = container.clientWidth || 640
    let height = container.clientHeight || 480

    const syncSize = () => {
      const rect = container.getBoundingClientRect()
      width = Math.max(280, Math.round(rect.width))
      height = Math.max(300, Math.round(rect.height))
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    syncSize()
    const observer = new ResizeObserver(syncSize)
    observer.observe(container)

    let lastNow = performance.now()
    let hudTimer = 0
    let frameCount = 0
    let fpsAccumulator = 0
    let currentFps = 60
    let rafId = 0

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000)
      lastNow = now

      frameCount += 1
      fpsAccumulator += dt
      if (fpsAccumulator >= 0.4) {
        currentFps = Math.round(frameCount / fpsAccumulator)
        frameCount = 0
        fpsAccumulator = 0
      }

      // Combine keyboard + virtual joystick vectors
      const keys = keysRef.current
      let kx = 0
      let kz = 0
      if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1
      if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1
      if (keys.has('KeyW') || keys.has('ArrowUp')) kz -= 1
      if (keys.has('KeyS') || keys.has('ArrowDown')) kz += 1
      if (kx !== 0 && kz !== 0) {
        const inv = 1 / Math.SQRT2
        kx *= inv
        kz *= inv
      }

      const sx = stickRef.current.x
      const sz = stickRef.current.z
      const moveX = Math.abs(sx) > 0.05 ? sx : kx
      const moveZ = Math.abs(sz) > 0.05 ? sz : kz

      const attack = pendingAttackRef.current
      const dash = pendingDashRef.current
      pendingAttackRef.current = { active: false, aimAngle: null }
      pendingDashRef.current = false

      stepMothlightWorld(
        worldRef.current,
        {
          moveX,
          moveZ,
          aimAngle: attack.aimAngle,
          attackPressed: attack.active,
          dashPressed: dash,
        },
        dt,
        audioCallbacks,
      )

      renderMothlightFrame(ctx, worldRef.current, width, height)

      hudTimer += dt
      if (hudTimer >= 0.1 || attack.active || dash) {
        hudTimer = 0
        setHud(getHudSnapshot(worldRef.current, currentFps))
      }

      rafId = window.requestAnimationFrame(loop)
    }

    rafId = window.requestAnimationFrame(loop)
    return () => {
      window.cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [audioCallbacks])

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') return // Touch players use the virtual arcade controls
    if (worldRef.current.status !== 'running') return

    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const cx = e.clientX - rect.left
    const cy = e.clientY - rect.top
    const ground = screenToGround(worldRef.current, rect.width, rect.height, cx, cy)
    if (ground) {
      const w = worldRef.current
      const aimAngle = Math.atan2(ground.x - w.player.x, ground.z - w.player.z)
      pendingAttackRef.current = { active: true, aimAngle }
    } else {
      pendingAttackRef.current = { active: true, aimAngle: null }
    }
  }

  const hpPct =
    hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-[#03060a] select-none'
          : 'relative h-full w-full overflow-hidden rounded-none border-0 bg-[#03060a] select-none lg:rounded-lg lg:border lg:border-white/15'
      }
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onMouseEnter={() => onInteractiveHover?.(true)}
        onMouseLeave={() => onInteractiveHover?.(false)}
        data-cursor-interactive="true"
        className="block h-full w-full cursor-crosshair touch-none"
      />

      {/* Minimal Top Telemetry Strip (inspired by mothlight / rig.js HUD) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-3.5 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                hud.status === 'running'
                  ? 'bg-[#38d399] shadow-[0_0_8px_#38d399]'
                  : 'bg-[#FF4D00]'
              }`}
            />
            <span
              className="text-xs font-bold tracking-[0.06em] text-[#e6f1f8]"
              style={{
                fontFamily: 'ui-monospace, "SF Mono", Consolas, monospace',
              }}
            >
              mothlight
            </span>
          </div>

          <span className="text-[10px] font-bold tracking-[0.12em] text-white/45 uppercase">
            W{String(hud.wave).padStart(2, '0')}
          </span>

          {/* Progressive Health Bar */}
          <div
            role="progressbar"
            aria-label={`Health ${hud.hp} of ${hud.maxHp}`}
            aria-valuemin={0}
            aria-valuemax={hud.maxHp}
            aria-valuenow={hud.hp}
            className="relative h-1.5 w-20 overflow-hidden rounded-full bg-white/15 sm:w-24"
          >
            <div
              className="h-full rounded-full bg-[#FF4D00] shadow-[0_0_8px_rgba(255,77,0,0.65)] transition-[width] duration-300 ease-out"
              style={{ width: `${hpPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {hud.combo > 1 && (
            <span className="font-sans text-[10px] font-bold tracking-[0.1em] text-[#8ee6ff] uppercase">
              {hud.combo}X
            </span>
          )}

          <span
            className="text-[11px] font-bold tracking-[0.08em] text-[#d8e8f2] tabular-nums"
            style={{
              fontFamily: 'ui-monospace, "SF Mono", Consolas, monospace',
            }}
          >
            {String(hud.score).padStart(4, '0')}
          </span>

          <span
            className="hidden text-[10px] text-[#38d399] tabular-nums sm:inline"
            style={{
              fontFamily: 'ui-monospace, "SF Mono", Consolas, monospace',
            }}
          >
            {hud.fps} fps
          </span>

          <button
            type="button"
            onClick={() => setShowJoystick((prev) => !prev)}
            onMouseEnter={() => onInteractiveHover?.(true)}
            onMouseLeave={() => onInteractiveHover?.(false)}
            className={`pointer-events-auto cursor-pointer border px-2 py-0.5 font-sans text-[10px] font-bold tracking-[0.08em] uppercase transition-colors ${
              showJoystick
                ? 'border-[#FF4D00] bg-[#FF4D00]/20 text-white'
                : 'border-white/20 bg-black/50 text-white/65 hover:text-white'
            }`}
          >
            JOYSTICK {showJoystick ? 'ON' : 'OFF'}
          </button>

          {/* Mobile exit button during active full-screen run so dock can return */}
          {hud.status === 'running' && (
            <button
              type="button"
              onClick={exitToReady}
              aria-label="Pause game and show navigation"
              className="pointer-events-auto inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/45 text-white/80 backdrop-blur-md transition-colors hover:text-white lg:hidden"
            >
              <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
              </svg>
            </button>
          )}

          {/* Fullscreen Toggle Icon (Desktop >=1024px) */}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            onMouseEnter={() => onInteractiveHover?.(true)}
            onMouseLeave={() => onInteractiveHover?.(false)}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="pointer-events-auto hidden h-6 w-6 cursor-pointer items-center justify-center rounded border border-white/20 bg-black/50 text-white/75 transition-colors hover:border-white/40 hover:text-white lg:inline-flex"
          >
            {isFullscreen ? (
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path
                  d="M5 1.5V5H1.5M9 1.5V5H12.5M5 12.5V9H1.5M9 12.5V9H12.5"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="square"
                />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path
                  d="M1.5 5V1.5H5M9 1.5H12.5V5M1.5 9V12.5H5M9 12.5H12.5V9"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="square"
                />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Blight Objective Pill */}
      {hud.status === 'running' && (
        <div className="pointer-events-none absolute top-11 left-3.5 z-10 flex items-center gap-2 sm:left-5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ff4d2e]" />
          <span className="font-sans text-[10px] font-bold tracking-[0.1em] text-white/60 uppercase">
            BLIGHT LEFT: {hud.blightsRemaining} · PURIFIED: {hud.purifiedTotal}
          </span>
        </div>
      )}

      {/* Virtual Joystick & Mobile Touch Controls */}
      {showJoystick && hud.status === 'running' && (
        <VirtualJoystick
          onMove={(vec) => {
            stickRef.current = vec
          }}
          onAttack={() => {
            pendingAttackRef.current = { active: true, aimAngle: null }
          }}
          onDash={() => {
            pendingDashRef.current = true
          }}
          dashReady={hud.dashReady}
        />
      )}

      {/* Ready / Pill Start Button Overlay (blurred & transparent) */}
      {hud.status === 'ready' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center p-6">
          <button
            type="button"
            onClick={startOrRestart}
            onMouseEnter={() => onInteractiveHover?.(true)}
            onMouseLeave={() => onInteractiveHover?.(false)}
            className={PILL_ACTION_BTN_CLASS}
          >
            <span className="h-2 w-2 rounded-full bg-[#FF4D00] shadow-[0_0_8px_#FF4D00]" />
            <span>START GAME</span>
          </button>
        </div>
      )}

      {/* Game Over / Score + Pill Play Again Button */}
      {hud.status === 'gameover' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 p-6">
          <span
            className="text-xl font-bold tracking-[0.12em] text-white uppercase drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)] sm:text-2xl"
            style={{
              fontFamily: 'ui-monospace, "SF Mono", Consolas, monospace',
            }}
          >
            SCORE {hud.score}
          </span>
          <button
            type="button"
            onClick={startOrRestart}
            onMouseEnter={() => onInteractiveHover?.(true)}
            onMouseLeave={() => onInteractiveHover?.(false)}
            className={PILL_ACTION_BTN_CLASS}
          >
            <span className="h-2 w-2 rounded-full bg-[#FF4D00] shadow-[0_0_8px_#FF4D00]" />
            <span>PLAY AGAIN</span>
          </button>
        </div>
      )}
    </div>
  )
}
