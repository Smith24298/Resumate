import { useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import { useRepository } from '../../data/repositoryContextCore'
import { useInView } from '../../hooks/useInView'
import type { ResumeDocument } from '../../model/schema'
import { ResumePreview } from '../preview/ResumePreview'

export function ResumeThumbnail({ id }: { id: string }) {
  const { repository } = useRepository()
  const { ref, inView } = useInView<HTMLDivElement>()
  const [document, setDocument] = useState<ResumeDocument | null>(null)

  useEffect(() => {
    if (!inView || document) return
    let active = true
    void repository.get(id).then((result) => {
      if (active) setDocument(result)
    })
    return () => {
      active = false
    }
  }, [id, inView, document, repository])

  return (
    <div
      ref={ref}
      className="relative h-40 overflow-hidden rounded-md border border-border-hairline bg-warm-off-white"
      aria-hidden="true"
    >
      {document ? (
        <div className="flex h-full justify-center overflow-hidden">
          <div
            className="pointer-events-none origin-top select-none"
            style={{ transform: 'scale(0.26)', height: '430px' }}
          >
            <ResumePreview document={document} zoom={1} showDraftBadge={false} />
          </div>
        </div>
      ) : (
        <div className="flex h-full items-center justify-center text-secondary-text">
          <FileText className="h-6 w-6 opacity-40" />
        </div>
      )}
    </div>
  )
}
