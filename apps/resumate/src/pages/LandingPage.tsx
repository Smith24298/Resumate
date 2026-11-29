import { useEffect } from 'react'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { CollaborateSection } from '../components/landing/CollaborateSection'
import { CreateSection } from '../components/landing/CreateSection'
import { FinalCtaSection } from '../components/landing/FinalCtaSection'
import { HeroSection } from '../components/landing/HeroSection'
import { IdentitySection } from '../components/landing/IdentitySection'
import { ImproveSection } from '../components/landing/ImproveSection'
import { UnderstandSection } from '../components/landing/UnderstandSection'

export function LandingPage() {
  useEffect(() => {
    document.title = 'Resumate — Your professional story deserves better tools'
  }, [])

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <SiteHeader />
      <main className="flex-1">
        <HeroSection />
        <CreateSection />
        <UnderstandSection />
        <ImproveSection />
        <CollaborateSection />
        <IdentitySection />
        <FinalCtaSection />
      </main>
      <SiteFooter />
    </div>
  )
}
