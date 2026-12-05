import { useEffect } from 'react'
import { MotionConfig } from 'motion/react'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { CreateSection } from '../components/landing/CreateSection'
import { FinalCtaSection } from '../components/landing/FinalCtaSection'
import { HeroSection } from '../components/landing/HeroSection'
import { ImproveSection } from '../components/landing/ImproveSection'
import { ManageSection } from '../components/landing/ManageSection'
import { TrustSection } from '../components/landing/TrustSection'
import { UnderstandSection } from '../components/landing/UnderstandSection'

export function LandingPage() {
  useEffect(() => {
    document.title = 'Resumate — A calmer workspace for your professional documents'
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col overflow-x-clip">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-deep-evergreen focus:px-4 focus:py-2 focus:font-body focus:text-label-lg focus:text-on-deep-evergreen focus:outline-none focus:ring-2 focus:ring-primary-teal"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          <HeroSection />
          <CreateSection />
          <UnderstandSection />
          <ImproveSection />
          <ManageSection />
          <TrustSection />
          <FinalCtaSection />
        </main>
        <SiteFooter />
      </div>
    </MotionConfig>
  )
}
