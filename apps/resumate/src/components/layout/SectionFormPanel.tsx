import { useState, useMemo } from 'react';
import { FileText, Code2, Copy, Check, Sparkles } from 'lucide-react';
import { useDocumentStore } from '../../store/documentStore';
import { HeaderForm } from '../forms/HeaderForm';
import { RichTextForm } from '../forms/RichTextForm';
import { EntriesForm } from '../forms/EntriesForm';
import { BulletsForm } from '../forms/BulletsForm';
import { GroupedForm } from '../forms/GroupedForm';
import { generateSectionLatex } from '../../model/latex';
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

type FormView = 'form' | 'code';

function SectionLatexView({ section }: { section: Section }) {
  const [copied, setCopied] = useState(false);

  const latex = useMemo(() => {
    try {
      return generateSectionLatex(section);
    } catch (err) {
      return `% Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }, [section]);

  const lines = latex.split('\n');

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(latex);
      } else {
        const ta = document.createElement('textarea');
        ta.value = latex;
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
    <div className="flex flex-col h-full rounded-lg border border-slate-700 bg-slate-950 text-slate-100 font-mono text-xs overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-900 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2 text-slate-300">
          <Code2 className="w-3.5 h-3.5 text-fresh-mint" />
          <span className="font-semibold">{section.title}.tex</span>
          <span className="text-[10px] text-slate-500">({lines.length} lines)</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-sans font-medium transition-colors',
            copied
              ? 'bg-emerald-700/40 text-emerald-300 border border-emerald-500/40'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700',
          )}
          aria-label="Copy section LaTeX"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <div className="flex-1 overflow-auto p-3 leading-5 selection:bg-emerald-800">
        <div className="flex min-w-max">
          <div className="select-none pr-3 text-right text-slate-600 font-mono text-[10px] min-w-[2rem]">
            {lines.map((_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
          <pre className="flex-1 font-mono text-[11px] text-slate-200 whitespace-pre">{latex}</pre>
        </div>
      </div>
    </div>
  );
}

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
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors disabled:cursor-not-allowed disabled:opacity-40',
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
  const { doc, selectedSectionId, updateSection } = useDocumentStore();
  const [view, setView] = useState<FormView>('form');

  const section = doc?.sections.find((s) => s.id === selectedSectionId);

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

          {/* View toggle: Form / LaTeX */}
          <div className="inline-flex p-0.5 bg-warm-off-white border border-border-hairline rounded-lg">
            <button
              type="button"
              onClick={() => setView('form')}
              aria-pressed={view === 'form'}
              aria-label="Edit form view"
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all',
                view === 'form'
                  ? 'bg-pure-white text-deep-evergreen shadow-xs'
                  : 'text-secondary-text hover:text-main-text',
              )}
            >
              <FileText className="w-3 h-3" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setView('code')}
              aria-pressed={view === 'code'}
              aria-label="LaTeX code view"
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all',
                view === 'code'
                  ? 'bg-pure-white text-deep-evergreen shadow-xs'
                  : 'text-secondary-text hover:text-main-text',
              )}
            >
              <Code2 className="w-3 h-3" />
              <span>LaTeX</span>
            </button>
          </div>
        </div>
      </div>

      {/* Panel body */}
      <div className="flex-1 overflow-y-auto">
        {view === 'form' ? (
          <div className="p-4">
            <SectionFormContent section={section} updateSection={updateSection} />
          </div>
        ) : (
          <div className="p-4 h-full min-h-[400px]">
            <SectionLatexView section={section} />
          </div>
        )}
      </div>
    </div>
  );
}
