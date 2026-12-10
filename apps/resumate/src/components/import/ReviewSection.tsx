import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { ReviewEntry, ReviewField, ReviewSection } from '../../types/resumeImport'
import { countWarnings } from './importHelpers'
import { PersonalInfoReview } from './PersonalInfoReview'
import { ExperienceReview } from './ExperienceReview'
import { EducationReview } from './EducationReview'
import { ProjectsReview } from './ProjectsReview'
import { SkillsReview } from './SkillsReview'
import { AdditionalInfoReview } from './AdditionalInfoReview'
import { GenericEntryReview } from './GenericEntryReview'

interface EntryReviewProps {
  entry: ReviewEntry
  disabled: boolean
  onFieldChange: (fieldId: string, value: ReviewField['value']) => void
  onFieldSelect: (fieldId: string, selected: boolean) => void
  onEntrySelect: (entryId: string, selected: boolean) => void
}

interface ReviewSectionProps {
  section: ReviewSection
  disabled: boolean
  onSectionSelect: (selected: boolean) => void
  onFieldChange: (fieldId: string, value: ReviewField['value']) => void
  onFieldSelect: (fieldId: string, selected: boolean) => void
  onEntrySelect: (entryId: string, selected: boolean) => void
}

const SECTION_COMPONENTS: Record<string, React.FC<EntryReviewProps>> = {
  personal_info: PersonalInfoReview,
  work_experience: ExperienceReview,
  education: EducationReview,
  projects: ProjectsReview,
  skills: SkillsReview,
  additional_info: AdditionalInfoReview,
}

function SectionComponentFor(key: string): React.FC<EntryReviewProps> {
  return SECTION_COMPONENTS[key] ?? GenericEntryReview
}

export function ReviewSection({
  section,
  disabled,
  onSectionSelect,
  onFieldChange,
  onFieldSelect,
  onEntrySelect,
}: ReviewSectionProps) {
  const [expanded, setExpanded] = useState(true)
  const warningCount = countWarnings([section])
  const SectionComp = SectionComponentFor(section.key)

  const entryCount = section.entries.length
  const selectedEntryCount = section.entries.filter((e) => e.selected).length

  return (
    <section className="rounded-xl border border-border-hairline bg-pure-white shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        aria-label={`Toggle ${section.label} section`}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4 text-left transition-colors hover:bg-warm-off-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <input
            type="checkbox"
            checked={section.selected}
            onChange={(e) => onSectionSelect(e.target.checked)}
            className="shrink-0 rounded border-border-hairline text-primary-teal focus:ring-primary-teal"
            disabled={disabled}
            aria-label={`Include ${section.label} section`}
          />
          <div className="flex items-center gap-1">
            {expanded ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-secondary-text" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-secondary-text" />
            )}
            <h3 className="font-semibold text-deep-evergreen truncate">
              {section.label}
            </h3>
            {section.confidence != null && (
              <span className="text-[10px] text-secondary-text">
                ({Math.round(section.confidence * 100)}%)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-secondary-text shrink-0">
            <span>
              {selectedEntryCount} of {entryCount} item{entryCount !== 1 ? 's' : ''}
            </span>
            {warningCount > 0 && (
              <span className="flex items-center gap-1 text-amber-700">
                <span className="h-3 w-3" aria-hidden="true">⚠</span>
                {warningCount} note{warningCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-end gap-2 shrink-0">
          {section.warnings.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
              {section.warnings[0].message}
            </span>
          )}
        </div>
      </button>

      {expanded && (
        <div className="divide-y divide-border-hairline" data-testid="review-section-entries">
          {section.entries.length === 0 && (
            <div className="px-4 py-4 text-center text-sm text-secondary-text">
              No items extracted for this section.
            </div>
          )}
          {section.entries.map((entry) => (
            <div key={entry.id} className="px-4 py-3 sm:px-6 sm:py-4">
              <SectionComp
                entry={entry}
                disabled={disabled || !section.selected || !entry.selected}
                onFieldChange={(fieldId, value) => onFieldChange(fieldId, value)}
                onFieldSelect={(fieldId, selected) => onFieldSelect(fieldId, selected)}
                onEntrySelect={(entryId, selected) => onEntrySelect(entryId, selected)}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
