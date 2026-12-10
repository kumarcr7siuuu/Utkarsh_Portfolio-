'use client'

import { motion, useTransform, type MotionValue } from 'framer-motion'
import type { PortfolioProject } from '@/data/projects'

interface MetadataDrumProps {
  projects: PortfolioProject[]
  scrollProgress: MotionValue<number>
  visible: boolean
}

const ROW_HEIGHT = 28
const SINGLE_ROW_HEIGHT = 22
const WHEEL_STEP_PX = 7
const WHEEL_TICK_COUNT = 15
const TRANSITION_EASE = [0.76, 0, 0.24, 1] as const
const REVEAL_EASE = [0.16, 1, 0.3, 1] as const

function DrumSlotItem({
  index,
  text,
  scrollProgress,
}: {
  index: number
  text: string
  scrollProgress: MotionValue<number>
}) {
  const opacity = useTransform(scrollProgress, (p) => {
    const dist = Math.abs(index - p)
    if (dist <= 0.05) return 1
    if (dist >= 1.45) return 0
    if (dist <= 1) return 1 - dist * 0.65
    return 0.35 * (1 - (dist - 1) / 0.45)
  })

  return (
    <motion.div
      style={{ opacity, height: ROW_HEIGHT }}
      className="flex items-center truncate font-sans text-[13px] font-bold tracking-tight text-[#F3EAD3] sm:text-[15px] md:text-[17px]"
    >
      {text}
    </motion.div>
  )
}

function SingleSlotItem({
  index,
  text,
  scrollProgress,
  align = 'left',
}: {
  index: number
  text: string
  scrollProgress: MotionValue<number>
  align?: 'left' | 'right'
}) {
  const opacity = useTransform(scrollProgress, (p) => {
    const dist = Math.abs(index - p)
    return Math.max(0, 1 - dist * 1.35)
  })

  return (
    <motion.div
      style={{ opacity, height: SINGLE_ROW_HEIGHT }}
      className={`flex items-center font-sans text-[11px] font-bold tracking-[0.06em] text-[#F3EAD3] tabular-nums ${
        align === 'right' ? 'justify-end' : 'justify-start'
      }`}
    >
      {text}
    </motion.div>
  )
}

function ScrollWheelDivider({
  scrollProgress,
  visible,
}: {
  scrollProgress: MotionValue<number>
  visible: boolean
}) {
  // Continuously cycle wheel notches vertically as the user scrolls between projects
  const wheelY = useTransform(scrollProgress, (p) => {
    const raw = (p * 42) % WHEEL_STEP_PX
    return -raw
  })

  const half = Math.floor(WHEEL_TICK_COUNT / 2)
  const ticks = Array.from({ length: WHEEL_TICK_COUNT }, (_, idx) => idx - half)

  return (
    <motion.div
      initial={false}
      animate={{
        opacity: visible ? 1 : 0,
        y: visible ? 0 : 14,
      }}
      transition={{
        duration: visible ? 0.85 : 0.2,
        ease: REVEAL_EASE,
      }}
      className="relative flex h-[84px] w-[32px] shrink-0 items-center justify-center overflow-hidden sm:h-[92px] sm:w-[42px] md:w-[48px]"
      aria-hidden="true"
    >
      {/* Rolling wheel notches */}
      <motion.div
        style={{ y: wheelY }}
        className="flex flex-col items-center justify-center"
      >
        {ticks.map((offset) => {
          const distRatio = Math.abs(offset) / half
          const targetOpacity = Math.max(0.12, 0.55 - distRatio * 0.42)
          const tickWidth = Math.round(20 - distRatio * 8)
          return (
            <div
              key={offset}
              className="flex items-center justify-center"
              style={{ height: WHEEL_STEP_PX }}
            >
              <motion.span
                initial={false}
                animate={{
                  scaleX: visible ? 1 : 0.2,
                  opacity: visible ? targetOpacity : 0,
                }}
                transition={{
                  duration: visible ? 0.52 : 0.15,
                  delay: visible ? Math.abs(offset) * 0.028 : 0,
                  ease: REVEAL_EASE,
                }}
                className="block h-[1px] bg-[#F3EAD3]"
                style={{ width: tickWidth }}
              />
            </div>
          )
        })}
      </motion.div>

      {/* Fixed wider active center indicator line */}
      <motion.span
        initial={false}
        animate={{
          scaleX: visible ? 1 : 0,
          opacity: visible ? 1 : 0,
        }}
        transition={{
          duration: visible ? 0.55 : 0.15,
          ease: REVEAL_EASE,
        }}
        className="pointer-events-none absolute top-1/2 left-1/2 h-[1.5px] w-[28px] -translate-x-1/2 -translate-y-1/2 bg-[#F3EAD3] sm:w-[36px] md:w-[42px]"
      />
    </motion.div>
  )
}

