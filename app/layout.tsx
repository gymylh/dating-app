import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Bambi',
  description: 'Find your match, one swipe at a time.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
