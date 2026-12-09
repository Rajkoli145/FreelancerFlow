import { Logo } from '../components/Logo'
import { Container } from '../components/Container'
import { Link } from '../lib/router'

export function Footer() {
  return (
    <footer className="border-t border-line bg-paper pt-14 pb-7 sm:pt-16">
      <Container>
        <div className="grid gap-10 sm:grid-cols-[minmax(0,1.6fr)_1fr_1fr] sm:gap-12">
          <div className="max-w-[330px]">
            <Logo mark />
            <p className="mt-4 text-[14px] leading-relaxed text-muted">Keep clients, projects, time, invoices, and payments together in one clear workspace.</p>
          </div>
          <nav aria-label="Explore" className="flex flex-col items-start gap-3">
            <h2 className="mb-1 font-display text-[14px] font-semibold text-ink">Explore</h2>
            <Link href="#features" className="text-[14px] text-muted hover:text-leaf-deep">Features</Link>
            <Link href="#how-it-works" className="text-[14px] text-muted hover:text-leaf-deep">How it works</Link>
          </nav>
          <nav aria-label="Account" className="flex flex-col items-start gap-3">
            <h2 className="mb-1 font-display text-[14px] font-semibold text-ink">Your account</h2>
            <Link href="/register" className="text-[14px] text-muted hover:text-leaf-deep">Get started</Link>
            <Link href="/login" className="text-[14px] text-muted hover:text-leaf-deep">Log in</Link>
          </nav>
        </div>
        <div className="mt-12 flex flex-col justify-between gap-2 border-t border-line pt-6 text-[13px] text-faint sm:flex-row">
          <p>© {new Date().getFullYear()} FreelancerFlow. All rights reserved.</p>
          <p>Made for independent work.</p>
        </div>
      </Container>
    </footer>
  )
}
