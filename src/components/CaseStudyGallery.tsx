'use client'

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type {
  GalleryItem,
  PaletteSwatch,
  PortfolioProject,
} from '@/data/projects'

interface CaseStudyGalleryProps {
  project: PortfolioProject
  nextProject?: PortfolioProject
  onSelectNext?: (nextProj: PortfolioProject) => void
  onMediaHover: (hovering: boolean) => void
}

const TRANSITION_EASE = [0.76, 0, 0.24, 1] as const

const DEFAULT_SWATCHES: PaletteSwatch[] = [
  { name: 'BLACK', hex: '#141414', bg: '#141414', text: '#FFFFFF' },
  { name: 'DARK GRAY', hex: '#1F1F1F', bg: '#1F1F1F', text: '#FFFFFF' },
  { name: 'LIGHT GRAY', hex: '#E2E2E2', bg: '#E2E2E2', text: '#141414' },
]

function ColorPaletteStack({
  swatches = DEFAULT_SWATCHES,
  onMediaHover,
}: {
  swatches?: PaletteSwatch[]
  onMediaHover: (hovering: boolean) => void
}) {
  const [activeIdx, setActiveIdx] = useState(0)

  return (
    <div
      onMouseEnter={() => onMediaHover(true)}
      onMouseLeave={() => onMediaHover(false)}
      className="flex h-full min-h-[340px] w-full min-w-0 flex-col gap-2 md:aspect-square md:min-h-0"
    >
      {swatches.map((swatch, idx) => {
        const isActive = activeIdx === idx
        return (
          <motion.button
            key={swatch.name}
            type="button"
            onClick={() => setActiveIdx(idx)}
            layout
            initial={false}
            animate={{
              flexGrow: isActive ? 1 : 0,
            }}
            transition={{ duration: 0.45, ease: TRANSITION_EASE }}
            className={`relative flex w-full cursor-pointer flex-col justify-between overflow-hidden rounded-xl px-5 py-4 text-left sm:px-6 sm:py-5 ${
              isActive ? 'flex-1' : 'h-[62px] shrink-0 sm:h-[68px]'
            }`}
            style={{
              backgroundColor: swatch.bg,
              color: swatch.text,
            }}
          >
            <motion.span
              layout="position"
              className={`block font-sans font-bold tracking-[-0.02em] uppercase transition-all duration-300 ${
                isActive
                  ? 'text-2xl sm:text-3xl lg:text-[38px]'
                  : 'text-lg sm:text-xl'
              }`}
            >
              {swatch.name}
            </motion.span>

            <AnimatePresence>
              {isActive && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.25, ease: TRANSITION_EASE }}
                  className="grid w-full grid-cols-2 items-center pt-4 font-sans text-[11px] font-bold tracking-[0.06em] uppercase opacity-70"
                >
                  <span>HEX</span>
                  <span>{swatch.hex}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.button>
        )
      })}
    </div>
  )
}

