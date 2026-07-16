export function Hero() {
  return (
    <section className="bg-gradient-to-br from-brand-from to-brand-to px-6 py-24 text-center text-white">
      <h1 className="text-5xl font-bold tracking-tight">Bambi</h1>
      <p className="mt-4 text-lg text-white/90">Find your match, one swipe at a time.</p>
      <a
        href="/signup"
        className="mt-8 inline-block rounded-full bg-white px-8 py-3 font-semibold text-brand shadow-soft transition-transform hover:scale-105"
      >
        Get Started
      </a>
    </section>
  )
}
