import { getHeaderData } from './normalize';
import { createEmptyDoc } from './richtext';
import { DocumentSchema, isSafeHref, type ResumeDocument, type RichTextNode, type Section } from './schema';

const LATEX_SPECIALS: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '&': '\\&',
  '%': '\\%',
  $: '\\$',
  '#': '\\#',
  _: '\\_',
  '{': '\\{',
  '}': '\\}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
};

/** Escapes all ten special LaTeX characters in a single pass (no double escaping). */
export function escapeLatex(text: string | null | undefined): string {
  if (!text) return '';
  return text.replace(/[\\&%$#_{}~^]/g, (character) => LATEX_SPECIALS[character] ?? character);
}

export function formatDateRange(range?: {
  start?: string | null;
  end?: string | null;
  current?: boolean;
} | null): string {
  if (!range) return '';
  const start = range.start?.trim() || '';
  const end = range.current ? 'Present' : range.end?.trim() || '';
  if (start && end) return `${start} -- ${end}`;
  return start || end;
}

/**
 * Converts restricted ProseMirror JSON to LaTeX markup.
 * bold -> \textbf, italic -> \textit, underline -> \uline, link -> \href.
 */
export function richTextToLatex(node?: RichTextNode | string | null): string {
  if (!node) return '';
  if (typeof node === 'string') return escapeLatex(node);

  function render(current: RichTextNode): string {
    if (current.type === 'text') {
      let output = escapeLatex(current.text ?? '');
      for (const mark of current.marks ?? []) {
        if (mark.type === 'bold') output = `\\textbf{${output}}`;
        if (mark.type === 'italic') output = `\\textit{${output}}`;
        if (mark.type === 'underline') output = `\\uline{${output}}`;
        if (mark.type === 'link' && isSafeHref(mark.attrs.href)) {
          output = `\\href{${escapeLatex(mark.attrs.href)}}{${output}}`;
        }
      }
      return output;
    }

    const children = (current.content ?? []).map(render).join('');
    if (current.type === 'paragraph') return children ? `${children}\n\n` : '';
    if (current.type === 'bulletList') {
      return `\\begin{itemize}[leftmargin=*,noitemsep]\n${children}\\end{itemize}\n`;
    }
    if (current.type === 'orderedList') {
      return `\\begin{enumerate}[leftmargin=*,noitemsep]\n${children}\\end{enumerate}\n`;
    }
    if (current.type === 'listItem') return `  \\item ${children.trim()}\n`;
    if (current.type === 'hardBreak') return '\\\\\n';
    return children;
  }

  return render(node).trim();
}

function marginToLatex(margin: string): string {
  if (margin === 'compact') return 'margin=0.5in';
  if (margin === 'wide') return 'margin=1.0in';
  return 'margin=0.75in';
}

function fontSizeToLatex(fontSize: number): string {
  if (fontSize <= 9) return '9pt';
  if (fontSize >= 12) return '11pt';
  return '10pt';
}

function safeAccent(accent: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(accent) ? accent.slice(1).toUpperCase() : '176F62';
}

function bodyToLatex(body?: RichTextNode): string {
  return richTextToLatex(body ?? createEmptyDoc());
}

/** LaTeX for one section, using the macro contract shared with the future compiler. */
export function generateSectionLatex(section: Section): string {
  if (section.shape === 'header') {
    const data = section.data;
    const contacts: string[] = [];
    if (data.phone?.trim()) contacts.push(escapeLatex(data.phone));
    if (data.email.trim()) {
      contacts.push(`\\href{mailto:${escapeLatex(data.email)}}{${escapeLatex(data.email)}}`);
    }
    if (data.location?.trim()) contacts.push(escapeLatex(data.location));
    for (const link of data.links) {
      if (link.label.trim() && isSafeHref(link.url)) {
        contacts.push(`\\href{${escapeLatex(link.url)}}{${escapeLatex(link.label)}}`);
      }
    }
    return `\\resumeHeader{${escapeLatex(data.fullName)}}{${contacts.join(' $|$ ')}}`;
  }

  const lines = [`\\resumeSection{${escapeLatex(section.title)}}`];

  if (section.shape === 'richtext') {
    const body = bodyToLatex(section.data.body);
    if (body) lines.push(body);
  }

  if (section.shape === 'entries') {
    for (const item of section.data.items) {
      const body = bodyToLatex(item.body).replace(/\n\n/g, '\\par ');
      lines.push(
        `\\resumeEntry{${escapeLatex(item.title)}}{${escapeLatex(item.subtitle)}}{${escapeLatex(item.location)}}{${escapeLatex(formatDateRange(item.dateRange))}}{${body}}`,
      );
    }
  }

  if (section.shape === 'bullets') {
    lines.push('\\resumeBullets');
    for (const item of section.data.items) {
      const text = bodyToLatex(item.text).replace(/\n\n/g, ' ');
      if (text) lines.push(`  \\item ${text}`);
    }
    lines.push('\\resumeBulletsEnd');
  }

  if (section.shape === 'grouped') {
    for (const group of section.data.groups) {
      const values = group.values.map((value) => escapeLatex(value)).join(', ');
      if (!group.label.trim() || !values) continue;
      lines.push(`\\resumeGroup{${escapeLatex(group.label)}}{${values}}`);
    }
  }

  lines.push('\\resumeSectionEnd');
  return lines.join('\n');
}

const CLASSIC_HEADER_MACRO = `\\newcommand{\\resumeHeader}[2]{%
  \\begin{center}{\\Huge\\bfseries #1}\\\\[3pt]{\\large\\color{accent}#2}\\end{center}%
}`;

const MODERN_HEADER_MACRO = `\\newcommand{\\resumeHeader}[2]{%
  \\begin{flushleft}{\\Huge\\bfseries\\color{accent}#1}\\\\[2pt]{\\large #2}\\end{flushleft}%
}`;

const PREAMBLE = `\\documentclass[%FONT%,letterpaper]{article}
% Template: %TEMPLATE%
\\usepackage[%MARGIN%]{geometry}
\\usepackage[hidelinks]{hyperref}
\\usepackage{enumitem}
\\usepackage{xcolor}
\\usepackage{ulem}
\\usepackage{etoolbox}
%FONT_SETUP%
\\definecolor{accent}{HTML}{%ACCENT%}

% Contract macros. The HTML preview and this source are generated from the same document.
%HEADER_MACRO%
\\newcommand{\\resumeSection}[1]{\\par\\medskip\\noindent{\\large\\bfseries\\color{accent}#1}\\par\\hrule\\smallskip}
\\newcommand{\\resumeSectionEnd}{\\par\\bigskip}
\\newcommand{\\resumeEntry}[5]{%
  \\par\\noindent\\textbf{#1}%
  \\ifstrempty{#2}{}{~\\textit{#2}}%
  \\ifstrempty{#3}{}{~#3}%
  \\ifstrempty{#4}{}{\\hfill#4}\\par#5%
}
\\newcommand{\\resumeBullets}{\\begin{itemize}[leftmargin=*,noitemsep]}
\\newcommand{\\resumeBulletsEnd}{\\end{itemize}}
\\newcommand{\\resumeGroup}[2]{\\par\\noindent\\textbf{#1:} #2\\par}

\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
`;

/** Generates the whole document as a read-only LaTeX string. Nothing is compiled. */
export function generateLatex(document: ResumeDocument): string {
  const parsed = DocumentSchema.safeParse(document);
  const source = parsed.success ? parsed.data : document;
  const options = source.template.options;
  const templateId = (source.template.id || 'classic').toLowerCase();
  const modern = templateId === 'modern' || templateId === 'technical' || templateId === 'minimal-ats';

  const preamble = PREAMBLE
    .replace('%FONT%', fontSizeToLatex(options.fontSize))
    .replace('%MARGIN%', marginToLatex(options.margin))
    .replace('%ACCENT%', safeAccent(options.accent))
    .replace('%TEMPLATE%', modern ? 'modern' : 'classic')
    .replace(
      '%FONT_SETUP%',
      modern ? '\\renewcommand{\\familydefault}{\\sfdefault}\n' : '',
    )
    .replace('%HEADER_MACRO%', modern ? MODERN_HEADER_MACRO : CLASSIC_HEADER_MACRO);

  const header = getHeaderData(source);
  const body: string[] = [];

  if (header) {
    const contacts: string[] = [];
    if (header.location) contacts.push(escapeLatex(header.location));
    if (header.phone) contacts.push(escapeLatex(header.phone));
    if (header.email) {
      contacts.push(`\\href{mailto:${escapeLatex(header.email)}}{${escapeLatex(header.email)}}`);
    }
    for (const link of header.links) {
      contacts.push(`\\href{${escapeLatex(link.url)}}{${escapeLatex(link.label)}}`);
    }
    body.push(`\\resumeHeader{${escapeLatex(header.fullName)}}{${contacts.join(' $|$ ')}}`);
  }

  for (const section of source.sections) {
    // The header is emitted once above; section-level generation is also exposed
    // publicly for the per-section code view.
    if (!section.visible || section.shape === 'header') continue;
    body.push(generateSectionLatex(section));
  }

  return `${preamble}\n\\begin{document}\n\n${body.join('\n\n')}\n\n\\end{document}\n`;
}
