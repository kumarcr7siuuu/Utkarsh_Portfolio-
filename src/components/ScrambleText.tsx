'use client'

import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

const DEFAULT_GLYPHS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*'

interface ScrambleTextProps {
  text: string
  triggerKey: string
  className?: string
  durationMs?: number
  as?: 'p' | 'span'
  glyphs?: string
}

/**
 * Character-scramble decode animation that reveals text left-to-right.
 */
export function ScrambleText({
  text,
  triggerKey,
  className = '',
  durationMs = 720,
  as = 'p',
  glyphs = DEFAULT_GLYPHS,
}: ScrambleTextProps) {
  const shouldReduceMotion = useReducedMotion()
  const [displayed, setDisplayed] = useState(text)

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayed(text)
      return
    }

    let frameId = 0
    const startTime = performance.now()
    const length = text.length

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / durationMs, 1)
      const lockedCount = Math.floor(progress * length)

      let next = ''
      for (let i = 0; i < length; i += 1) {
        const char = text[i]
        if (char === ' ' || char === '\n') {
          next += char
        } else if (i < lockedCount) {
          next += char
        } else {
          next += glyphs[Math.floor(Math.random() * glyphs.length)]
        }
      }

      setDisplayed(next)

      if (progress < 1) {
        frameId = window.requestAnimationFrame(tick)
      } else {
        setDisplayed(text)
      }
    }

    frameId = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [text, triggerKey, durationMs, glyphs, shouldReduceMotion])

  const Tag = as
  return <Tag className={className}>{displayed}</Tag>
}
