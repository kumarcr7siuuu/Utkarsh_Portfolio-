'use client'

interface BrandLogoProps {
  size?: number
  showWordmark?: boolean
  className?: string
}

/**
 * Adaptive vector logo mark combining the portfolio's 270° radial dial,
 * active #FF5610 kinetic tick, and geometric "U" monogram.
 */
export function BrandLogo({
  size = 24,
  showWordmark = false,
  className = '',
}: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M 54 32 A 22 22 0 1 1 32 10"
          stroke="currentColor"
          strokeOpacity="0.38"
          strokeWidth="2.4"
          strokeLinecap="square"
        />
        <path
          d="M 32 6.5 V 12.5 M 51.5 32 H 57.5 M 32 51.5 V 57.5 M 6.5 32 H 12.5"
          stroke="currentColor"
          strokeOpacity="0.58"
          strokeWidth="2.2"
          strokeLinecap="square"
        />
        <path
          d="M 46.2 17.8 L 51.4 12.6"
          stroke="#FF5610"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="47.6" cy="16.4" r="3.4" fill="#FF5610" />
        <path
          d="M 23.5 21.5 V 33 A 8.5 8.5 0 0 0 40.5 33 V 21.5"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="butt"
        />
      </svg>

      {showWordmark && (
        <span className="font-sans text-[11px] font-bold tracking-[0.12em] uppercase">
          UTKARSH
        </span>
      )}
    </span>
  )
}
