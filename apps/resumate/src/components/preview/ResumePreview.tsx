
import React, { useRef, useEffect, useState, useMemo } from 'react';
import type { ResumeDocument } from '../../model/document';
import { A4_WIDTH_PX, A4_HEIGHT_PX } from './types';
import { renderTemplate } from './templates/registry';

export interface ResumePreviewProps {
  document: ResumeDocument;
  zoom?: number;
  className?: string;
  showDraftBadge?: boolean;
}

export const ResumePreview: React.FC<ResumePreviewProps> = ({
  document,
  zoom = 1,
  className = '',
  showDraftBadge = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [contentHeight, setContentHeight] = useState(A4_HEIGHT_PX);
  const [availableSize, setAvailableSize] = useState({
    width: 0,
    height: 0,
  });

  useEffect(() => {
    const canvas = containerRef.current;
    const wrapper = wrapperRef.current;
    const viewport = wrapper?.parentElement;

    if (!canvas || !viewport) return;

    const updateMeasurements = () => {
      setContentHeight(canvas.scrollHeight);
      setAvailableSize({
        width: viewport.clientWidth,
        height: viewport.clientHeight,
      });
    };

    const observer = new ResizeObserver(updateMeasurements);

    observer.observe(canvas);
    observer.observe(viewport);

    updateMeasurements();

    return () => observer.disconnect();
  }, [document]);

  // Calculate the scale using BOTH available width and height.
  const fitZoom = useMemo(() => {
    const { width, height } = availableSize;

    if (width <= 0 || height <= 0) return zoom;

    const widthScale = width / A4_WIDTH_PX;
    const heightScale = height / contentHeight;

    return Math.min(zoom, widthScale, heightScale);
  }, [zoom, availableSize, contentHeight]);

  const scaledWidth = A4_WIDTH_PX * fitZoom;
  const scaledHeight = contentHeight * fitZoom;

  const numPageBreaks = Math.floor(contentHeight / A4_HEIGHT_PX);

  const pageBreakIndices = Array.from(
    { length: numPageBreaks },
    (_, i) => i + 1,
  );

  const templateId = (document.template?.id || 'classic').toLowerCase();
  const options = document.template.options;

  return (
    <div
      ref={wrapperRef}
      className={`relative mx-auto transition-[width,height] duration-150 ease-out ${className}`}
      style={{
        width: `${scaledWidth}px`,
        height: `${scaledHeight}px`,
        flexShrink: 0,
      }}
    >
      {/* A4 Paper Canvas */}
      <div
        ref={containerRef}
        id="resume-a4-canvas"
        className="absolute left-0 top-0 relative bg-white text-slate-900 shadow-2xl select-text print:shadow-none print:m-0"
        style={{
          width: `${A4_WIDTH_PX}px`,
          minHeight: `${A4_HEIGHT_PX}px`,
          transform: `scale(${fitZoom})`,
          transformOrigin: 'top left',
        }}
      >
        {/* Draft Preview Badge */}
        {showDraftBadge && (
          <div
            className="absolute top-3 right-3 z-20 pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-800 text-[11px] font-mono font-medium shadow-xs print:hidden"
            aria-label="Draft preview indicator"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            Draft preview
          </div>
        )}

        {/* Page Break Indicators */}
        {pageBreakIndices.map((pageNumber) => (
          <div
            key={`page-break-${pageNumber}`}
            className="absolute left-0 right-0 pointer-events-none z-10 flex items-center print:hidden"
            style={{ top: `${pageNumber * A4_HEIGHT_PX}px` }}
          >
            <div className="w-full border-b-2 border-dashed border-rose-300/80 -mt-[1px]" />
            <span className="absolute right-4 -top-2.5 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-rose-50 text-rose-600 border border-rose-200 shadow-xs">
              Page {pageNumber + 1} break
            </span>
          </div>
        ))}

        {/* Resume Template */}
        {renderTemplate(templateId, { document, options })}
      </div>
    </div>
  );
};
