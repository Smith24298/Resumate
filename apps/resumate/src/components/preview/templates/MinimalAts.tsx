import React from 'react';
import type { TemplateProps } from '../types';
import { MARGIN_CLASSES } from '../types';
import { RichTextRenderer } from '../RichTextRenderer';
import { getHeaderData, getNormalizedSections, resolveFontSizeClass } from '../../../model/normalize';

/**
 * Minimal ATS: a single-column, restrained layout with conventional headings and
 * no decorative elements that could confuse resume parsers.
 */
export const MinimalAts: React.FC<TemplateProps> = ({ document, options }) => {
  const marginClass = MARGIN_CLASSES[options.margin ?? 'normal'];
  const fontClass = resolveFontSizeClass(options.fontSize);

  const header = getHeaderData(document) ?? { fullName: '', links: [] };
  const sections = getNormalizedSections(document);

  const contactItems: React.ReactNode[] = [];
  if (header.email) contactItems.push(<span key="email">{header.email}</span>);
  if (header.phone) contactItems.push(<span key="phone">{header.phone}</span>);
  if (header.location) contactItems.push(<span key="loc">{header.location}</span>);
  header.links.forEach((link, idx) => {
    contactItems.push(
      <a key={`link-${idx}`} href={link.url} target="_blank" rel="noopener noreferrer">
        {link.label}
      </a>
    );
  });

  return (
    <article className={`w-full min-h-full bg-white text-slate-900 font-sans ${marginClass} ${fontClass}`}>
      <header className="pb-3 mb-4 border-b border-slate-300">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {header.fullName || 'Candidate Name'}
        </h1>
        {header.headline && <p className="text-sm font-medium mt-0.5">{header.headline}</p>}
        {contactItems.length > 0 && (
          <p className="flex flex-wrap gap-x-2 text-xs text-slate-700 mt-1.5">
            {contactItems.map((item, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span aria-hidden="true">|</span>}
                {item}
              </React.Fragment>
            ))}
          </p>
        )}
      </header>

      <div className="space-y-4">
        {sections.map((section) => (
          <section key={section.id} className="space-y-1.5">
            <h2 className="text-xs uppercase font-bold tracking-wider text-slate-900 border-b border-slate-300 pb-0.5">
              {section.title}
            </h2>

            {section.body && (
              <div className="text-slate-800">
                <RichTextRenderer content={section.body} />
              </div>
            )}

            {section.entries && section.entries.length > 0 && (
              <div className="space-y-2.5">
                {section.entries.map((entry) => (
                  <div key={entry.id} className="space-y-0.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="font-semibold text-slate-900">{entry.title}</span>
                      {entry.dateStr && <span className="text-xs text-slate-600">{entry.dateStr}</span>}
                    </div>
                    {(entry.subtitle || entry.location) && (
                      <div className="flex flex-wrap gap-x-2 text-xs text-slate-700 italic">
                        {entry.subtitle && <span>{entry.subtitle}</span>}
                        {entry.location && <span className="not-italic">{entry.location}</span>}
                      </div>
                    )}
                    {entry.body && (
                      <div className="text-slate-800">
                        <RichTextRenderer content={entry.body} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc pl-5 space-y-0.5 text-slate-800">
                {section.bullets.map((bullet, index) => (
                  <li key={`${section.id}-bullet-${index}`}>
                    <RichTextRenderer content={bullet} />
                  </li>
                ))}
              </ul>
            )}

            {section.groups && section.groups.length > 0 && (
              <div className="space-y-0.5">
                {section.groups.map((group, gIdx) => {
                  const values = group.values.join(', ');
                  if (!values) return null;
                  return (
                    <p key={group.id || gIdx} className="text-xs text-slate-800">
                      <strong className="font-semibold">{group.label}:</strong> {values}
                    </p>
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
