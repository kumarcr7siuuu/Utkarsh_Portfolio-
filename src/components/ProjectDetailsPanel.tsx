'use client'

import { AnimatePresence, motion } from 'framer-motion'
import type { PortfolioProject } from '@/data/projects'
import { ScrambleText } from './ScrambleText'

interface ProjectDetailsPanelProps {
  project: PortfolioProject
}

interface MobileProjectInfoSheetProps {
  project: PortfolioProject
  open: boolean
  onClose: () => void
}

const TRANSITION_EASE = [0.76, 0, 0.24, 1] as const

function ProjectMetadataRows({
  project,
  compact = false,
}: {
  project: PortfolioProject
  compact?: boolean
}) {
  const rows = [
    { label: 'INFO', value: project.info, isInfo: true },
    { label: 'YEAR', value: project.year, isInfo: false },
    { label: 'CATEGORY', value: project.category, isInfo: false },
    { label: 'CLIENT', value: project.client, isInfo: false },
    { label: 'INDUSTRY', value: project.industry, isInfo: false },
  ]

  return (
    <div className="w-full border-t border-black/15">
      {rows.map((row, idx) => (
        <motion.div
          key={row.label}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.42,
            delay: 0.06 * idx,
            ease: TRANSITION_EASE,
          }}
          className={`grid grid-cols-12 gap-3 border-b border-black/15 sm:gap-4 ${
            compact ? 'py-3' : 'py-3.5 md:py-4'
          }`}
        >
          <div className="col-span-4 font-sans text-[10px] font-bold tracking-[0.1em] uppercase opacity-50">
            {row.label}
          </div>
          <div className="col-span-8 font-sans text-[13px] leading-[1.48] font-bold md:text-[14px]">
            {row.isInfo ? (
              <ScrambleText
                text={row.value}
                triggerKey={project.id}
                durationMs={760}
              />
            ) : (
              <span>{row.value}</span>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  )
}

/**
 * Left-panel case study details with large title, 5 staggered rows, and scramble decode INFO reveal.
 */
export function ProjectDetailsPanel({ project }: ProjectDetailsPanelProps) {
  return (
    <motion.div
      key={project.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: TRANSITION_EASE }}
      className="no-scrollbar flex max-h-full w-full flex-col justify-center overflow-y-auto px-6 py-8 md:px-10"
      style={{ color: project.themeText }}
    >
      <motion.h1
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.48, ease: TRANSITION_EASE }}
        className="mb-8 font-sans text-4xl font-bold tracking-[-0.03em] sm:text-5xl xl:mb-10 xl:text-[54px]"
      >
        {project.title}
      </motion.h1>

      <ProjectMetadataRows project={project} />
    </motion.div>
  )
}

/**
 * Bottom-sheet modal showing project metadata on mobile & tablet (<1024px) case study views.
 */
export function MobileProjectInfoSheet({
  project,
  open,
  onClose,
}: MobileProjectInfoSheetProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`${project.title} information`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: TRANSITION_EASE }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/65 p-2.5 backdrop-blur-md lg:hidden"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.38, ease: TRANSITION_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="no-scrollbar max-h-[82dvh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 shadow-2xl sm:p-8"
            style={{
              backgroundColor: project.themeBg,
              color: project.themeText,
            }}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <h2 className="font-sans text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
                {project.title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 font-sans text-[11px] font-bold tracking-[0.1em] uppercase opacity-70 transition-opacity hover:opacity-100"
              >
                × CLOSE
              </button>
            </div>

            <ProjectMetadataRows project={project} compact />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
