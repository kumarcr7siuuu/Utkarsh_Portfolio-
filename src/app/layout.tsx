import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Utkarsh Portfolio',
  description:
    'Split-screen interactive portfolio featuring a live radial second-tick clock, slot-machine project drum, and case study transitions.',
  icons: {
    icon: '/favicon.svg',
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Reading x-nonce from middleware opts hydration scripts into per-request CSP nonces.
  const nonce = (await headers()).get('x-nonce') ?? undefined

  return (
    <html lang="en" data-csp-nonce={nonce ? 'active' : undefined}>
      <body className="bg-[#121212] font-sans font-bold text-[#FFFFFF] antialiased selection:bg-[#FF4D00] selection:text-[#FFFFFF]">
        {children}
        <Analytics />
      </body>
    </html>
  )
}