/**
 * Floating vertical-center 4-column metadata overlay with synchronized slot-machine drums and scroll-wheel tick divider.
 */
export function MetadataDrum({
  projects,
  scrollProgress,
  visible,
}: MetadataDrumProps) {
  const drumY = useTransform(scrollProgress, (p) => -p * ROW_HEIGHT)
  const singleY = useTransform(scrollProgress, (p) => -p * SINGLE_ROW_HEIGHT)

  return (
    <motion.div
      aria-hidden={!visible}
      initial={false}
      animate={{
        opacity: visible ? 1 : 0,
      }}
      transition={{ duration: visible ? 0.15 : 0.2, ease: TRANSITION_EASE }}
      className="pointer-events-none fixed top-1/2 right-2 left-2 z-20 -translate-y-1/2 bg-gradient-to-b from-transparent via-[#000000]/40 to-transparent px-4 py-4 sm:px-6 md:px-10 lg:right-2.5 lg:left-[calc(42%+10px)]"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 drop-shadow-[0_1px_10px_rgba(0,0,0,0.85)] md:grid-cols-[44px_minmax(0,1fr)_auto_minmax(0,1fr)_48px] md:gap-5">
        {/* Column 1: Index (Tablet & Desktop) */}
        <div
          className="relative hidden overflow-hidden md:block"
          style={{ height: SINGLE_ROW_HEIGHT }}
        >
          <motion.div
            initial={false}
            animate={{ y: visible ? '0%' : '120%' }}
            transition={{
              duration: visible ? 0.62 : 0.2,
              delay: visible ? 0 : 0,
              ease: REVEAL_EASE,
            }}
          >
            <motion.div style={{ y: singleY }}>
              {projects.map((p, i) => (
                <SingleSlotItem
                  key={p.id}
                  index={i}
                  text={p.index}
                  scrollProgress={scrollProgress}
                  align="left"
                />
              ))}
            </motion.div>
          </motion.div>
        </div>

        {/* Column 2: Category Slot-Machine Drum (prev / active / next) */}
        <div
          className="relative min-w-0 overflow-hidden"
          style={{ height: ROW_HEIGHT * 3 }}
        >
          <motion.div
            initial={false}
            animate={{ y: visible ? '0%' : '120%' }}
            transition={{
              duration: visible ? 0.62 : 0.2,
              delay: visible ? 0.05 : 0,
              ease: REVEAL_EASE,
            }}
          >
            <motion.div style={{ y: drumY, paddingTop: ROW_HEIGHT }}>
              {projects.map((p, i) => (
                <DrumSlotItem
                  key={p.id}
                  index={i}
                  text={p.category}
                  scrollProgress={scrollProgress}
                />
              ))}
            </motion.div>
          </motion.div>
        </div>

        {/* Scroll-Wheel Multi-Line Divider */}
        <ScrollWheelDivider scrollProgress={scrollProgress} visible={visible} />

        {/* Column 3: Title Slot-Machine Drum (prev / active / next) */}
        <div
          className="relative min-w-0 overflow-hidden"
          style={{ height: ROW_HEIGHT * 3 }}
        >
          <motion.div
            initial={false}
            animate={{ y: visible ? '0%' : '120%' }}
            transition={{
              duration: visible ? 0.62 : 0.2,
              delay: visible ? 0.12 : 0,
              ease: REVEAL_EASE,
            }}
          >
            <motion.div style={{ y: drumY, paddingTop: ROW_HEIGHT }}>
              {projects.map((p, i) => (
                <DrumSlotItem
                  key={p.id}
                  index={i}
                  text={p.title}
                  scrollProgress={scrollProgress}
                />
              ))}
            </motion.div>
          </motion.div>
        </div>

        {/* Column 4: Year (Tablet & Desktop) */}
        <div
          className="relative hidden overflow-hidden text-right md:block"
          style={{ height: SINGLE_ROW_HEIGHT }}
        >
          <motion.div
            initial={false}
            animate={{ y: visible ? '0%' : '120%' }}
            transition={{
              duration: visible ? 0.62 : 0.2,
              delay: visible ? 0.2 : 0,
              ease: REVEAL_EASE,
            }}
          >
            <motion.div style={{ y: singleY }}>
              {projects.map((p, i) => (
                <SingleSlotItem
                  key={p.id}
                  index={i}
                  text={p.year}
                  scrollProgress={scrollProgress}
                  align="right"
                />
              ))}
            </motion.div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  )
}
