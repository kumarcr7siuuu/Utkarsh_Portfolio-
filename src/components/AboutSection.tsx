'use client'

import { motion } from 'framer-motion'
import { sanitizeHref } from '@/lib/security'
import { AsciiPortrait } from './AsciiPortrait'

interface AboutSectionProps {
  inverted?: boolean
  onInteractiveHover?: (hovering: boolean) => void
}

const TRANSITION_EASE = [0.76, 0, 0.24, 1] as const

const SKILL_GROUPS = [
  {
    label: 'LANGUAGES',
    items: 'Kotlin, Java, Python, Bash',
  },
  {
    label: 'MOBILE',
    items: 'Jetpack Compose, Retrofit, Firebase, React Native',
  },
  {
    label: 'BACKEND & APIS',
    items: 'Spring Boot, FastAPI, Node.js/Express, GraphQL',
  },
  {
    label: 'DATABASES',
    items: 'MongoDB, PostgreSQL',
  },
  {
    label: 'CLOUD & TOOLS',
    items: 'AWS (EC2, S3), Docker, Git, Cloudflare, Razorpay',
  },
  {
    label: 'AI',
    items: 'OpenAI API, llama.cpp (local small language model inference), TensorFlow Lite',
  },
] as const

const RESUME_PROJECTS = [
  {
    name: 'SplitPal',
    meta: 'Kotlin, Jetpack Compose, Spring Boot, MongoDB, GraphQL, AWS',
    points: [
      'Built an Android app for group payments where members pay through the group instead of logging expenses afterwards.',
      'Wrote a graph-based debt simplification algorithm to settle group balances.',
      'Wrote the backend in Java and Kotlin with Spring Boot, MongoDB, and GraphQL, and deployed it on AWS.',
    ],
  },
  {
    name: 'e-Khata',
    meta: 'React Native, TensorFlow Lite',
    points: [
      'Built a voice ledger app that works offline, with the ML running on the device.',
    ],
  },
  {
    name: 'TrafficMapManager',
    meta: 'Kotlin',
    points: [
      'Implemented a bidirectional Dijkstra and A* hybrid graph search for route finding.',
      'Added dynamic rerouting and a concurrent user simulation using OS-level multithreading.',
    ],
  },
  {
    name: 'Load Balancer',
    meta: 'Python · In progress',
    points: [
      'Built on raw TCP and HTTP sockets with round robin and least connections scheduling and health checks, split into listener, scheduler, backend pool, and health checker components.',
    ],
  },
  {
    name: 'AgriConnect (Kisan Yug)',
    meta: 'Smart India Hackathon 2025',
    points: [
      'Led a 6-member cross-functional team building a farmer marketplace app.',
      'Designed a bilingual UI with regional language support for low-literacy users.',
      'Interviewed farmers who sell through middlemen and compared existing farmer marketplace apps to find UX gaps.',
    ],
  },
] as const

const CERTIFICATIONS = [
  'Anthropic Academy: AI Fluency (Skilljar)',
  'Anthropic Academy: Claude 101 (Skilljar)',
] as const

const CONTACT_LINKS = [
  {
    label: 'EMAIL',
    value: 'kumarrutkarsh@gmail.com',
    href: 'mailto:kumarrutkarsh@gmail.com',
    external: false,
  },
  {
    label: 'PHONE',
    value: '+91 8854859639',
    href: 'tel:+918854859639',
    external: false,
  },
  {
    label: 'GITHUB',
    value: 'github.com/kumarcr7siuuu',
    href: 'https://github.com/kumarcr7siuuu',
    external: true,
  },
  {
    label: 'LINKEDIN',
    value: 'linkedin.com/in/kumar-utkarsh-020a99345',
    href: 'https://www.linkedin.com/in/kumar-utkarsh-020a99345',
    external: true,
  },
] as const

/**
 * Editorial resume-backed About view featuring summary, education, skills, projects, certifications, and contact links.
 */
