import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Quyn Cao — Interactive Design Portfolio',
  description:
    'Split-screen interactive portfolio featuring a live radial second-tick clock, slot-machine project drum, and case study transitions.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="bg-[#121212] font-sans font-bold text-[#FFFFFF] antialiased selection:bg-[#FF4D00] selection:text-[#FFFFFF]">
        {children}
      </body>
    </html>
  )
}
