'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createMothlightWorld,
  getHudSnapshot,
  renderMothlightFrame,
  stepMothlightWorld,
  type MothlightWorld,
} from '@/lib/mothlightEngine'
import type { GameAudioCallbacks, HudSnapshot } from '@/lib/mothlightTypes'
import { VirtualJoystick, type StickVector } from './VirtualJoystick'

interface MothlightGameProps {
  soundEnabled?: boolean
  onInteractiveHover?: (hovering: boolean) => void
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
  const [hud, setHud] = useState<HudSnapshot>(() => getHudSnapshot(worldRef.current, 60))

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
  }, [startOrRestart])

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
    const scale = Math.max(28, Math.min(62, Math.min(rect.width, rect.height) / 11.2))
    const w = worldRef.current
    const playerScreenX = rect.width * 0.5 + (w.player.x - w.camX) * scale
    const playerScreenY = rect.height * 0.56 + (w.player.z - w.camZ) * scale * 0.68
    const dx = cx - playerScreenX
    const dz = (cy - playerScreenY) / 0.68
    const aimAngle = Math.atan2(dx, dz)

    pendingAttackRef.current = { active: true, aimAngle }
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden rounded-lg border border-white/15 bg-[#03060a] select-none"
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

          {/* Health Pips */}
          <div className="flex items-center gap-1" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
            {Array.from({ length: hud.maxHp }, (_, i) => (
              <span
                key={i}
                className={`h-2 w-2.5 transition-colors ${
                  i < hud.hp ? 'bg-[#FF4D00]' : 'bg-white/15'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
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

      {/* Ready / Start Overlay */}
      {hud.status === 'ready' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-6 backdrop-blur-[2px]">
          <div className="w-full max-w-sm border border-white/15 bg-[#06090e]/92 p-6 text-center shadow-2xl">
            <span className="font-sans text-[10px] font-bold tracking-[0.16em] text-[#FF4D00] uppercase">
              ASCII ACTION WORLD
            </span>
            <h2
              className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl"
              style={{
                fontFamily: 'ui-monospace, "SF Mono", Consolas, monospace',
              }}
            >
              MOTHLIGHT
            </h2>
            <p className="mt-3 font-sans text-xs leading-relaxed text-white/70">
              Roam the swaying moonlight reeds, absorb cyan wisps, and purify
              crimson blight trees with your 3-hit katana combo.
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2 border-y border-white/10 py-3 text-[10px] font-bold tracking-[0.06em] text-white/75 uppercase">
              <div>
                <div className="text-[#8ee6ff]">MOVE</div>
                <div className="mt-0.5 opacity-70">WASD / STICK</div>
              </div>
              <div>
                <div className="text-[#8ee6ff]">SLASH</div>
                <div className="mt-0.5 opacity-70">CLICK / J</div>
              </div>
              <div>
                <div className="text-[#8ee6ff]">DASH</div>
                <div className="mt-0.5 opacity-70">SPACE / BTN</div>
              </div>
            </div>

            <button
              type="button"
              onClick={startOrRestart}
              onMouseEnter={() => onInteractiveHover?.(true)}
              onMouseLeave={() => onInteractiveHover?.(false)}
              className="mt-5 w-full cursor-pointer border border-[#FF4D00] bg-[#FF4D00] px-5 py-2.5 font-sans text-xs font-bold tracking-[0.12em] text-white uppercase transition-opacity hover:opacity-90"
            >
              ENTER WORLD ↗
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {hud.status === 'gameover' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-6 backdrop-blur-sm">
          <div className="w-full max-w-xs border border-white/20 bg-[#070a0f]/95 p-6 text-center shadow-2xl">
            <span className="font-sans text-[10px] font-bold tracking-[0.16em] text-[#FF4D00] uppercase">
              LIGHT EXTINGUISHED
            </span>
            <h3
              className="mt-2 text-2xl font-bold text-white"
              style={{
                fontFamily: 'ui-monospace, "SF Mono", Consolas, monospace',
              }}
            >
              SCORE {hud.score}
            </h3>
            <p className="mt-2 font-sans text-[11px] tracking-[0.06em] text-white/60 uppercase">
              WAVE {hud.wave} · PURIFIED {hud.purifiedTotal} · BEST {hud.bestScore}
            </p>
            <button
              type="button"
              onClick={startOrRestart}
              onMouseEnter={() => onInteractiveHover?.(true)}
              onMouseLeave={() => onInteractiveHover?.(false)}
              className="mt-5 w-full cursor-pointer border border-white bg-white px-5 py-2.5 font-sans text-xs font-bold tracking-[0.12em] text-black uppercase transition-opacity hover:opacity-85"
            >
              PLAY AGAIN
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
