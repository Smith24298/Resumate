import React from 'react';
import type { TemplateProps } from '../types';
import { MARGIN_CLASSES } from '../types';
import { RichTextRenderer } from '../RichTextRenderer';
import { getHeaderData, getNormalizedSections, resolveFontSizeClass } from '../../../model/normalize';

/**
 * Technical / Student: structured headings with room for projects, skills, and
 * education. It uses the same normalized section model as every other template.
 */
export const Technical: React.FC<TemplateProps> = ({ document, options }) => {
  const accent = options.accent || '#176F62';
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
      <a
        key={`link-${idx}`}
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-1 underline-offset-2"
      >
        {link.label}
      </a>
    );
  });

  return (
    <article className={`w-full min-h-full bg-white text-slate-800 font-sans ${marginClass} ${fontClass}`}>
      <header className="pb-4 mb-4 border-b-2" style={{ borderColor: accent }}>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {header.fullName || 'Candidate Name'}
        </h1>
        {header.headline && (
          <p className="text-sm sm:text-base font-semibold mt-0.5" style={{ color: accent }}>
            {header.headline}
          </p>
        )}
        {contactItems.length > 0 && (
          <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-xs text-slate-600 mt-2">
            {contactItems.map((item, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span className="text-slate-400" aria-hidden="true">/</span>}
                {item}
              </React.Fragment>
            ))}
          </div>
        )}
      </header>

      <div className="space-y-4">
        {sections.map((section) => (
          <section key={section.id} className="space-y-2">
            <div className="flex items-center gap-2">
              <h2
                className="text-xs uppercase font-bold tracking-wider"
                style={{ color: accent }}
              >
                {section.title}
              </h2>
              <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
            </div>

            {section.body && (
              <div className="text-slate-700">
                <RichTextRenderer content={section.body} />
              </div>
            )}

            {section.entries && section.entries.length > 0 && (
              <div className="space-y-3">
                {section.entries.map((entry) => (
                  <div key={entry.id} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{entry.title}</p>
                      {(entry.subtitle || entry.location) && (
                        <p className="text-xs text-slate-600">
                          {entry.subtitle}
                          {entry.subtitle && entry.location ? ' · ' : ''}
                          {entry.location}
                        </p>
                      )}
                    </div>
                    {entry.dateStr && (
                      <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                        {entry.dateStr}
                      </span>
                    )}
                    {entry.body && (
                      <div className="col-span-2 text-slate-700">
                        <RichTextRenderer content={entry.body} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 text-slate-700">
                {section.bullets.map((bullet, index) => (
                  <li key={`${section.id}-bullet-${index}`}>
                    <RichTextRenderer content={bullet} />
                  </li>
                ))}
              </ul>
            )}

            {section.groups && section.groups.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                {section.groups.map((group, gIdx) => (
                  <div key={group.id || gIdx} className="text-xs">
                    <span className="font-semibold text-slate-900">{group.label}</span>
                    {group.values.length > 0 && (
                      <span className="text-slate-600"> — {group.values.join(', ')}</span>
                    )}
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
