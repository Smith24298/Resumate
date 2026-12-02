import { useState, useMemo } from 'react';
import { FileText, Braces, Check, Sparkles } from 'lucide-react';
import { useDocumentStore } from '../../store/documentStore';
import { HeaderForm } from '../forms/HeaderForm';
import { RichTextForm } from '../forms/RichTextForm';
import { EntriesForm } from '../forms/EntriesForm';
import { BulletsForm } from '../forms/BulletsForm';
import { GroupedForm } from '../forms/GroupedForm';
import { SectionJsonEditor } from '../editor/SectionJsonEditor';
import { getValidatedSection } from '../../model/validation';
import type {
  Section,
  HeaderData,
  RichTextData,
  EntriesData,
  BulletsData,
  GroupedData,
} from '../../model/schema';
import { cn } from '../../lib/cn';

type FormView = 'form' | 'json';

function SectionJsonButton({ section }: { section: Section }) {
  const [copied, setCopied] = useState(false);
  const validatedSection = useMemo(() => getValidatedSection(section), [section]);

  const handleCopy = async () => {
    if (!validatedSection) return;
    const json = JSON.stringify(validatedSection, null, 2);
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(json);
      } else {
        const ta = document.createElement('textarea');
        ta.value = json;
        ta.style.position = 'fixed';
        ta.style.left = '-999999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // silent
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!validatedSection}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
        copied
          ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
          : 'bg-pure-white text-secondary-text border-border-hairline hover:text-primary-teal hover:border-primary-teal/50',
      )}
      aria-label="Copy section JSON for AI"
      title={
        validatedSection
          ? 'Copy validated section JSON for AI prompting'
          : 'Fix section validation errors before copying JSON'
      }
    >
      {copied ? <Check className="w-3 h-3" /> : <Sparkles className="w-3 h-3 text-amber-accent" />}
      {copied ? 'Copied JSON!' : 'Copy JSON'}
    </button>
  );
}

function SectionFormContent({
  section,
  updateSection,
}: {
  section: Section;
  updateSection: (id: string, updater: (s: Section) => Section) => void;
}) {
  if (section.shape === 'header') {
    return (
      <HeaderForm
        section={section as Section & { data: HeaderData }}
        onChange={(data) =>
          updateSection(section.id, (s) => ({ ...s, data } as Section))
        }
      />
    );
  }

  if (section.shape === 'richtext') {
    return (
      <RichTextForm
        section={section as Section & { data: RichTextData }}
        onChange={(data) =>
          updateSection(section.id, (s) => ({ ...s, data } as Section))
        }
      />
    );
  }

  if (section.shape === 'entries') {
    return (
      <EntriesForm
        section={section as Section & { data: EntriesData }}
        onChange={(data) =>
          updateSection(section.id, (s) => ({ ...s, data } as Section))
        }
      />
    );
  }

  if (section.shape === 'bullets') {
    return (
      <BulletsForm
        section={section as Section & { data: BulletsData }}
        onChange={(data) =>
          updateSection(section.id, (s) => ({ ...s, data } as Section))
        }
      />
    );
  }

  if (section.shape === 'grouped') {
    return (
      <GroupedForm
        section={section as Section & { data: GroupedData }}
        onChange={(data) =>
          updateSection(section.id, (s) => ({ ...s, data } as Section))
        }
      />
    );
  }

  return (
    <p className="text-sm text-secondary-text italic">Unknown section shape: {(section as Section).shape}</p>
  );
}

export function SectionFormPanel() {
  const { doc, selectedSectionId, updateSection, replaceSection } = useDocumentStore();
  const [view, setView] = useState<FormView>('form');

  const section = doc?.sections.find((s) => s.id === selectedSectionId);

  const handleApplyJson = useMemo(
    () => (next: Section) => (section ? replaceSection(section.id, next) : { ok: false as const, error: 'No section selected.' }),
    [replaceSection, section],
  );

  if (!section) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center px-6 py-10 bg-warm-off-white">
        <div className="w-12 h-12 rounded-full bg-soft-mint flex items-center justify-center mb-4">
          <FileText className="w-6 h-6 text-primary-teal" />
        </div>
        <p className="font-headline text-title-md text-deep-evergreen mb-1">No section selected</p>
        <p className="text-sm text-secondary-text">
          Pick a section from the navigator or add a new one.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-warm-off-white overflow-hidden">
      {/* Panel header */}
      <div className="px-4 py-2.5 border-b border-border-hairline bg-pure-white shrink-0 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-headline text-label-lg text-deep-evergreen truncate">{section.title}</h2>
          <p className="text-[10px] text-secondary-text uppercase tracking-wide mt-0.5">{section.shape}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Copy JSON for AI */}
          <SectionJsonButton section={section} />

          {/* View toggle: Form / JSON */}
          <div
            className="inline-flex p-0.5 bg-warm-off-white border border-border-hairline rounded-lg"
            role="group"
            aria-label="Section editing mode"
          >
            <button
              type="button"
              onClick={() => setView('form')}
              aria-pressed={view === 'form'}
              aria-label="Form editing mode"
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                view === 'form'
                  ? 'bg-pure-white text-deep-evergreen shadow-xs'
                  : 'text-secondary-text hover:text-main-text',
              )}
            >
              <FileText className="w-3 h-3" />
              <span>Form</span>
            </button>
            <button
              type="button"
              onClick={() => setView('json')}
              aria-pressed={view === 'json'}
              aria-label="JSON editing mode"
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal',
                view === 'json'
                  ? 'bg-pure-white text-deep-evergreen shadow-xs'
                  : 'text-secondary-text hover:text-main-text',
              )}
            >
              <Braces className="w-3 h-3" />
              <span>JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Panel body. Both editors stay mounted so switching modes preserves the
          latest canonical edits and any unsaved JSON draft. */}
      <div
        className={cn(
          'min-h-0 flex-1',
          view === 'form' ? 'overflow-y-auto' : 'overflow-hidden p-3',
        )}
      >
        <div className="p-4" hidden={view !== 'form'}>
          <SectionFormContent section={section} updateSection={updateSection} />
        </div>
        <div className="h-full" hidden={view !== 'json'}>
          <SectionJsonEditor section={section} onApply={handleApplyJson} />
        </div>
      </div>
    </div>
  );
}