function TypographyShowcase({
  title,
  subtitle,
  onMediaHover,
}: {
  title: string
  subtitle?: string
  onMediaHover: (hovering: boolean) => void
}) {
  const shouldReduceMotion = useReducedMotion()
  const [phase, setPhase] = useState<'label' | 'marquee'>('label')

  useEffect(() => {
    if (shouldReduceMotion) return
    const timer = window.setInterval(() => {
      setPhase((prev) => (prev === 'label' ? 'marquee' : 'label'))
    }, 3200)
    return () => window.clearInterval(timer)
  }, [shouldReduceMotion])

  const labelText = subtitle ?? `${title.toUpperCase()} TYPOGRAPHY`

  return (
    <div
      onMouseEnter={() => onMediaHover(true)}
      onMouseLeave={() => onMediaHover(false)}
      onClick={() =>
        setPhase((prev) => (prev === 'label' ? 'marquee' : 'label'))
      }
      className="relative flex h-full min-h-[340px] w-full min-w-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-[#4F6EF7] md:aspect-square md:min-h-0"
    >
      <AnimatePresence mode="wait">
        {phase === 'label' ? (
          <motion.div
            key="typo-label"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: TRANSITION_EASE }}
            className="absolute inset-0 flex items-center justify-center px-8 text-center"
            style={{
              background:
                'linear-gradient(135deg, #9BB2FF 0%, #6382FF 48%, #3B5BFA 100%)',
            }}
          >
            <span className="font-sans text-lg font-bold tracking-[-0.01em] text-[#FFFFFF] uppercase sm:text-xl">
              {labelText}
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="typo-marquee"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: TRANSITION_EASE }}
            className="absolute inset-0 flex w-full items-center overflow-hidden select-none"
            style={{
              background:
                'linear-gradient(180deg, #DDE6FF 0%, #FFFFFF 65%, #F6F8FF 100%)',
            }}
          >
            <motion.span
              initial={{ x: '35%' }}
              animate={{ x: '-55%' }}
              transition={{ duration: 3.1, ease: 'linear' }}
              className="inline-block whitespace-nowrap bg-gradient-to-b from-[#4C6FFF] via-[#B44DFF] to-[#FF6A3D] bg-clip-text font-sans text-[180px] leading-none font-bold tracking-[-0.04em] text-transparent uppercase sm:text-[230px]"
            >
              {title}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function MockupArtwork({
  variant,
  title,
  accentText,
}: {
  variant?: GalleryItem['cards'][number]['variant']
  title: string
  accentText: string
}) {
  if (variant === 'telemetry') {
    return (
      <div className="mt-6 flex h-36 items-end gap-2 border-t border-white/10 pt-4">
        {[34, 58, 44, 76, 92, 68, 84, 96, 72, 88, 62, 79].map((h, idx) => (
          <div key={idx} className="flex flex-1 flex-col items-center gap-1.5">
            <div
              className="w-full rounded-xs bg-white/18 transition-all duration-300 group-hover:bg-[#FF4D00]/70"
              style={{ height: `${h}%` }}
            />
          </div>
        ))}
      </div>
    )
  }

  if (variant === 'screens') {
    return (
      <div className="mt-6 grid grid-cols-3 gap-3 pt-2">
        {[0, 1, 2].map((col) => (
          <div
            key={col}
            className="flex h-28 flex-col justify-between rounded-lg border border-white/12 bg-white/[0.03] p-3"
          >
            <div className="flex items-center justify-between">
              <span className="h-2 w-2 rounded-full bg-[#FF4D00]/80" />
              <span className="h-1.5 w-8 bg-white/20" />
            </div>
            <div className="space-y-1.5">
              <div className="h-2 w-full bg-white/25" />
              <div className="h-2 w-2/3 bg-white/12" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (variant === 'hardware') {
    return (
      <div className="mt-6 flex items-center justify-center py-3">
        <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-white/25">
          <div className="h-14 w-14 rounded-full border border-[#FF4D00]/70" />
          <div className="absolute h-2 w-2 rounded-full bg-[#FF4D00]" />
        </div>
      </div>
    )
  }

  return (
    <div className="mt-6 flex items-end justify-between border-t border-white/10 pt-4">
      <span
        className="font-sans text-3xl font-bold tracking-tight"
        style={{ color: accentText }}
      >
        {title.split(' ')[0]}
      </span>
      <span className="font-sans text-[10px] font-bold tracking-[0.1em] uppercase opacity-55">
        VERIFIED IMPACT ↗
      </span>
    </div>
  )
}

/**
 * Scrollable right-panel case study gallery with full-bleed rounded bento cards,
 * interactive color palette accordion, kinetic typography, and product mockups.
 */
export function CaseStudyGallery({
  project,
  nextProject,
  onSelectNext,
  onMediaHover,
}: CaseStudyGalleryProps) {
  const onMediaHoverRef = useRef(onMediaHover)
  onMediaHoverRef.current = onMediaHover

  useEffect(() => {
    return () => onMediaHoverRef.current(false)
  }, [])

  return (
    <motion.div
      key={`gallery-${project.id}`}
      initial={{ opacity: 0, x: 36, y: 36, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.55, ease: TRANSITION_EASE }}
      style={{ transformOrigin: 'bottom right' }}
      className="space-y-2 overflow-x-hidden pb-2"
    >
      {/* Hero Cover Media */}
      <div
        onMouseEnter={() => onMediaHover(true)}
        onMouseLeave={() => onMediaHover(false)}
        data-cursor-interactive="true"
        className="group relative overflow-hidden rounded-xl bg-[#070707]"
      >
        <img
          src={project.coverImage}
          alt={project.coverAlt}
          className="h-[52vh] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02] sm:h-[64vh] lg:h-[78vh]"
        />
      </div>

      {/* Bento Grids & Full-Width Mockups */}
      <div className="space-y-2">
        {project.gallery.map((section) => (
          <motion.div
            key={section.id}
            initial={{ opacity: 0, x: 44, y: 44, scale: 0.94 }}
            whileInView={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{
              duration: 0.65,
              ease: TRANSITION_EASE,
            }}
            style={{ transformOrigin: 'bottom right' }}
            className={
              section.layout === 'bento'
                ? 'grid grid-cols-1 gap-2 md:grid-cols-2'
                : 'grid grid-cols-1'
            }
          >
            {section.cards.map((card) => {
              if (card.image) {
                const aspectClass =
                  card.aspect === 'portrait'
                    ? 'aspect-[3/4]'
                    : card.aspect === 'landscape'
                      ? 'aspect-[4/3]'
                      : card.aspect === 'square'
                        ? 'aspect-square'
                        : section.layout === 'bento'
                          ? 'aspect-square'
                          : 'aspect-[4/3]'

                return (
                  <div
                    key={card.id}
                    onMouseEnter={() => onMediaHover(true)}
                    onMouseLeave={() => onMediaHover(false)}
                    data-cursor-interactive="true"
                    className={`group overflow-hidden rounded-xl bg-[#0A0A0A] ${aspectClass}`}
                  >
                    <img
                      src={card.image}
                      alt={card.imageAlt ?? card.title}
                      className={`h-full w-full object-cover transition-transform duration-700 ease-out ${
                        card.imageClassName ?? 'group-hover:scale-[1.02]'
                      }`}
                    />
                  </div>
                )
              }

              if (card.variant === 'palette') {
                return (
                  <ColorPaletteStack
                    key={card.id}
                    swatches={card.swatches}
                    onMediaHover={onMediaHover}
                  />
                )
              }

              if (card.variant === 'typography') {
                return (
                  <TypographyShowcase
                    key={card.id}
                    title={card.title}
                    subtitle={card.subtitle}
                    onMediaHover={onMediaHover}
                  />
                )
              }

              return (
                <div
                  key={card.id}
                  onMouseEnter={() => onMediaHover(true)}
                  onMouseLeave={() => onMediaHover(false)}
                  data-cursor-interactive="true"
                  className="group flex min-h-[240px] flex-col justify-between rounded-xl p-6 transition-transform duration-500 ease-out sm:min-h-[280px] sm:p-8"
                  style={{
                    backgroundColor: card.accentBg,
                    color: card.accentText,
                  }}
                >
                  <div>
                    <span className="block font-sans text-[10px] font-bold tracking-[0.12em] uppercase opacity-55">
                      {card.eyebrow}
                    </span>
                    <h3 className="mt-3 font-sans text-xl font-bold tracking-tight md:text-2xl">
                      {card.title}
                    </h3>
                    {card.subtitle && (
                      <p className="mt-2 max-w-md font-sans text-sm leading-relaxed opacity-65">
                        {card.subtitle}
                      </p>
                    )}
                  </div>

                  <MockupArtwork
                    variant={card.variant}
                    title={card.title}
                    accentText={card.accentText}
                  />
                </div>
              )
            })}
          </motion.div>
        ))}
      </div>

      {/* Next Project Footer Card */}
      {nextProject && onSelectNext && (
        <button
          type="button"
          onClick={() => onSelectNext(nextProject)}
          onMouseEnter={() => onMediaHover(true)}
          onMouseLeave={() => onMediaHover(false)}
          className="group relative mt-2 flex w-full cursor-pointer items-center justify-between overflow-hidden rounded-xl bg-[#0D0D0D] px-6 py-8 text-left transition-colors duration-300 hover:bg-[#141414] sm:px-8 sm:py-10"
        >
          <div>
            <span className="block font-sans text-[10px] font-bold tracking-[0.12em] text-[#FFFFFF]/50 uppercase">
              NEXT PROJECT — {nextProject.index}
            </span>
            <span className="mt-2 block font-sans text-2xl font-bold tracking-tight text-[#FFFFFF] transition-transform duration-300 group-hover:translate-x-1 sm:text-3xl">
              {nextProject.title}
            </span>
          </div>
          <span className="font-sans text-xs font-bold tracking-[0.1em] text-[#FFFFFF]/65 uppercase transition-all duration-300 group-hover:translate-x-1 group-hover:text-[#FFFFFF]">
            OPEN ↗
          </span>
        </button>
      )}
    </motion.div>
  )
}
