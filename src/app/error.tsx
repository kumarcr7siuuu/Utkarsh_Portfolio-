'use client'

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#121212] px-6 text-center text-[#F3EAD3]">
      <span className="font-sans text-[11px] font-bold tracking-[0.12em] uppercase opacity-50">
        SYSTEM NOTICE
      </span>
      <h1 className="mt-3 font-sans text-3xl font-bold tracking-tight">
        Something went wrong
      </h1>
      <button
        type="button"
        onClick={reset}
        className="mt-6 cursor-pointer font-sans text-[11px] font-bold tracking-[0.1em] uppercase underline underline-offset-4 transition-opacity hover:opacity-65"
      >
        Try again
      </button>
    </main>
  )
}
