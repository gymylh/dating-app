import { Hero } from '@/components/landing/Hero'
import { About } from '@/components/landing/About'
import { Footer } from '@/components/landing/Footer'
import { ThemeToggle } from '@/components/shared/ThemeToggle'

export default function LandingPage() {
  return (
    <main>
      <div className="fixed right-4 top-4 z-50 rounded-full bg-white/90 shadow-soft dark:bg-gray-900/90">
        <ThemeToggle />
      </div>
      <Hero />
      <About />
      <Footer />
    </main>
  )
}
