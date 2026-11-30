import React from 'react';
import type { TemplateProps } from '../types';
import { MARGIN_CLASSES } from '../types';
import { RichTextRenderer } from '../RichTextRenderer';
import { getHeaderData, getNormalizedSections, resolveFontSizeClass } from '../../../model/normalize';

export const Classic: React.FC<TemplateProps> = ({ document, options }) => {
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
      <a key="email" href={`mailto:${header.email}`} className="hover:underline" style={{ color: accent }}>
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
    <article className={`w-full min-h-full bg-white text-slate-800 font-serif ${marginClass} ${fontClass}`}>
      {/* Traditional Centered Header */}
      <header className="text-center pb-4 mb-4 border-b border-slate-200">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 uppercase">
          {header.fullName || 'Candidate Name'}
        </h1>
        {header.headline && (
          <p className="text-sm sm:text-base font-medium mt-1 font-sans" style={{ color: accent }}>
            {header.headline}
          </p>
        )}
        {contactItems.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-x-2 text-xs text-slate-600 mt-2 font-sans">
            {contactItems.map((item, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span className="text-slate-400 select-none">•</span>}
                {item}
              </React.Fragment>
            ))}
          </div>
        )}
      </header>

      {/* Sections */}
      <div className="space-y-4">
        {sections.map((section) => (
          <section key={section.id} className="space-y-2">
            {/* Section Header with Divider */}
            <div className="border-b pb-1" style={{ borderColor: accent }}>
              <h2
                className="text-xs uppercase font-bold tracking-wider font-sans"
                style={{ color: accent }}
              >
                {section.title}
              </h2>
            </div>

            {/* Rich Text / Summary */}
            {section.body && (
              <div className="text-slate-700">
                <RichTextRenderer content={section.body} />
              </div>
            )}

            {/* Entries */}
            {section.entries && section.entries.length > 0 && (
              <div className="space-y-3">
                {section.entries.map((entry) => (
                  <div key={entry.id} className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="font-bold text-slate-900 font-sans">
                        {entry.title}
                      </span>
                      {entry.dateStr && (
                        <span className="text-xs text-slate-500 font-sans">
                          {entry.dateStr}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs text-slate-600 italic">
                      {entry.subtitle && <span>{entry.subtitle}</span>}
                      {entry.location && <span className="not-italic text-slate-500">{entry.location}</span>}
                    </div>

                    {entry.body && (
                      <div className="text-slate-700 mt-1">
                        <RichTextRenderer content={entry.body} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Bullet lists */}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 text-slate-700 font-sans">
                {section.bullets.map((bullet, index) => (
                  <li key={`${section.id}-bullet-${index}`}>
                    <RichTextRenderer content={bullet} />
                  </li>
                ))}
              </ul>
            )}

            {/* Grouped items (e.g. Skills) */}
            {section.groups && section.groups.length > 0 && (
              <div className="space-y-1 font-sans">
                {section.groups.map((group, gIdx) => {
                  const valuesStr = group.values.join(', ');
                  if (!valuesStr) return null;
                  return (
                    <div key={group.id || gIdx} className="text-xs text-slate-700">
                      <strong className="font-semibold text-slate-900">{group.label}: </strong>
                      <span>{valuesStr}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </article>
  );
};
