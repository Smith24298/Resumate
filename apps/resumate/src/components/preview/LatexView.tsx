import React, { useState, useMemo } from 'react';
import type { ResumeDocument } from '../../model/document';
import { generateLatex } from '../../model/latex';
import { getValidatedDocument } from '../../model/validation';
import { Copy, Check, Sparkles, Code2 } from 'lucide-react';

export interface LatexViewProps {
  document: ResumeDocument;
  className?: string;
}

export const LatexView: React.FC<LatexViewProps> = ({ document, className = '' }) => {
  const [copiedLatex, setCopiedLatex] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const latexCode = useMemo(() => {
    try {
      return generateLatex(document);
    } catch (err) {
      return `% Error generating LaTeX: ${err instanceof Error ? err.message : String(err)}`;
    }
  }, [document]);

  const validatedDocument = useMemo(() => getValidatedDocument(document), [document]);
  const jsonString = useMemo(
    () => (validatedDocument ? JSON.stringify(validatedDocument, null, 2) : ''),
    [validatedDocument],
  );

  const lines = useMemo(() => latexCode.split('\n'), [latexCode]);

  const copyToClipboard = async (text: string, type: 'latex' | 'json') => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textArea = window.document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        window.document.body.appendChild(textArea);
        textArea.select();
        window.document.execCommand('copy');
        textArea.remove();
      }

      if (type === 'latex') {
        setCopiedLatex(true);
        setTimeout(() => setCopiedLatex(false), 2000);
      } else {
        setCopiedJson(true);
        setTimeout(() => setCopiedJson(false), 2000);
      }
    } catch {
      // Clipboard write failed
    }
  };

  return (
    <div className={`flex flex-col h-full rounded-lg border border-slate-800 bg-slate-950 text-slate-100 shadow-xl overflow-hidden font-mono text-xs ${className}`}>
      {/* Code Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900 border-b border-slate-800 select-none">
        <div className="flex items-center gap-2 text-slate-300">
          <Code2 className="w-4 h-4 text-emerald-400" />
          <span className="font-semibold text-slate-200">resume.tex</span>
          <span className="text-[11px] text-slate-500">({lines.length} lines)</span>
          <span
            className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-sans font-medium uppercase tracking-wide text-slate-400"
            title="Generated from the structured resume JSON. Editing is disabled."
          >
            Read-only
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Copy LaTeX button */}
          <button
            type="button"
            onClick={() => copyToClipboard(latexCode, 'latex')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-sans font-medium transition-colors ${
              copiedLatex
                ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
            }`}
            title="Copy LaTeX source"
          >
            {copiedLatex ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLatex ? 'Copied LaTeX!' : 'Copy LaTeX'}</span>
          </button>

          {/* Copy JSON for AI button */}
          <button
            type="button"
            onClick={() => copyToClipboard(jsonString, 'json')}
            disabled={!validatedDocument}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-sans font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              copiedJson
                ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                : 'bg-emerald-950/80 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-800/80'
            }`}
            title={
              validatedDocument
                ? 'Copy validated JSON representation for AI prompt context'
                : 'Fix validation errors before copying JSON'
            }
          >
            {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5 text-emerald-400" />}
            <span>{copiedJson ? 'Copied JSON!' : 'Copy JSON for AI'}</span>
          </button>
        </div>
      </div>

      {/* Code Display with Line Numbers */}
      <div
        className="relative flex-1 overflow-auto p-4 leading-5 selection:bg-emerald-800 selection:text-white"
        aria-readonly="true"
      >
        <div className="flex min-w-max">
          {/* Line Numbers Column */}
          <div className="select-none pr-4 text-right text-slate-600 font-mono text-[11px]">
            {lines.map((_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>

          {/* Code Content Column */}
          <pre className="flex-1 font-mono text-xs text-slate-200 whitespace-pre">
            {latexCode}
          </pre>
        </div>
      </div>
    </div>
  );
};
