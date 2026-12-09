import { BriefcaseBusiness, Clock3, ReceiptText, Users } from 'lucide-react'
import { Container } from '../components/Container'
import { steps } from '../content'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'

const areas = [
  { icon: Users, title: 'Clients', detail: 'People and billing details' },
  { icon: BriefcaseBusiness, title: 'Projects', detail: 'Work and its progress' },
  { icon: Clock3, title: 'Time', detail: 'Billable hours in view' },
  { icon: ReceiptText, title: 'Invoices', detail: 'Payments and balances' },
]

/* Connected parts of the workflow, followed by the three setup steps. */
export function Metrics() {
  return (
    <section aria-labelledby="steps-h" className="pb-24 sm:pb-32">
      <Container>
        <div className="rounded-[28px] bg-night px-6 py-10 text-on-dark sm:px-12 sm:py-14">
          <p className="text-[13px] font-semibold text-lime">One connected workspace</p>
          <h2 className="mt-3 max-w-[620px] font-display text-[28px] font-bold leading-tight tracking-[-0.04em] sm:text-[36px]">The business side of freelancing, together.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {areas.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="rounded-[18px] border border-white/15 bg-white/[0.06] p-5">
                <Icon className="size-6 text-lime" aria-hidden />
                <h3 className="mt-5 font-display text-[18px] font-semibold text-white">{title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-white/65">{detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div id="how-it-works" className="mt-24 grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20 sm:mt-32">
          <SectionHeading align="left" id="steps-h" eyebrow="How it works" title="From new client to paid invoice" lede="A simple flow for the business side of freelancing, from the first project to the final payment." />
          <ol className="flex flex-col gap-4">
            {steps.map((s, i) => (
              <li key={s.n}>
                <Reveal delay={i * 0.08} className="flex gap-5 rounded-[var(--radius-card)] border border-line bg-card p-6 shadow-card">
                  <span className="font-display text-[15px] font-bold text-leaf" aria-hidden>
                    {s.n}
                  </span>
                  <div>
                    <h3 className="font-display text-[18px] font-bold tracking-[-0.02em] text-ink">{s.title}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{s.body}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  )
}
