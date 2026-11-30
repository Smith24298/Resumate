import React from 'react';
import type { TemplateProps } from '../types';
import { MARGIN_CLASSES } from '../types';
import { RichTextRenderer } from '../RichTextRenderer';
import { getHeaderData, getNormalizedSections, resolveFontSizeClass } from '../../../model/normalize';

export const Modern: React.FC<TemplateProps> = ({ document, options }) => {
  const accent = options.accent || '#176F62';
  const marginClass = MARGIN_CLASSES[options.margin ?? 'normal'];
  const fontClass = resolveFontSizeClass(options.fontSize);

  const header = getHeaderData(document) ?? { fullName: '', links: [] };
  const sections = getNormalizedSections(document);

  const contactItems: React.ReactNode[] = [];
  if (header.location) contactItems.push(<span key="loc">{header.location}</span>);
  if (header.phone) {
    contactItems.push(
      <a key="phone" href={`tel:${header.phone}`} className="hover:underline">
        {header.phone}
      </a>
    );
  }
  if (header.email) {
    contactItems.push(
      <a key="email" href={`mailto:${header.email}`} className="hover:underline font-medium" style={{ color: accent }}>
        {header.email}
      </a>
    );
  }
  header.links.forEach((link, idx) => {
    contactItems.push(
      <a key={`link-${idx}`} href={link.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
        {link.label}
      </a>
    );
  });

  return (
    <article className={`w-full min-h-full bg-white text-slate-800 font-sans ${marginClass} ${fontClass}`}>
      {/* Modern Card Header */}
      <header className="rounded-lg p-5 mb-5 border border-slate-200/80 bg-slate-50/70" style={{ borderLeft: `4px solid ${accent}` }}>
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {header.fullName || 'Candidate Name'}
            </h1>
            {header.headline && (
              <p className="text-sm sm:text-base font-semibold mt-0.5" style={{ color: accent }}>
                {header.headline}
              </p>
            )}
          </div>
          {contactItems.length > 0 && (
            <div className="flex flex-wrap sm:justify-end items-center gap-x-2 text-xs text-slate-600">
              {contactItems.map((item, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span className="text-slate-300 select-none">•</span>}
                  {item}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Sections */}
      <div className="space-y-5">
        {sections.map((section) => (
          <section key={section.id} className="space-y-2.5">
            {/* Modern Section Header */}
            <div className="flex items-center gap-2 pb-1 border-b border-slate-200">
              <span className="w-2 h-4 rounded-full" style={{ backgroundColor: accent }} />
              <h2 className="text-xs uppercase font-bold tracking-wider text-slate-800">
                {section.title}
              </h2>
            </div>

            {/* Summary / Rich Content */}
            {section.body && (
              <div className="text-slate-600 pl-4">
                <RichTextRenderer content={section.body} />
              </div>
            )}

            {/* Sleek Timeline Layout for Entries */}
            {section.entries && section.entries.length > 0 && (
              <div className="space-y-3 pl-2 border-l-2 border-slate-100 ml-1">
                {section.entries.map((entry) => (
                  <div key={entry.id} className="relative pl-3 space-y-1">
                    <span
                      className="absolute -left-[19px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white ring-1 ring-slate-200"
                      style={{ backgroundColor: accent }}
                    />

                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="font-semibold text-slate-900">
                        {entry.title}
                      </span>
                      {entry.dateStr && (
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {entry.dateStr}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                      {entry.subtitle && (
                        <span className="font-medium" style={{ color: accent }}>
                          {entry.subtitle}
                        </span>
                      )}
                      {entry.subtitle && entry.location && <span>•</span>}
                      {entry.location && <span>{entry.location}</span>}
                    </div>

                    {entry.body && (
                      <div className="text-slate-600 mt-1">
                        <RichTextRenderer content={entry.body} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Bullet lists */}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc pl-6 space-y-1 text-slate-600 marker:text-primary-teal">
                {section.bullets.map((bullet, index) => (
                  <li key={`${section.id}-bullet-${index}`}>
                    <RichTextRenderer content={bullet} />
                  </li>
                ))}
              </ul>
            )}

            {/* Grouped Section with Modern Badges */}
            {section.groups && section.groups.length > 0 && (
              <div className="space-y-2 pl-4">
                {section.groups.map((group, gIdx) => (
                  <div key={group.id || gIdx} className="space-y-1">
                    <div className="text-xs font-semibold text-slate-800">
                      {group.label}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {group.values.map((val, valIdx) => (
                        <span
                          key={valIdx}
                          className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/80"
                        >
                          {val}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </article>
  );
};
