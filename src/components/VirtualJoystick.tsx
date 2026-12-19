'use client'

import { useCallback, useRef, useState } from 'react'

export interface StickVector {
  x: number
  z: number
}

interface VirtualJoystickProps {
  onMove: (vec: StickVector) => void
  onAttack: () => void
  onDash: () => void
  dashReady: boolean
}

const STICK_RADIUS = 38
const DEADZONE = 0.12

/**
 * Multi-touch virtual analog stick (left thumb) and Slash / Dash arcade buttons (right thumb)
 * for mobile & tablet play without blocking page scrolling outside the pads.
 */
export function VirtualJoystick({
  onMove,
  onAttack,
  onDash,
  dashReady,
}: VirtualJoystickProps) {
  const padRef = useRef<HTMLDivElement | null>(null)
  const activePointerRef = useRef<number | null>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false })
  const [attackPressed, setAttackPressed] = useState(false)
  const [dashPressed, setDashPressed] = useState(false)

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = clientX - cx
      const dy = clientY - cy
      const dist = Math.hypot(dx, dy)
      const clamped = Math.min(STICK_RADIUS, dist)
      const angle = Math.atan2(dy, dx)
      const kx = dist > 0.001 ? Math.cos(angle) * clamped : 0
      const ky = dist > 0.001 ? Math.sin(angle) * clamped : 0

      setKnob({ x: kx, y: ky, active: true })

      const normDist = clamped / STICK_RADIUS
      if (normDist < DEADZONE) {
        onMove({ x: 0, z: 0 })
      } else {
        const scaled = (normDist - DEADZONE) / (1 - DEADZONE)
        onMove({
          x: (kx / (clamped || 1)) * scaled,
          z: (ky / (clamped || 1)) * scaled,
        })
      }
    },
    [onMove],
  )

  const resetStick = useCallback(() => {
    activePointerRef.current = null
    setKnob({ x: 0, y: 0, active: false })
    onMove({ x: 0, z: 0 })
  }, [onMove])

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-5">
      {/* Left Analog Joystick */}
      <div
        ref={padRef}
        role="application"
        aria-label="Movement joystick"
        onPointerDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (activePointerRef.current !== null) return
          activePointerRef.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          updateFromClientPos(e.clientX, e.clientY)
        }}
        onPointerMove={(e) => {
          if (activePointerRef.current !== e.pointerId) return
          e.preventDefault()
          updateFromClientPos(e.clientX, e.clientY)
        }}
        onPointerUp={(e) => {
          if (activePointerRef.current !== e.pointerId) return
          e.preventDefault()
          resetStick()
        }}
        onPointerCancel={(e) => {
          if (activePointerRef.current !== e.pointerId) return
          resetStick()
        }}
        onLostPointerCapture={() => {
          if (activePointerRef.current !== null) {
            resetStick()
          }
        }}
        className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border border-white/20 bg-black/55 backdrop-blur-md select-none"
      >
        {/* Subtle cardinal direction ticks */}
        <span className="pointer-events-none absolute top-2 text-[9px] font-bold text-white/35">
          ▲
        </span>
        <span className="pointer-events-none absolute bottom-2 text-[9px] font-bold text-white/35">
          ▼
        </span>
        <span className="pointer-events-none absolute left-2.5 text-[9px] font-bold text-white/35">
          ◀
        </span>
        <span className="pointer-events-none absolute right-2.5 text-[9px] font-bold text-white/35">
          ▶
        </span>

        <div
          className={`pointer-events-none flex h-11 w-11 items-center justify-center rounded-full border transition-colors ${
            knob.active
              ? 'border-[#FF4D00] bg-[#FF4D00]/90 text-white shadow-[0_0_16px_rgba(255,77,0,0.6)]'
              : 'border-white/35 bg-white/15 text-white/80'
          }`}
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        >
          <span className="font-mono text-xs font-bold">+</span>
        </div>
      </div>

      {/* Right Action Buttons: Dash & Slash */}
      <div className="pointer-events-auto flex items-end gap-3 touch-none select-none">
        <button
          type="button"
          aria-label="Dash"
          onPointerDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDashPressed(true)
            onDash()
          }}
          onPointerUp={() => setDashPressed(false)}
          onPointerCancel={() => setDashPressed(false)}
          onPointerLeave={() => setDashPressed(false)}
          className={`mb-2 flex h-13 w-13 cursor-pointer flex-col items-center justify-center rounded-full border backdrop-blur-md transition-transform ${
            dashPressed ? 'scale-92' : 'scale-100'
          } ${
            dashReady
              ? 'border-[#9eeeff]/50 bg-[#0d1c24]/80 text-[#d4f5ff]'
              : 'border-white/15 bg-black/50 text-white/35'
          }`}
        >
          <span className="font-sans text-[10px] font-bold tracking-[0.08em] uppercase">
            DASH
          </span>
        </button>

        <button
          type="button"
          aria-label="Slash attack"
          onPointerDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setAttackPressed(true)
            onAttack()
          }}
          onPointerUp={() => setAttackPressed(false)}
          onPointerCancel={() => setAttackPressed(false)}
          onPointerLeave={() => setAttackPressed(false)}
          className={`flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-full border backdrop-blur-md transition-transform ${
            attackPressed
              ? 'scale-92 border-[#FF4D00] bg-[#FF4D00] text-white shadow-[0_0_20px_rgba(255,77,0,0.65)]'
              : 'border-[#FF4D00]/70 bg-[#FF4D00]/25 text-white shadow-[0_0_12px_rgba(255,77,0,0.25)]'
          }`}
        >
          <span className="text-sm leading-none font-bold">/</span>
          <span className="mt-0.5 font-sans text-[10px] font-bold tracking-[0.08em] uppercase">
            SLASH
          </span>
        </button>
      </div>
    </div>
  )
}
