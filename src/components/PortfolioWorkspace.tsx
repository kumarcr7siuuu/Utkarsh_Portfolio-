'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion'
import { PORTFOLIO_PROJECTS, type PortfolioProject } from '@/data/projects'
import { sanitizeHref, sanitizeHexColor } from '@/lib/security'
import { AboutSection } from './AboutSection'
import { AsciiPortrait } from './AsciiPortrait'
import { BrandLogo } from './BrandLogo'
import { CaseStudyGallery } from './CaseStudyGallery'
import { CustomCursor, type CursorMode } from './CustomCursor'
import { FilmGrainOverlay } from './FilmGrainOverlay'
import { MetadataDrum } from './MetadataDrum'
import { MobileDock, type NavTab } from './MobileDock'
import { MothlightGame } from './MothlightGame'
import { Preloader } from './Preloader'
import {
  MobileProjectInfoSheet,
  ProjectDetailsPanel,
} from './ProjectDetailsPanel'
import { ProjectIntroStage, type IntroPhase } from './ProjectIntroStage'
import { RadialClock } from './RadialClock'
import { RollButtonText } from './RollButtonText'
import { SoundButton } from './SoundButton'

const TRANSITION_EASE = [0.76, 0, 0.24, 1] as const

function playSubtleTickSound(audioCtxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx()
    }
    const ctx = audioCtxRef.current
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(920, ctx.currentTime)
    gain.gain.setValueAtTime(0.015, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.035)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.04)
  } catch {
    // Ignore autoplay/AudioContext restrictions silently
  }
}

