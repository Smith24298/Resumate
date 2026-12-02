import { describe, it, expect } from 'vitest';
import {
  escapeLatex,
  richTextToLatex,
  formatDateRange,
  generateSectionLatex,
  generateLatex,
} from '../latex';
import type { RichTextNode, Section, ResumeDocument } from '../schema';
import { sampleResumeDocument } from '../sample';

describe('escapeLatex', () => {
  it('escapes hostile strings correctly without double escaping', () => {
    expect(escapeLatex('50% faster & cheaper')).toBe('50\\% faster \\& cheaper');
    expect(escapeLatex('C# / F#')).toBe('C\\# / F\\#');
    expect(escapeLatex('\\input{/etc/passwd}')).toBe('\\textbackslash{}input\\{/etc/passwd\\}');
    expect(escapeLatex('{{')).toBe('\\{\\{');
    expect(escapeLatex('_under_ $math$ #hash ~tilde ^caret &amp')).toBe(
      '\\_under\\_ \\$math\\$ \\#hash \\textasciitilde{}tilde \\textasciicircum{}caret \\&amp'
    );
  });

  it('handles empty or null text gracefully', () => {
    expect(escapeLatex('')).toBe('');
    expect(escapeLatex(null)).toBe('');
    expect(escapeLatex(undefined)).toBe('');
  });

  it('does not double escape backslashes or braces', () => {
    const raw = '\\ { }';
    const escaped = escapeLatex(raw);
    expect(escaped).toBe('\\textbackslash{} \\{ \\}');
  });
});

describe('richTextToLatex', () => {
  it('converts bold marks to \\textbf{}', () => {
    const node: RichTextNode = {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Bold text',
          marks: [{ type: 'bold' }],
        },
      ],
    };
    expect(richTextToLatex(node)).toBe('\\textbf{Bold text}');
  });

  it('converts italic marks to \\textit{}', () => {
    const node: RichTextNode = {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Italic text',
          marks: [{ type: 'italic' }],
        },
      ],
    };
    expect(richTextToLatex(node)).toBe('\\textit{Italic text}');
  });

  it('converts underline marks to \\uline{}', () => {
    const node: RichTextNode = {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Underline text',
          marks: [{ type: 'underline' }],
        },
      ],
    };
    expect(richTextToLatex(node)).toBe('\\uline{Underline text}');
  });

  it('converts link marks with valid http, https, and mailto hrefs to \\href{}{}', () => {
    const node: RichTextNode = {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'My Site',
          marks: [
            {
              type: 'link',
              attrs: { href: 'https://example.com' },
            },
          ],
        },
        {
          type: 'text',
          text: 'Email Me',
          marks: [
            {
              type: 'link',
              attrs: { href: 'mailto:user@example.com' },
            },
          ],
        },
      ],
    };
    expect(richTextToLatex(node)).toBe(
      '\\href{https://example.com}{My Site}\\href{mailto:user@example.com}{Email Me}'
    );
  });

  it('rejects unsafe link protocols like javascript:', () => {
    const node: RichTextNode = {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Exploit',
          marks: [
            {
              type: 'link',
              attrs: { href: 'javascript:alert(1)' },
            },
          ],
        },
      ],
    };
    expect(richTextToLatex(node)).toBe('Exploit');
  });

  it('converts nested marks correctly', () => {
    const node: RichTextNode = {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'Bold and Italic',
          marks: [{ type: 'bold' }, { type: 'italic' }],
        },
      ],
    };
    expect(richTextToLatex(node)).toBe('\\textit{\\textbf{Bold and Italic}}');
  });

  it('converts bulletList and listItem nodes', () => {
    const node: RichTextNode = {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Item 1' }],
            },
          ],
        },
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Item 2' }],
            },
          ],
        },
      ],
    };
    const latex = richTextToLatex(node);
    expect(latex).toContain('\\begin{itemize}');
    expect(latex).toContain('\\item Item 1');
    expect(latex).toContain('\\item Item 2');
    expect(latex).toContain('\\end{itemize}');
  });

  it('converts orderedList nodes', () => {
    const node: RichTextNode = {
      type: 'orderedList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Step A' }],
            },
          ],
        },
      ],
    };
    const latex = richTextToLatex(node);
    expect(latex).toContain('\\begin{enumerate}');
    expect(latex).toContain('\\item Step A');
    expect(latex).toContain('\\end{enumerate}');
  });
});

describe('formatDateRange', () => {
  it('formats start and end dates', () => {
    expect(formatDateRange({ start: '2020', end: '2023', current: false })).toBe('2020 -- 2023');
  });

  it('formats current roles with Present', () => {
    expect(formatDateRange({ start: '2022', end: null, current: true })).toBe('2022 -- Present');
  });

  it('handles single dates or empty date range', () => {
    expect(formatDateRange({ start: '2021', end: null, current: false })).toBe('2021');
    expect(formatDateRange(undefined)).toBe('');
  });
});

