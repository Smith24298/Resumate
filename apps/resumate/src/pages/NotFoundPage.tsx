import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { BrandMark } from '../components/BrandMark'
import { PATHS } from '../lib/routes'

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-warm-off-white px-4 text-center">
      <BrandMark size={36} />
      <h1 className="mt-5 font-headline text-2xl text-deep-evergreen">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-secondary-text">
        That address does not point to a Resumate page.
      </p>
      <Link
        to={PATHS.dashboard}
        className="mt-6 inline-flex items-center gap-2 rounded-md bg-primary-teal px-4 py-2 text-sm font-semibold text-on-primary-teal hover:bg-secondary-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>
    </main>
  )
}
