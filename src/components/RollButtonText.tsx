'use client'

import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

const ROLL_EASE = [0.76, 0, 0.24, 1] as const

interface RollButtonTextProps {
  text: string
  hovered?: boolean
  className?: string
  staggerSec?: number
  durationSec?: number
}

/**
 * Per-character staggered vertical text-roll animation for buttons and nav links.
 */
export function RollButtonText({
  text,
  hovered,
  className = '',
  staggerSec = 0.015,
  durationSec = 0.34,
}: RollButtonTextProps) {
  const [internalHovered, setInternalHovered] = useState(false)
  const shouldReduceMotion = useReducedMotion()

  const isControlled = hovered !== undefined
  const isHovered = isControlled ? hovered : internalHovered
  const chars = Array.from(text)

  return (
    <span
      className={`inline-flex items-baseline ${className}`}
      onMouseEnter={isControlled ? undefined : () => setInternalHovered(true)}
      onMouseLeave={isControlled ? undefined : () => setInternalHovered(false)}
    >
      {chars.map((char, idx) => {
        const displayChar = char === ' ' ? '\u00A0' : char

        if (shouldReduceMotion) {
          return (
            <span key={`${idx}-${char}`} className="inline-block">
              {displayChar}
            </span>
          )
        }

        return (
          <span
            key={`${idx}-${char}`}
            className="relative inline-block overflow-hidden align-top leading-[1.15]"
          >
            <motion.span
              className="relative block will-change-transform"
              initial={false}
              animate={{ y: isHovered ? '-100%' : '0%' }}
              transition={{
                duration: durationSec,
                delay: idx * staggerSec,
                ease: ROLL_EASE,
              }}
            >
              <span className="block">{displayChar}</span>
              <span
                aria-hidden="true"
                className="absolute top-full left-0 block select-none"
              >
                {displayChar}
              </span>
            </motion.span>
          </span>
        )
      })}
    </span>
  )
}
