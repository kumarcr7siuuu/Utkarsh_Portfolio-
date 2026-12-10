'use client'

import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { RollButtonText } from './RollButtonText'
import { ScrambleText } from './ScrambleText'

const SOUND_SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const TRANSITION_EASE = [0.76, 0, 0.24, 1] as const

interface SoundButtonProps {
  enabled: boolean
  onToggle: () => void
  textColor: string
}

/**
 * Persistent bottom-right SOUND toggle with staggered letter-roll,
 * flat-to-sine SVG wave, and hover-revealed scrambled ON/OFF indicator.
 */
export function SoundButton({
  enabled,
  onToggle,
  textColor,
}: SoundButtonProps) {
  const [isHovered, setIsHovered] = useState(false)
  const shouldReduceMotion = useReducedMotion()
  const statusLabel = enabled ? 'ON' : 'OFF'

  return (
    <button
      type="button"
      onClick={onToggle}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-pressed={enabled}
      className="group relative flex cursor-pointer items-center gap-2 font-sans text-[11px] font-bold tracking-[0.08em] uppercase"
      style={{ color: textColor }}
    >
      <RollButtonText text="SOUND:" hovered={isHovered} />

      <svg
        width="16"
        height="12"
        viewBox="0 0 18 12"
        fill="none"
        aria-hidden="true"
        className="overflow-visible"
      >
        <motion.path
          stroke="currentColor"
          strokeWidth={1.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={
            enabled
              ? {
                  d: [
                    'M 1 6 Q 5 1, 9 6 T 17 6',
                    'M 1 6 Q 5 11, 9 6 T 17 6',
                    'M 1 6 Q 5 1, 9 6 T 17 6',
                  ],
                }
              : {
                  d: 'M 1 6 Q 5 6, 9 6 T 17 6',
                }
          }
          transition={
            enabled
              ? {
                  duration: 0.9,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
              : { duration: 0.25, ease: TRANSITION_EASE }
          }
        />
      </svg>

      <AnimatePresence>
        {isHovered && (
          <motion.span
            key="sound-status"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -14 }
            }
            transition={{ duration: 0.22, ease: TRANSITION_EASE }}
            className="pointer-events-none absolute left-full ml-1 whitespace-nowrap opacity-65"
          >
            <ScrambleText
              as="span"
              text={statusLabel}
              triggerKey={`${isHovered}-${statusLabel}`}
              durationMs={200}
              glyphs={SOUND_SCRAMBLE_GLYPHS}
            />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  )
}
