import { cn } from '../../lib/cn'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-border-hairline/70', className)} />
}

export function ResumeCardSkeleton() {
  return (
    <div className="rounded-lg border border-border-hairline bg-pure-white p-3" aria-hidden="true">
      <Skeleton className="h-40 w-full rounded-md" />
      <Skeleton className="mt-4 h-4 w-2/3" />
      <Skeleton className="mt-2 h-3 w-1/2" />
      <Skeleton className="mt-4 h-5 w-24 rounded-full" />
    </div>
  )
}
