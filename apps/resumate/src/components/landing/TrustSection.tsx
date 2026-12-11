import { motion } from 'motion/react'
import { Download, FileCheck2, LockKeyhole, ShieldCheck } from 'lucide-react'
import { Reveal } from '../Reveal'

const PRINCIPLES = [
  {
    icon: LockKeyhole,
    title: 'Private by default',
    detail:
      'Sessions live in HttpOnly cookies. Resume records are owned by your account, and every read or write is checked against that ownership.',
  },
  {
    icon: FileCheck2,
    title: 'Evidence over invention',
    detail:
      'Assistance is designed to stay grounded in the experience already in your document. Suggestions explain what changed and never introduce claims you did not make.',
  },
  {
    icon: Download,
    title: 'No lock-in',
    detail:
      'Download a PDF that matches the preview, or export the structured JSON and take your content with you at any time.',
  },
] as const

const AUDIT = [
  { label: 'Session', value: 'HttpOnly cookie' },
  { label: 'Ownership', value: 'Per account' },
  { label: 'Export', value: 'PDF + JSON' },
  { label: 'AI suggestions', value: 'Evidence-based' },
] as const

export function TrustSection() {
  return (
    <section
      id="privacy"
      className="scroll-mt-20 border-t border-border-hairline bg-warm-off-white py-16 md:py-24"
    >
      <div className="mx-auto max-w-7xl px-gutter-md md:px-gutter-xl">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-gutter-xl">
          <Reveal className="lg:col-span-5">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary-teal">
              05 / Ownership &amp; privacy
            </span>
            <h2 className="mt-4 max-w-xl font-headline text-[34px] leading-[1.06] tracking-[-0.02em] text-deep-evergreen text-balance sm:text-[44px]">
              Your documents stay yours.
            </h2>
            <p className="mt-5 max-w-lg font-body text-body-lg leading-relaxed text-secondary-text text-pretty">
              A resume is a personal record. Resumate keeps it behind your account, out of the
              browser&apos;s reach, and always exportable.
            </p>

            <div className="mt-8 flex flex-col gap-5 border-t border-border-hairline pt-6">
              {PRINCIPLES.map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-hairline bg-pure-white text-primary-teal">
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-body text-[13px] font-semibold text-deep-evergreen">
                      {item.title}
                    </h3>
                    <p className="mt-1 font-body text-[12px] leading-relaxed text-secondary-text">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delayMs={100} className="lg:col-span-7">
            <motion.div
              initial={{ rotate: -0.6 }}
              whileInView={{ rotate: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-6 top-6 -z-10 h-full rounded-[28px] border border-border-hairline/80 bg-soft-mint/40"
              />
              <div className="overflow-hidden rounded-[24px] border border-border-hairline bg-pure-white shadow-paper">
                <div className="flex items-center justify-between gap-3 border-b border-border-hairline px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-soft-mint text-primary-teal">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <span className="block font-body text-[12.5px] font-semibold text-deep-evergreen">
                        Workspace protection
                      </span>
                      <span className="block font-mono text-[9.5px] uppercase tracking-wider text-secondary-text">
                        Alex Morgan · Personal account
                      </span>
                    </div>
                  </div>
                  <span className="rounded-full bg-soft-mint px-2.5 py-1 font-body text-[10.5px] text-on-soft-mint">
                    Active
                  </span>
                </div>

                <dl className="divide-y divide-border-hairline">
                  {AUDIT.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6"
                    >
                      <dt className="font-body text-[12px] text-secondary-text">{row.label}</dt>
                      <dd className="font-mono text-[11px] text-deep-evergreen">{row.value}</dd>
                    </div>
                  ))}
                </dl>

                <div className="border-t border-border-hairline bg-warm-off-white/60 px-5 py-4 sm:px-6">
                  <p className="font-body text-[11.5px] leading-relaxed text-secondary-text">
                    Browser requests read the resume through the authenticated session. The access
                    and refresh tokens are never exposed to JavaScript or stored in local storage.
                  </p>
                </div>
              </div>
            </motion.div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
