'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { sanitizeHref } from '@/lib/security'

export type NavTab = 'work' | 'about' | 'playground'

interface MobileDockProps {
  activeNav: NavTab
  onSelectNav: (tab: NavTab) => void
  isClockOpen: boolean
  onToggleClock: () => void
  isInverted: boolean
  onToggleInvert: () => void
  soundEnabled: boolean
  onToggleSound: () => void
}

const DOCK_EASE = [0.76, 0, 0.24, 1] as const

/**
 * Floating bottom pill dock and expandable navigation card for mobile and tablet viewports (<1024px).
 */
export function MobileDock({
  activeNav,
  onSelectNav,
  isClockOpen,
  onToggleClock,
  isInverted,
  onToggleInvert,
  soundEnabled,
  onToggleSound,
}: MobileDockProps) {
  const [menuOpen, setMenuOpen] = useState(false)

  const currentLabel = menuOpen
    ? 'CLOSE'
    : isClockOpen
      ? 'CLOCK'
      : activeNav.toUpperCase()

  const lightSurface = isInverted && (isClockOpen || activeNav !== 'work')
  const surfaceClasses = lightSurface
    ? 'border-black/15 bg-[#F7F5F0]/90 text-[#141414]'
    : 'border-white/15 bg-[#141414]/90 text-[#F3EAD3]'

  const handleNavClick = (tab: NavTab) => {
    setMenuOpen(false)
    onSelectNav(tab)
  }

  return (
    <div className="fixed bottom-4 left-1/2 z-40 w-[min(350px,calc(100vw-24px))] -translate-x-1/2 lg:hidden">
      {/* Expandable Floating Menu Card */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.26, ease: DOCK_EASE }}
            className={`mb-2.5 overflow-hidden rounded-2xl border p-5 shadow-2xl backdrop-blur-xl ${surfaceClasses}`}
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {(['work', 'about', 'playground'] as const).map((tab) => {
                const isSelected = !isClockOpen && activeNav === tab
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => handleNavClick(tab)}
                    className={`flex items-center justify-between rounded-lg px-2 py-2.5 text-left font-sans text-lg font-bold tracking-tight uppercase transition-opacity ${
                      isSelected ? 'opacity-100' : 'opacity-55 hover:opacity-90'
                    }`}
                  >
                    <span>{tab}</span>
                    {isSelected && (
                      <span
                        className="h-2 w-2 bg-[#FF4D00]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )
              })}

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  if (!isClockOpen) onToggleClock()
                }}
                className={`flex items-center justify-between rounded-lg px-2 py-2.5 text-left font-sans text-lg font-bold tracking-tight uppercase transition-opacity ${
                  isClockOpen ? 'opacity-100' : 'opacity-55 hover:opacity-90'
                }`}
              >
                <span>Clock</span>
                {isClockOpen && (
                  <span className="h-2 w-2 bg-[#FF4D00]" aria-hidden="true" />
                )}
              </button>
            </nav>

            <div
              className={`mt-4 border-t pt-4 ${
                lightSurface ? 'border-black/10' : 'border-white/10'
              }`}
            >
              <span className="block font-sans text-[10px] font-bold tracking-[0.12em] uppercase opacity-50">
                LET&apos;S TALK
              </span>
              <a
                href={sanitizeHref('mailto:quyncao.design@gmail.com', false)}
                referrerPolicy="no-referrer"
                className="mt-1 inline-block font-sans text-xs font-bold tracking-[0.06em] uppercase transition-opacity hover:opacity-75"
              >
                QUYNCAO.DESIGN@GMAIL.COM ↗
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Pill Dock */}
      <div
        className={`flex h-[48px] items-center justify-between rounded-full border px-2 shadow-2xl backdrop-blur-xl ${surfaceClasses}`}
      >
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          className="flex h-[34px] items-center gap-2.5 rounded-full px-3 font-sans text-[11px] font-bold tracking-[0.1em] uppercase transition-opacity hover:opacity-80"
        >
          {menuOpen ? (
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="square"
              />
            </svg>
          ) : (
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="currentColor"
              aria-hidden="true"
            >
              <rect x="1" y="1" width="3.5" height="3.5" rx="0.5" />
              <rect x="7.5" y="1" width="3.5" height="3.5" rx="0.5" />
              <rect x="1" y="7.5" width="3.5" height="3.5" rx="0.5" />
              <rect x="7.5" y="7.5" width="3.5" height="3.5" rx="0.5" />
            </svg>
          )}
          <span>{currentLabel}</span>
        </button>

        <div className="flex items-center gap-1 pr-1">
          {/* Clock Toggle */}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false)
              onToggleClock()
            }}
            aria-label="Toggle radial clock"
            aria-pressed={isClockOpen}
            className={`flex h-[34px] w-[34px] items-center justify-center rounded-full transition-colors ${
              isClockOpen
                ? 'bg-[#FF4D00] text-[#FFFFFF]'
                : 'opacity-75 hover:opacity-100'
            }`}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="8"
                cy="8"
                r="6"
                stroke="currentColor"
                strokeWidth="1.35"
              />
              <path
                d="M8 4.8V8L10.4 9.5"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* Invert Color Toggle */}
          <button
            type="button"
            onClick={onToggleInvert}
            aria-label="Invert color"
            aria-pressed={isInverted}
            className={`flex h-[34px] w-[34px] items-center justify-center rounded-full transition-opacity ${
              isInverted ? 'opacity-100' : 'opacity-75 hover:opacity-100'
            }`}
          >
            {isInverted ? (
              <svg
                width="15"
                height="15"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="8"
                  cy="8"
                  r="3"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
                <path
                  d="M8 1.5V3M8 13V14.5M1.5 8H3M13 8H14.5M3.4 3.4L4.5 4.5M11.5 11.5L12.6 12.6M12.6 3.4L11.5 4.5M4.5 11.5L3.4 12.6"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg
                width="15"
                height="15"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M13.2 9.8A5.5 5.5 0 0 1 6.2 2.8a5.6 5.6 0 1 0 7 7Z"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={onToggleSound}
            aria-label="Toggle sound"
            aria-pressed={soundEnabled}
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full opacity-80 transition-opacity hover:opacity-100"
          >
            <svg
              width="18"
              height="12"
              viewBox="0 0 18 12"
              fill="none"
              aria-hidden="true"
              className="overflow-visible"
            >
              <motion.path
                stroke="currentColor"
                strokeWidth={1.35}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={false}
                animate={
                  soundEnabled
                    ? {
                        d: [
                          'M 1 6 Q 5 1, 9 6 T 17 6',
                          'M 1 6 Q 5 11, 9 6 T 17 6',
                          'M 1 6 Q 5 1, 9 6 T 17 6',
                        ],
                      }
                    : {
                        d: 'M 2 6 L 16 6',
                      }
                }
                transition={
                  soundEnabled
                    ? {
                        duration: 0.9,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                    : { duration: 0.25 }
                }
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