function HeroProjectCard({
  project,
  index,
  isCurrent,
  isIntroAnimating,
  scrollProgress,
  cardRef,
  onOpen,
  onHoverChange,
}: {
  project: PortfolioProject
  index: number
  isCurrent: boolean
  isIntroAnimating: boolean
  scrollProgress: MotionValue<number>
  cardRef: (el: HTMLElement | null) => void
  onOpen: () => void
  onHoverChange: (hovering: boolean) => void
}) {
  // Emerge incoming cards from the bottom-right as the user scrolls toward them
  const frameScale = useTransform(scrollProgress, (p) => {
    const dist = Math.min(1, Math.abs(p - index))
    return 1 - dist * 0.2
  })
  const frameX = useTransform(scrollProgress, (p) => {
    const incoming = Math.max(0, Math.min(1, index - p))
    return `${(incoming * 16).toFixed(2)}%`
  })
  const frameY = useTransform(scrollProgress, (p) => {
    const incoming = Math.max(0, Math.min(1, index - p))
    return `${(incoming * 10).toFixed(2)}%`
  })
  const frameOrigin = useTransform(scrollProgress, (p) =>
    p <= index ? '100% 100%' : '50% 50%',
  )

  return (
    <article
      ref={cardRef}
      onClick={() => {
        if (!isIntroAnimating) onOpen()
      }}
      onMouseEnter={() => {
        if (!isIntroAnimating) onHoverChange(true)
      }}
      onMouseLeave={() => onHoverChange(false)}
      data-cursor-interactive="true"
      className="group relative flex h-full w-full shrink-0 cursor-pointer snap-center items-center justify-center overflow-hidden bg-[#050505]"
    >
      <motion.div
        style={{
          scale: frameScale,
          x: frameX,
          y: frameY,
          transformOrigin: frameOrigin,
        }}
        className="relative h-full w-full overflow-hidden will-change-transform"
      >
        <img
          src={project.coverImage}
          alt={project.coverAlt}
          className={`h-full w-full object-cover transition-all duration-700 ease-out group-hover:scale-[1.14] ${
            isCurrent
              ? 'scale-[1.12] opacity-55 brightness-95'
              : 'scale-100 opacity-35 brightness-75'
          }`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#000000]/45 via-transparent to-[#000000]/30" />
      </motion.div>
    </article>
  )
}

/**
 * Main interactive portfolio workspace:
 * - Desktop (>=1024px): Split-screen with sticky left radial clock/details & independently scrollable right panel
 * - Tablet & Mobile (<1024px): Full-bleed single-column feed with floating bottom pill dock, clock overlay, and info sheet
 */
export function PortfolioWorkspace() {
  const [showPreloader, setShowPreloader] = useState(true)
  const [introPhase, setIntroPhase] = useState<IntroPhase>('idle')
  const [isInverted, setIsInverted] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [activeNav, setActiveNav] = useState<NavTab>('work')
  const [selectedProject, setSelectedProject] =
    useState<PortfolioProject | null>(null)
  const [isClosingDetail, setIsClosingDetail] = useState(false)
  const [isMobileClockOpen, setIsMobileClockOpen] = useState(false)
  const [isMobileInfoOpen, setIsMobileInfoOpen] = useState(false)
  const [isPlaygroundRunning, setIsPlaygroundRunning] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [hoveredHeroIndex, setHoveredHeroIndex] = useState<number | null>(null)
  const [cursorMode, setCursorMode] = useState<CursorMode>('default')

  const rightPanelRef = useRef<HTMLDivElement | null>(null)
  const cardRefs = useRef<(HTMLElement | null)[]>([])
  const savedHeroScrollRef = useRef(0)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const soundEnabledRef = useRef(soundEnabled)
  soundEnabledRef.current = soundEnabled

  const scrollProgress = useMotionValue(0)

  // Play optional subtle tick sound on second ticks while radial clock runs continuously
  useEffect(() => {
    let lastSec = new Date().getSeconds()

    const checkTick = () => {
      const sec = new Date().getSeconds()
      if (sec === lastSec) return
      lastSec = sec
      if (soundEnabledRef.current) {
        playSubtleTickSound(audioCtxRef)
      }
    }

    const intervalId = window.setInterval(checkTick, 200)
    return () => window.clearInterval(intervalId)
  }, [])

  const syncScrollProgress = useCallback(() => {
    const container = rightPanelRef.current
    if (!container || selectedProject || activeNav !== 'work') return

    const containerRect = container.getBoundingClientRect()
    const viewportCenter = containerRect.top + containerRect.height / 2

    const centers = cardRefs.current
      .map((el) => {
        if (!el) return null
        const rect = el.getBoundingClientRect()
        return rect.top + rect.height / 2
      })
      .filter((v): v is number => v !== null)

    if (centers.length === 0) return

    let computed = 0
    if (viewportCenter <= centers[0]) {
      computed = 0
    } else if (viewportCenter >= centers[centers.length - 1]) {
      computed = centers.length - 1
    } else {
      for (let i = 0; i < centers.length - 1; i += 1) {
        if (viewportCenter >= centers[i] && viewportCenter <= centers[i + 1]) {
          const span = centers[i + 1] - centers[i]
          const ratio = span > 0 ? (viewportCenter - centers[i]) / span : 0
          computed = i + ratio
          break
        }
      }
    }

    scrollProgress.set(computed)
    setActiveIndex(Math.round(computed))
  }, [activeNav, scrollProgress, selectedProject])

  useEffect(() => {
    syncScrollProgress()
    window.addEventListener('resize', syncScrollProgress)
    return () => window.removeEventListener('resize', syncScrollProgress)
  }, [syncScrollProgress])

  // Close mobile-only overlays if viewport crosses into desktop split-screen
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const onChange = () => {
      if (media.matches) {
        setIsMobileClockOpen(false)
        setIsMobileInfoOpen(false)
      }
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const handleOpenProject = (project: PortfolioProject, index: number) => {
    if (rightPanelRef.current) {
      savedHeroScrollRef.current = rightPanelRef.current.scrollTop
    }
    setActiveIndex(index)
    scrollProgress.set(index)
    setHoveredHeroIndex(null)
    setCursorMode('default')
    setIsMobileClockOpen(false)
    setIsMobileInfoOpen(false)
    setSelectedProject(project)
    setIsClosingDetail(false)

    window.requestAnimationFrame(() => {
      if (rightPanelRef.current) {
        rightPanelRef.current.scrollTo({ top: 0, behavior: 'auto' })
      }
    })
  }

  const handleSelectNextProject = (nextProj: PortfolioProject) => {
    const nextIdx = PORTFOLIO_PROJECTS.findIndex((p) => p.id === nextProj.id)
    const resolvedIdx = nextIdx >= 0 ? nextIdx : 0
    if (rightPanelRef.current) {
      savedHeroScrollRef.current =
        resolvedIdx * rightPanelRef.current.clientHeight
    }
    setActiveIndex(resolvedIdx)
    scrollProgress.set(resolvedIdx)
    setIsMobileInfoOpen(false)
    setSelectedProject(nextProj)

    window.requestAnimationFrame(() => {
      if (rightPanelRef.current) {
        rightPanelRef.current.scrollTo({ top: 0, behavior: 'smooth' })
      }
    })
  }

  const handleCloseProject = () => {
    if (!selectedProject || isClosingDetail) return

    setCursorMode('default')
    setIsMobileInfoOpen(false)
    setIsClosingDetail(true)

    const container = rightPanelRef.current
    const needsScrollUp = container ? container.scrollTop > 12 : false

    if (container && needsScrollUp) {
      container.scrollTo({ top: 0, behavior: 'smooth' })
    }

    window.setTimeout(
      () => {
        setSelectedProject(null)
        setIsClosingDetail(false)
        window.requestAnimationFrame(() => {
          if (rightPanelRef.current) {
            rightPanelRef.current.scrollTo({
              top: savedHeroScrollRef.current,
              behavior: 'auto',
            })
            syncScrollProgress()
          }
        })
      },
      needsScrollUp ? 360 : 280,
    )
  }

  const handleSelectNav = (tab: NavTab) => {
    setIsMobileClockOpen(false)
    setIsMobileInfoOpen(false)
    if (tab !== 'playground') {
      setIsPlaygroundRunning(false)
    }
    if (tab !== 'work') {
      setIntroPhase('rest')
    }
    if (tab === 'work' && selectedProject) {
      handleCloseProject()
    }
    setActiveNav(tab)
    window.requestAnimationFrame(() => {
      if (rightPanelRef.current) {
        rightPanelRef.current.scrollTo({ top: 0, behavior: 'auto' })
      }
    })
  }

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev
      if (next) {
        playSubtleTickSound(audioCtxRef)
      }
      return next
    })
  }

  const isDetailActive = selectedProject !== null && !isClosingDetail
  const isAboutLeftActive = activeNav === 'about' && !isDetailActive
  const isClockHidden = isDetailActive || isAboutLeftActive

  const leftPanelBg = isDetailActive
    ? sanitizeHexColor(selectedProject.themeBg, '#000000')
    : isInverted
      ? '#F7F5F0'
      : '#000000'

  const leftPanelText = isDetailActive
    ? sanitizeHexColor(selectedProject.themeText, '#FFFFFF')
    : isInverted
      ? '#141414'
      : '#FFFFFF'

  const isIntroAnimating = introPhase !== 'rest'
  const isMetadataVisible =
    activeNav === 'work' &&
    !selectedProject &&
    !isClosingDetail &&
    !isMobileClockOpen &&
    (introPhase === 'revealing' || introPhase === 'rest')

  const effectiveCursorMode: CursorMode =
    !isIntroAnimating &&
    !selectedProject &&
    activeNav === 'work' &&
    hoveredHeroIndex === activeIndex
      ? 'see-details'
      : cursorMode

  const selectedIndex = selectedProject
    ? PORTFOLIO_PROJECTS.findIndex((p) => p.id === selectedProject.id)
    : -1
  const nextProject =
    selectedIndex >= 0
      ? PORTFOLIO_PROJECTS[(selectedIndex + 1) % PORTFOLIO_PROJECTS.length]
      : undefined

  // Mobile/tablet non-work pages respond to Invert Color while keeping photography dark on Work
  const mobileSurfaceInverted = isInverted && activeNav !== 'work' && !selectedProject

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#121212]">
      {showPreloader && (
        <Preloader
          onComplete={() => {
            setShowPreloader(false)
            setIntroPhase('dealing')
          }}
        />
      )}

      <CustomCursor mode={effectiveCursorMode} />

      <div
        className={`flex h-full w-full flex-col gap-2 bg-[#121212] lg:flex-row lg:gap-2.5 lg:p-2.5 ${
          activeNav === 'playground' ? 'p-0' : 'p-2'
        }`}
      >
        {/* LEFT PANEL (Desktop >=1024px split-screen; hidden on tablet/mobile) */}
        <aside
          className="relative hidden flex-col justify-between overflow-hidden rounded-xl px-6 py-6 lg:flex lg:h-full lg:w-[42%] lg:shrink-0 lg:px-8"
          style={{
            backgroundColor: leftPanelBg,
            color: leftPanelText,
            transition: isDetailActive
              ? 'background-color 550ms cubic-bezier(0.76, 0, 0.24, 1), color 350ms ease-in-out'
              : 'background-color 350ms ease-in-out, color 350ms ease-in-out',
          }}
        >
          {/* Full-Bleed About ASCII Portrait Background (covers whole left section) */}
          <AnimatePresence>
            {isAboutLeftActive && (
              <motion.div
                key="about-ascii-portrait"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.35, ease: TRANSITION_EASE }}
                className="pointer-events-none absolute inset-0 z-0"
              >
                <AsciiPortrait isInverted={isInverted} />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-20"
                  style={{
                    background: `linear-gradient(to bottom, ${leftPanelBg}, transparent)`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
                  style={{
                    background: `linear-gradient(to top, ${leftPanelBg}, transparent)`,
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Top Brand & Location Header */}
          <motion.div
            initial={false}
            animate={{ opacity: isDetailActive ? 0 : 1 }}
            transition={{ duration: 0.25, ease: TRANSITION_EASE }}
            className="pointer-events-none relative z-10 flex items-center justify-between"
          >
            <BrandLogo size={20} showWordmark />
            <span className="font-sans text-[11px] font-bold tracking-[0.1em] uppercase opacity-75">
              JAIPUR, INDIA
            </span>
          </motion.div>

          {/* Central Dynamic Area: Live Radial Clock OR Project Details */}
          <div className="relative z-10 flex flex-1 items-center justify-center overflow-hidden">
            {/* Live Radial Clock (kept mounted so time & rollover never reset) */}
            <motion.div
              initial={false}
              animate={{
                opacity: isClockHidden ? 0 : 1,
                scale: isClockHidden ? 0.97 : 1,
              }}
              transition={{ duration: 0.25, ease: TRANSITION_EASE }}
              className={
                isClockHidden
                  ? 'pointer-events-none flex h-full w-full items-center justify-center'
                  : 'flex h-full w-full items-center justify-center'
              }
            >
              <RadialClock isInverted={isInverted} />
            </motion.div>

            {/* Project Details Overlay */}
            <AnimatePresence mode="wait">
              {isDetailActive && selectedProject && (
                <div
                  key={`detail-${selectedProject.id}`}
                  className="absolute inset-0 flex items-center"
                >
                  <ProjectDetailsPanel project={selectedProject} />
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Persistent Bottom Bar */}
          <div className="relative z-10 flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setIsInverted((prev) => !prev)}
              aria-pressed={isInverted}
              className="relative cursor-pointer font-sans text-[11px] font-bold tracking-[0.08em] uppercase"
              style={{ color: leftPanelText }}
            >
              <RollButtonText text="INVERT COLOR" />
              <AnimatePresence>
                {isInverted && (
                  <motion.span
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0 }}
                    transition={{ duration: 0.18, ease: TRANSITION_EASE }}
                    className="pointer-events-none absolute -bottom-[6px] left-[1px] block h-[3px] w-[3px] bg-current"
                  />
                )}
              </AnimatePresence>
            </button>

            <SoundButton
              enabled={soundEnabled}
              onToggle={handleToggleSound}
              textColor={leftPanelText}
            />
          </div>
        </aside>

        {/* RIGHT PANEL (Full-bleed viewport on mobile/tablet; 58% split-screen on desktop) */}
        <div
          className={`relative h-full w-full flex-1 overflow-hidden transition-colors duration-350 lg:rounded-xl ${
            activeNav === 'playground' ? 'rounded-none' : 'rounded-xl'
          } ${
            mobileSurfaceInverted
              ? 'bg-[#F7F5F0] text-[#141414] lg:bg-[#000000] lg:text-[#F3EAD3]'
              : 'bg-[#000000] text-[#F3EAD3]'
          }`}
        >
          <section
            ref={rightPanelRef}
            onScroll={syncScrollProgress}
            className={`no-scrollbar relative h-full w-full ${
              (isIntroAnimating && activeNav === 'work' && !selectedProject) ||
              activeNav === 'playground'
                ? 'overflow-hidden'
                : activeNav === 'work' && !selectedProject
                  ? 'snap-y snap-mandatory overflow-x-hidden overflow-y-auto'
                  : 'overflow-x-hidden overflow-y-auto'
            }`}
          >
            {/* Desktop Sticky Top Navbar (hidden on mobile/tablet where MobileDock handles navigation) */}
            <header
              className={`sticky top-0 z-30 -mb-[68px] hidden h-[68px] items-center justify-between px-6 md:px-10 lg:flex ${
                isDetailActive
                  ? 'mix-blend-difference'
                  : 'bg-gradient-to-b from-[#000000]/75 via-[#000000]/30 to-transparent backdrop-blur-[2px]'
              }`}
            >
              <nav
                aria-label="Primary"
                className="flex items-center gap-6 font-sans text-[11px] font-bold tracking-[0.1em] uppercase"
              >
                {(['work', 'about', 'playground'] as const).map((tab) => {
                  const isActive = activeNav === tab
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => handleSelectNav(tab)}
                      className={`cursor-pointer uppercase transition-opacity duration-200 ${
                        isDetailActive ? 'text-[#FFFFFF]' : 'text-[#F3EAD3]'
                      } ${isActive ? 'opacity-100' : 'opacity-50 hover:opacity-100'}`}
                    >
                      <RollButtonText text={tab.toUpperCase()} />
                    </button>
                  )
                })}
              </nav>

              <a
                href={sanitizeHref('mailto:kumarrutkarsh@gmail.com', false)}
                referrerPolicy="no-referrer"
                className={`cursor-pointer font-sans text-[11px] font-bold tracking-[0.08em] uppercase transition-opacity duration-200 hover:opacity-85 ${
                  isDetailActive ? 'text-[#FFFFFF]' : 'text-[#F3EAD3]'
                }`}
              >
                <RollButtonText text="KUMARRUTKARSH@GMAIL.COM ↗" />
              </a>
            </header>

            {/* WORK TAB: Hero Project Feed OR Case Study Gallery */}
            {activeNav === 'work' && (
              <>
                {selectedProject === null ? (
                  <div
                    className={`relative h-full w-full ${
                      isIntroAnimating ? 'pointer-events-none' : ''
                    }`}
                  >
                    {PORTFOLIO_PROJECTS.map((project, idx) => (
                      <HeroProjectCard
                        key={project.id}
                        project={project}
                        index={idx}
                        isCurrent={activeIndex === idx}
                        isIntroAnimating={isIntroAnimating}
                        scrollProgress={scrollProgress}
                        cardRef={(el) => {
                          cardRefs.current[idx] = el
                        }}
                        onOpen={() => handleOpenProject(project, idx)}
                        onHoverChange={(hovering) =>
                          setHoveredHeroIndex(hovering ? idx : null)
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    <CaseStudyGallery
                      project={selectedProject}
                      nextProject={nextProject}
                      onSelectNext={handleSelectNextProject}
                      onMediaHover={(hovering) =>
                        setCursorMode(hovering ? 'focus' : 'default')
                      }
                    />
                  </AnimatePresence>
                )}
              </>
            )}

            {/* ABOUT TAB */}
            {activeNav === 'about' && (
              <AboutSection
                inverted={mobileSurfaceInverted}
                onInteractiveHover={(hovering) =>
                  setCursorMode(hovering ? 'focus' : 'default')
                }
              />
            )}

            {/* PLAYGROUND TAB */}
            {activeNav === 'playground' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3, ease: TRANSITION_EASE }}
                className="flex h-full w-full flex-col p-0 lg:px-6 lg:pt-[76px] lg:pb-5"
              >
                <div className="mb-2.5 hidden items-center justify-between gap-4 px-1 lg:flex">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-1.5 w-1.5 bg-[#FF4D00]" />
                    <span className="font-sans text-[11px] font-bold tracking-[0.1em] uppercase opacity-60">
                      PLAYGROUND · MOTHLIGHT ASCII
                    </span>
                  </div>
                  <span className="font-sans text-[10px] font-bold tracking-[0.08em] uppercase opacity-45">
                    WASD · CLICK/J · SPACE · TOUCH JOYSTICK
                  </span>
                </div>

                <div className="min-h-0 flex-1">
                  <MothlightGame
                    soundEnabled={soundEnabled}
                    onInteractiveHover={(hovering) =>
                      setCursorMode(hovering ? 'focus' : 'default')
                    }
                    onStatusChange={(status) =>
                      setIsPlaygroundRunning(status === 'running')
                    }
                  />
                </div>
              </motion.div>
            )}
          </section>

          {/* Post-preloader intro choreography overlay until projects are arranged */}
          {activeNav === 'work' && !selectedProject && introPhase !== 'rest' && (
            <ProjectIntroStage
              projects={PORTFOLIO_PROJECTS}
              active={!showPreloader}
              onPhaseChange={setIntroPhase}
              onComplete={() => setIntroPhase('rest')}
            />
          )}

          {/* Moving film grain scoped strictly to the right image container */}
          {activeNav === 'work' && <FilmGrainOverlay />}
        </div>
      </div>

      {/* Full-Screen Radial Clock Overlay on Mobile & Tablet (<1024px) */}
      <AnimatePresence>
        {isMobileClockOpen && (
          <motion.section
            role="region"
            aria-label="Clock"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.3, ease: TRANSITION_EASE }}
            className="fixed inset-2 z-30 flex flex-col justify-between overflow-hidden rounded-xl px-5 pt-6 pb-24 lg:hidden"
            style={{
              backgroundColor: isInverted ? '#F7F5F0' : '#000000',
              color: isInverted ? '#141414' : '#FFFFFF',
            }}
          >
            <div className="pointer-events-none flex items-center justify-between">
              <BrandLogo size={20} showWordmark />
              <span className="font-sans text-[11px] font-bold tracking-[0.1em] uppercase opacity-75">
                JAIPUR, INDIA
              </span>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-hidden">
              <RadialClock isInverted={isInverted} />
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Fixed Center Metadata Drum Overlay (Hero State on Work Tab) */}
      <MetadataDrum
        projects={PORTFOLIO_PROJECTS}
        scrollProgress={scrollProgress}
        visible={isMetadataVisible}
      />

      {/* Mobile & Tablet Floating Bottom Pill Dock (<1024px when not in case study detail or active full-screen game) */}
      {!isDetailActive && !(activeNav === 'playground' && isPlaygroundRunning) && (
        <MobileDock
          activeNav={activeNav}
          onSelectNav={handleSelectNav}
          isClockOpen={isMobileClockOpen}
          onToggleClock={() => setIsMobileClockOpen((prev) => !prev)}
          isInverted={isInverted}
          onToggleInvert={() => setIsInverted((prev) => !prev)}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      )}

      {/* Mobile & Tablet Case Study Detail Corner Controls: Bottom-Left Info + Bottom-Right Close */}
      <AnimatePresence>
        {isDetailActive && selectedProject && (
          <>
            <motion.button
              type="button"
              aria-label="Project info"
              onClick={() => setIsMobileInfoOpen(true)}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.25, ease: TRANSITION_EASE }}
              className="fixed bottom-4 left-4 z-40 flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-md border border-white/15 bg-[#141414]/90 font-sans text-xs font-bold text-[#FFFFFF] backdrop-blur-md transition-colors duration-200 hover:bg-[#222222] lg:hidden"
            >
              i
            </motion.button>

            <motion.button
              type="button"
              aria-label="Close project details"
              onClick={handleCloseProject}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.25, ease: TRANSITION_EASE }}
              className="fixed right-4 bottom-4 z-40 flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-md border border-white/15 bg-[#141414]/90 text-[#FFFFFF] backdrop-blur-md transition-colors duration-200 hover:bg-[#222222] lg:right-6 lg:bottom-6 lg:h-[36px] lg:w-[36px] lg:rounded-md"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 3L11 11M11 3L3 11"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="square"
                />
              </svg>
            </motion.button>
          </>
        )}
      </AnimatePresence>

      {/* Mobile & Tablet Project Metadata Bottom Sheet */}
      {selectedProject && (
        <MobileProjectInfoSheet
          project={selectedProject}
          open={isMobileInfoOpen}
          onClose={() => setIsMobileInfoOpen(false)}
        />
      )}
    </div>
  )
}
