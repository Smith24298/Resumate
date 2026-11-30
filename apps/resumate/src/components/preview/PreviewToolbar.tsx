import React from 'react';
import type { PreviewMode } from './types';
import {
  FileText,
  Code2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  Check,
} from 'lucide-react';

export interface PreviewToolbarProps {
  mode: PreviewMode;
  onModeChange: (mode: PreviewMode) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onCopyJson: () => void;
  copiedJson: boolean;
  jsonValid: boolean;
  className?: string;
}

export const PreviewToolbar: React.FC<PreviewToolbarProps> = ({
  mode,
  onModeChange,
  zoom,
  onZoomChange,
  onCopyJson,
  copiedJson,
  jsonValid,
  className = '',
}) => {
  const handleZoomOut = () => {
    onZoomChange(Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10));
  };

  const handleZoomIn = () => {
    onZoomChange(Math.min(1.5, Math.round((zoom + 0.1) * 10) / 10));
  };

  const handleResetZoom = () => {
    onZoomChange(1);
  };

  const zoomPercent = Math.round(zoom * 100);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white border border-slate-200 rounded-lg shadow-xs ${className}`}
      role="toolbar"
      aria-label="Resume preview toolbar"
    >
      {/* Left: View Mode Toggle (Preview vs LaTeX) */}
      <div className="flex items-center gap-2">
        <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200/80">
          <button
            type="button"
            onClick={() => onModeChange('preview')}
            aria-pressed={mode === 'preview'}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
              mode === 'preview'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange('latex')}
            aria-pressed={mode === 'latex'}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-all ${
              mode === 'latex'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>LaTeX</span>
          </button>
        </div>

      </div>

      {/* Right: Zoom controls and Copy JSON for AI */}
      <div className="flex items-center gap-2">
        {mode === 'preview' && (
          <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1 border border-slate-200/80">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 0.5}
              aria-label="Zoom out"
              className="p-1 text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed rounded"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              title="Reset to 100%"
              className="px-1.5 py-0.5 text-xs font-mono font-medium text-slate-700 hover:text-slate-900"
            >
              {zoomPercent}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 1.5}
              aria-label="Zoom in"
              className="p-1 text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed rounded"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              title="Reset zoom"
              aria-label="Reset zoom"
              className="p-1 text-slate-400 hover:text-slate-700 rounded ml-0.5 border-l border-slate-200"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Copy JSON for AI button in toolbar */}
        <button
          type="button"
          onClick={onCopyJson}
          disabled={!jsonValid}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            copiedJson
              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
          }`}
          title={
            jsonValid
              ? 'Copy validated resume JSON for prompt engineering'
              : 'Fix validation errors before copying JSON'
          }
        >
          {copiedJson ? (
            <Check className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          )}
          <span>{copiedJson ? 'Copied JSON!' : 'Copy JSON for AI'}</span>
        </button>
      </div>
    </div>
  );
};
