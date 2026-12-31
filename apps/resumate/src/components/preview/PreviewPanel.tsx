import React, { useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import type { ResumeDocument } from '../../model/document';
import { getValidatedDocument, validateDocument } from '../../model/validation';
import type { PreviewMode } from './types';
import { PreviewToolbar } from './PreviewToolbar';
import { ResumePreview } from './ResumePreview';
import { LatexView } from './LatexView';

export interface PreviewPanelProps {
  document: ResumeDocument;
  initialMode?: PreviewMode;
  className?: string;
  /** Section ids the user has touched; errors surface for these only. */
  touchedSectionIds?: string[];
  /** When true, every field-level error is shown. Defaults to true so a
   *  standalone preview always reports validation problems. */
  showAllErrors?: boolean;
}

export const PreviewPanel: React.FC<PreviewPanelProps> = ({
  document,
  initialMode = 'preview',
  className = '',
  touchedSectionIds,
  showAllErrors = true,
}) => {
  const [mode, setMode] = useState<PreviewMode>(initialMode);
  const [zoom, setZoom] = useState<number>(0.80);
  const [copiedJson, setCopiedJson] = useState(false);
  const validatedDocument = useMemo(() => getValidatedDocument(document), [document]);
  const allValidationErrors = useMemo(() => validateDocument(document), [document]);
  const touched = new Set(touchedSectionIds ?? []);
  const validationErrors = showAllErrors
    ? allValidationErrors
    : Object.fromEntries(
        Object.entries(allValidationErrors).filter(([sectionId]) => touched.has(sectionId)),
      );
  const hasValidationErrors = Object.keys(validationErrors).length > 0;

  const handleCopyJson = async () => {
    if (!validatedDocument) return;
    try {
      const json = JSON.stringify(validatedDocument, null, 2);
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(json);
      } else {
        const textArea = window.document.createElement('textarea');
        textArea.value = json;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        window.document.body.appendChild(textArea);
        textArea.select();
        window.document.execCommand('copy');
        textArea.remove();
      }
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Failed to copy
    }
  };

  return (
    <div className={`flex flex-col h-full bg-slate-100/70 border border-slate-200/80 rounded-xl overflow-hidden ${className}`}>
      {/* Top Toolbar */}
      <div className="p-3 border-b border-slate-200 bg-white/80 backdrop-blur-xs">
        <PreviewToolbar
          mode={mode}
          onModeChange={setMode}
          zoom={zoom}
          onZoomChange={setZoom}
          onCopyJson={handleCopyJson}
          copiedJson={copiedJson}
          jsonValid={Boolean(validatedDocument)}
        />
      </div>

      {/* Main View Area */}
      <div className="flex-1 overflow-auto p-4 md:p-8 flex justify-center items-start">
        {hasValidationErrors && (
          <div className="w-full max-w-2xl mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Cannot export — fix the validation errors below</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {Object.entries(validationErrors).map(([sectionId, fields]) => (
                    <li key={sectionId}>
                      <span className="font-semibold">{sectionId}:</span>{' '}
                      {Object.values(fields).join(', ')}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
        {mode === 'preview' ? (
          <div className="py-2 flex justify-center w-full max-w-2xl">
            <ResumePreview document={document} zoom={zoom} />
          </div>
        ) : (
          <div className="w-full max-w-4xl h-full min-h-[500px]">
            <LatexView document={document} className="h-full min-h-[500px]" />
          </div>
        )}
      </div>
    </div>
  );
};