describe('generateSectionLatex', () => {
  it('generates header section latex with \\resumeHeader', () => {
    const section: Section = {
      id: 'h1',
      preset: 'personal-info',
      shape: 'header',
      title: 'Personal Info',
      visible: true,
      data: {
        fullName: 'Jane Doe',
        email: 'jane@example.com',
        phone: '+1 555-1234',
        location: 'New York, NY',
        links: [{ id: 'l1', label: 'Portfolio', url: 'https://janedoe.com' }],
      },
    };
    const latex = generateSectionLatex(section);
    expect(latex).toContain('\\resumeHeader{Jane Doe}{+1 555-1234 $|$ \\href{mailto:jane@example.com}{jane@example.com} $|$ New York, NY $|$ \\href{https://janedoe.com}{Portfolio}}');
  });

  it('generates entries section latex with \\resumeEntry', () => {
    const section: Section = {
      id: 'e1',
      preset: 'experience',
      shape: 'entries',
      title: 'Experience',
      visible: true,
      data: {
        items: [
          {
            id: 'item1',
            title: 'Lead Architect & Dev',
            subtitle: 'Tech Corp',
            location: 'Remote',
            dateRange: { start: '2021', end: null, current: true },
            body: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Led team of 10.' }],
                },
              ],
            },
          },
        ],
      },
    };
    const latex = generateSectionLatex(section);
    expect(latex).toContain('\\resumeSection{Experience}');
    expect(latex).toContain('\\resumeEntry{Lead Architect \\& Dev}{Tech Corp}{Remote}{2021 -- Present}{Led team of 10.}');
    expect(latex).toContain('\\resumeSectionEnd');
  });

  it('generates bullets section latex with \\resumeBullets', () => {
    const section: Section = {
      id: 'b1',
      preset: 'achievements',
      shape: 'bullets',
      title: 'Achievements',
      visible: true,
      data: {
        items: [
          {
            id: 'ach1',
            text: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Won 1st prize at Hackathon.' }],
                },
              ],
            },
          },
        ],
      },
    };
    const latex = generateSectionLatex(section);
    expect(latex).toContain('\\resumeSection{Achievements}');
    expect(latex).toContain('\\resumeBullets');
    expect(latex).toContain('\\item Won 1st prize at Hackathon.');
    expect(latex).toContain('\\resumeBulletsEnd');
    expect(latex).toContain('\\resumeSectionEnd');
  });

  it('generates grouped section latex with \\resumeGroup', () => {
    const section: Section = {
      id: 'g1',
      preset: 'skills',
      shape: 'grouped',
      title: 'Skills',
      visible: true,
      data: {
        groups: [
          {
            id: 'g-lang',
            label: 'Languages',
            values: ['TypeScript', 'Rust', 'Python & Go'],
          },
        ],
      },
    };
    const latex = generateSectionLatex(section);
    expect(latex).toContain('\\resumeSection{Skills}');
    expect(latex).toContain('\\resumeGroup{Languages}{TypeScript, Rust, Python \\& Go}');
    expect(latex).toContain('\\resumeSectionEnd');
  });
});

describe('generateLatex', () => {
  it('generates a full compilable document from sample data', () => {
    const latex = generateLatex(sampleResumeDocument);
    expect(latex).toContain('\\documentclass[10pt,letterpaper]{article}');
    expect(latex).toContain('\\usepackage[margin=0.75in]{geometry}');
    expect(latex).toContain('\\definecolor{accent}{HTML}{176F62}');
    expect(latex).toContain('\\begin{document}');
    expect(latex).toContain('\\resumeHeader{Alex Morgan}');
    expect(latex).toContain('\\resumeSection{Work Experience}');
    expect(latex).toContain('\\resumeSection{Technical Skills}');
    expect(latex).toContain('\\resumeSection{Key Achievements}');
    expect(latex).toContain('\\end{document}');
  });

  it('reflects the selected template in the generated preamble', () => {
    const modern: ResumeDocument = {
      ...sampleResumeDocument,
      template: { ...sampleResumeDocument.template, id: 'modern' },
    }
    const latex = generateLatex(modern)

    expect(latex).toContain('% Template: modern')
    expect(latex).toContain('\\renewcommand{\\familydefault}{\\sfdefault}')
    expect(latex).toContain('\\begin{flushleft}')
    expect(latex).not.toContain('\\begin{center}{\\Huge\\bfseries')
  })

  it('omits sections marked as visible: false', () => {
    const modifiedDoc: ResumeDocument = {
      ...sampleResumeDocument,
      sections: sampleResumeDocument.sections.map((sec, idx) =>
        idx === 1 ? { ...sec, visible: false } : sec
      ),
    };
    const latex = generateLatex(modifiedDoc);
    expect(latex).not.toContain('\\resumeSection{Professional Summary}');
    expect(latex).toContain('\\resumeSection{Work Experience}');
  });
});
