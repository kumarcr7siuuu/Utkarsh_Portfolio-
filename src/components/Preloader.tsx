'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

const GREETINGS = [
  'Hello',
  'Ciao',
  'やあ',
  'Guten tag',
  'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਜੀ',
] as const

const FADE_IN_MS = 400
const INITIAL_HOLD_MS = 600
const CYCLE_INTERVAL_MS = 220
const FINAL_HOLD_MS = 450
const EXIT_DURATION_S = 0.8
const CURTAIN_EASE = [0.76, 0, 0.24, 1] as const

const FLAT_CURVE_PATH = 'M 0 0 L 100 0 Q 50 0 0 0 Z'
const BOWED_CURVE_PATH = 'M 0 0 L 100 0 Q 50 100 0 0 Z'

interface PreloaderProps {
  onComplete: () => void
}

/**
 * Full-screen multilingual preloader overlay with a curved curtain exit.
 */
export function Preloader({ onComplete }: PreloaderProps) {
  const [greetingIndex, setGreetingIndex] = useState(0)
  const [isExiting, setIsExiting] = useState(false)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    const timers: number[] = []
    let elapsed = FADE_IN_MS + INITIAL_HOLD_MS

    for (let i = 1; i < GREETINGS.length; i += 1) {
      timers.push(
        window.setTimeout(() => {
          setGreetingIndex(i)
        }, elapsed),
      )

      if (i < GREETINGS.length - 1) {
        elapsed += CYCLE_INTERVAL_MS
      }
    }

    timers.push(
      window.setTimeout(() => {
        setIsExiting(true)
      }, elapsed + FINAL_HOLD_MS),
    )

    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId))
    }
  }, [])

  return (
    <motion.div
      aria-label="Intro preloader"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#FFFFFF] ${
        isExiting ? 'pointer-events-none' : ''
      }`}
      initial={{ y: '0%' }}
      animate={{ y: isExiting ? '-100%' : '0%' }}
      transition={{
        duration: EXIT_DURATION_S,
        ease: CURTAIN_EASE,
      }}
      onAnimationComplete={() => {
        if (isExiting) {
          onComplete()
        }
      }}
    >
      <motion.p
        className="px-6 text-center font-sans text-[28px] font-bold tracking-tight text-[#141414] will-change-[opacity,filter] sm:text-[42px] md:text-[54px]"
        initial={{ opacity: 0, filter: 'blur(12px)' }}
        animate={{ opacity: 1, filter: 'blur(0px)' }}
        transition={{ duration: FADE_IN_MS / 1000, ease: [0.22, 1, 0.36, 1] }}
      >
        {GREETINGS[greetingIndex]}
      </motion.p>

      <svg
        className="pointer-events-none absolute top-[calc(100%-1px)] left-0 h-28 w-full md:h-44"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <motion.path
          fill="#FFFFFF"
          initial={{ d: FLAT_CURVE_PATH }}
          animate={
            isExiting
              ? {
                  d: [FLAT_CURVE_PATH, BOWED_CURVE_PATH, FLAT_CURVE_PATH],
                }
              : { d: FLAT_CURVE_PATH }
          }
          transition={
            isExiting
              ? {
                  duration: EXIT_DURATION_S,
                  times: [0, 0.45, 1],
                  ease: ['easeOut', 'easeInOut'],
                }
              : { duration: 0 }
          }
        />
      </svg>
    </motion.div>
  )
}
