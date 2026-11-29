import type { ReactNode } from 'react'

import { Hero } from '../../components/Hero'
import { Navbar } from '../../components/Navbar'
import { ProblemSolution } from '../../components/ProblemSolution'
import { useFadeIn } from '../../hooks/useFadeIn'
import { Features } from '../../components/Landing/Features'
import { FinalCTA } from '../../components/Landing/FinalCTA'
import { Footer } from '../../components/Landing/Footer'
import { HowItWorks } from '../../components/Landing/HowItWorks'
import { SocialProof } from '../../components/Landing/SocialProof'
import { WhoItsFor } from '../../components/WhoItsFor'

interface FadeSectionProps {
  children: ReactNode
  delay?: number
}

function FadeSection({ children, delay = 0 }: FadeSectionProps) {
  const { ref, visible } = useFadeIn(0.1)

  return (
    <div
      ref={ref}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(24px)',
        transition: `opacity 0.65s cubic-bezier(0.16,1,0.3,1) ${delay}ms, transform 0.65s cubic-bezier(0.16,1,0.3,1) ${delay}ms`,
        willChange: 'opacity, transform',
      }}
    >
      {children}
    </div>
  )
}

export function LandingPage() {
  return (
    <div className="rm-page rm-noise-bg">
      <a className="rm-skip" href="#main-content">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content">
        <Hero />
        <FadeSection>
          <ProblemSolution />
        </FadeSection>
        <FadeSection delay={40}>
          <Features />
        </FadeSection>
        <FadeSection delay={40}>
          <HowItWorks />
        </FadeSection>
        <FadeSection delay={40}>
          <WhoItsFor />
        </FadeSection>
        <FadeSection delay={40}>
          <SocialProof />
        </FadeSection>
        <FadeSection delay={40}>
          <FinalCTA />
        </FadeSection>
      </main>
      <Footer />
    </div>
  )
}
