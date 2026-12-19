import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#121212] px-6 text-center text-[#F3EAD3]">
      <span className="font-sans text-[11px] font-bold tracking-[0.12em] uppercase opacity-50">
        404
      </span>
      <h1 className="mt-3 font-sans text-3xl font-bold tracking-tight">
        Page not found
      </h1>
      <Link
        href="/"
        className="mt-6 font-sans text-[11px] font-bold tracking-[0.1em] uppercase underline underline-offset-4 transition-opacity hover:opacity-65"
      >
        Return home
      </Link>
    </main>
  )
}