export function AboutSection({
  inverted = false,
  onInteractiveHover,
}: AboutSectionProps) {
  const borderClass = inverted
    ? 'border-black/15 lg:border-white/15'
    : 'border-white/15'

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: TRANSITION_EASE }}
      className="px-6 pt-10 pb-28 sm:px-8 lg:px-10 lg:pt-[88px] lg:pb-16"
    >
      {/* Mobile / Tablet ASCII Portrait (Desktop shows this in the left split panel) */}
      <div className="mb-8 aspect-[5/4] w-full overflow-hidden rounded-xl lg:hidden">
        <AsciiPortrait isInverted={inverted} />
      </div>

      {/* Intro Header & Summary */}
      <div className="pb-10">
        <div className="flex flex-wrap items-center gap-2 font-sans text-[11px] font-bold tracking-[0.1em] uppercase opacity-50">
          <span>ABOUT</span>
          <span>·</span>
          <span>JAIPUR, INDIA</span>
        </div>

        <h1 className="mt-4 max-w-2xl font-sans text-3xl font-bold tracking-[-0.03em] sm:text-4xl md:text-5xl">
          Kumar Utkarsh
        </h1>

        <p className="mt-5 max-w-2xl font-sans text-sm leading-relaxed opacity-75 sm:text-base">
          Final year B.Tech Information Technology student who builds Android
          apps and backend services, mostly in Kotlin, Java, and Python. Built
          SplitPal, a group payment app with a Spring Boot backend on AWS, and
          published an open source Kotlin library on JitPack. Looking for a
          software engineering placement where I can work on real banking
          products and learn how large teams build and ship software.
        </p>

        <div className="mt-7 flex flex-wrap gap-x-7 gap-y-3">
          {CONTACT_LINKS.map((item) => (
            <a
              key={item.label}
              href={sanitizeHref(item.href, false)}
              target={item.external ? '_blank' : undefined}
              rel={item.external ? 'noopener noreferrer nofollow' : undefined}
              referrerPolicy={item.external ? 'no-referrer' : undefined}
              onMouseEnter={() => onInteractiveHover?.(true)}
              onMouseLeave={() => onInteractiveHover?.(false)}
              className="inline-flex items-baseline gap-2 font-sans text-[11px] font-bold tracking-[0.06em] uppercase transition-opacity hover:opacity-65"
            >
              <span className="opacity-45">{item.label}</span>
              <span>
                {item.value}
                {item.external ? ' ↗' : ''}
              </span>
            </a>
          ))}
        </div>
      </div>

      {/* Education */}
      <div
        className={`grid grid-cols-1 gap-4 border-t py-7 md:grid-cols-12 md:gap-8 ${borderClass}`}
      >
        <div className="md:col-span-4">
          <span className="font-sans text-[11px] font-bold tracking-[0.1em] uppercase opacity-50">
            EDUCATION
          </span>
        </div>
        <div className="md:col-span-8">
          <h2 className="font-sans text-lg font-bold tracking-tight sm:text-xl">
            B.Tech, Information Technology
          </h2>
          <p className="mt-1 font-sans text-sm opacity-75">
            Poornima College of Engineering, Jaipur
          </p>
          <p className="mt-2 font-sans text-[11px] font-bold tracking-[0.08em] uppercase opacity-55">
            Graduating 2027 · CGPA 7.1
          </p>
        </div>
      </div>

      {/* Skills */}
      <div
        className={`grid grid-cols-1 gap-4 border-t py-7 md:grid-cols-12 md:gap-8 ${borderClass}`}
      >
        <div className="md:col-span-4">
          <span className="font-sans text-[11px] font-bold tracking-[0.1em] uppercase opacity-50">
            SKILLS
          </span>
        </div>
        <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 md:col-span-8">
          {SKILL_GROUPS.map((group) => (
            <div key={group.label}>
              <span className="block font-sans text-[10px] font-bold tracking-[0.1em] uppercase opacity-45">
                {group.label}
              </span>
              <p className="mt-1.5 font-sans text-sm leading-relaxed opacity-85">
                {group.items}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Projects */}
      <div
        className={`grid grid-cols-1 gap-4 border-t py-7 md:grid-cols-12 md:gap-8 ${borderClass}`}
      >
        <div className="md:col-span-4">
          <span className="font-sans text-[11px] font-bold tracking-[0.1em] uppercase opacity-50">
            PROJECTS
          </span>
        </div>
        <div className="space-y-7 md:col-span-8">
          {RESUME_PROJECTS.map((project, idx) => (
            <article
              key={project.name}
              onMouseEnter={() => onInteractiveHover?.(true)}
              onMouseLeave={() => onInteractiveHover?.(false)}
              className={idx > 0 ? `border-t pt-6 ${borderClass}` : ''}
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <h3 className="font-sans text-lg font-bold tracking-tight">
                  {project.name}
                </h3>
                <span className="font-sans text-[10px] font-bold tracking-[0.08em] uppercase opacity-50">
                  {project.meta}
                </span>
              </div>
              <ul className="mt-3 space-y-1.5 font-sans text-sm leading-relaxed opacity-75">
                {project.points.map((point) => (
                  <li key={point} className="flex gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-[0.55em] h-1 w-1 shrink-0 bg-current opacity-50"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>

      {/* Certifications */}
      <div
        className={`grid grid-cols-1 gap-4 border-t border-b py-7 md:grid-cols-12 md:gap-8 ${borderClass}`}
      >
        <div className="md:col-span-4">
          <span className="font-sans text-[11px] font-bold tracking-[0.1em] uppercase opacity-50">
            CERTIFICATIONS
          </span>
        </div>
        <ul className="space-y-2 font-sans text-sm opacity-85 md:col-span-8">
          {CERTIFICATIONS.map((cert) => (
            <li key={cert} className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-1 w-1 shrink-0 bg-current opacity-45"
              />
              <span>{cert}</span>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  )
}
