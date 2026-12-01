import React, { useMemo, useState } from 'react';
import type { ResumeDocument } from '../../model/document';
import { getValidatedDocument } from '../../model/validation';
import type { PreviewMode } from './types';
import { PreviewToolbar } from './PreviewToolbar';
import { ResumePreview } from './ResumePreview';
import { LatexView } from './LatexView';

export interface PreviewPanelProps {
  document: ResumeDocument;
  initialMode?: PreviewMode;
  className?: string;
}

export const PreviewPanel: React.FC<PreviewPanelProps> = ({
  document,
  initialMode = 'preview',
  className = '',
}) => {
  const [mode, setMode] = useState<PreviewMode>(initialMode);
  const [zoom, setZoom] = useState<number>(0.80);
  const [copiedJson, setCopiedJson] = useState(false);
  const validatedDocument = useMemo(() => getValidatedDocument(document), [document]);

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
