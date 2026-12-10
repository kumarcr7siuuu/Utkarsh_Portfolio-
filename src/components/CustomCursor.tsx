'use client'

import { useEffect, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion'
import { ScrambleText } from './ScrambleText'

export type CursorMode = 'default' | 'see-details' | 'focus'

interface CustomCursorProps {
  mode: CursorMode
}

const TRANSITION_EASE = [0.76, 0, 0.24, 1] as const
const CURSOR_SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const INTERACTIVE_SELECTOR =
  'button, a, [role="button"], [data-cursor-interactive="true"]'

/**
 * Global #FF4D00 square cursor follower trailing the native OS pointer,
 * expanding on interactive targets and displaying scrambled contextual labels.
 */
export function CustomCursor({ mode }: CustomCursorProps) {
  const [visible, setVisible] = useState(false)
  const [isFinePointer, setIsFinePointer] = useState(false)
  const [isInteractiveHover, setIsInteractiveHover] = useState(false)
  const [isPressed, setIsPressed] = useState(false)
  const shouldReduceMotion = useReducedMotion()

  const rawX = useMotionValue(-100)
  const rawY = useMotionValue(-100)

  const x = useSpring(rawX, { stiffness: 260, damping: 24, mass: 0.42 })
  const y = useSpring(rawY, { stiffness: 260, damping: 24, mass: 0.42 })

  useEffect(() => {
    const media = window.matchMedia('(pointer: fine)')
    const syncPointer = () => setIsFinePointer(media.matches)
    syncPointer()
    media.addEventListener('change', syncPointer)

    const syncInteractive = (target: EventTarget | null) => {
      if (!(target instanceof Element)) {
        setIsInteractiveHover(false)
        return
      }
      setIsInteractiveHover(Boolean(target.closest(INTERACTIVE_SELECTOR)))
    }

    const onMouseMove = (e: MouseEvent) => {
      rawX.set(e.clientX + 6)
      rawY.set(e.clientY + 4)
      setVisible(true)
      syncInteractive(e.target)
    }

    const onMouseOver = (e: MouseEvent) => {
      syncInteractive(e.target)
    }

    const onMouseDown = () => setIsPressed(true)
    const onMouseUp = () => setIsPressed(false)
    const onMouseLeave = () => {
      setVisible(false)
      setIsInteractiveHover(false)
      setIsPressed(false)
    }

    window.addEventListener('mousemove', onMouseMove, { passive: true })
    document.addEventListener('mouseover', onMouseOver, { passive: true })
    window.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mouseup', onMouseUp)
    document.addEventListener('mouseleave', onMouseLeave)

    return () => {
      media.removeEventListener('change', syncPointer)
      window.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseover', onMouseOver)
      window.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mouseup', onMouseUp)
      document.removeEventListener('mouseleave', onMouseLeave)
    }
  }, [rawX, rawY])

  if (!isFinePointer) return null

  const label =
    mode === 'see-details'
      ? 'SEE DETAILS'
      : mode === 'focus'
        ? 'FOCUS'
        : null

  const squareSize = isInteractiveHover || mode !== 'default' ? 16 : 10
  const activeX = shouldReduceMotion ? rawX : x
  const activeY = shouldReduceMotion ? rawY : y

  return (
    <>
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[70] flex items-center"
        style={{
          x: activeX,
          y: activeY,
          translateX: '-5px',
          translateY: '-5px',
        }}
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.15 }}
      >
        <span className="relative flex h-[10px] w-[10px] shrink-0 items-center justify-center">
          <motion.span
            className="block shrink-0 bg-[#FF4D00]"
            initial={false}
            animate={{
              width: squareSize,
              height: squareSize,
              scale: isPressed ? 0.85 : 1,
            }}
            transition={{ duration: 0.2, ease: TRANSITION_EASE }}
          />
        </span>
      </motion.div>

      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[70] flex h-[10px] items-center pl-5 mix-blend-difference"
        style={{
          x: activeX,
          y: activeY,
          translateX: '-5px',
          translateY: '-5px',
        }}
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.15 }}
      >
        <AnimatePresence mode="wait">
          {label && (
            <motion.span
              key={label}
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -4 }}
              transition={{ duration: 0.18, ease: TRANSITION_EASE }}
              className="whitespace-nowrap font-sans text-[10px] font-bold tracking-[0.12em] text-[#FFFFFF] uppercase"
            >
              <ScrambleText
                as="span"
                text={label}
                triggerKey={label}
                durationMs={220}
                glyphs={CURSOR_SCRAMBLE_GLYPHS}
              />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  )
}
