import { PRESET_DEFINITIONS } from './presets';
import type { ResumeDocument } from './schema';

export const sampleResumeDocument: ResumeDocument = {
  schemaVersion: 1,
  meta: {
    title: 'Alex Morgan - Resume',
  },
  template: {
    id: 'classic',
    options: {
      fontSize: 10,
      margin: 'normal',
      accent: '#176F62',
    },
  },
  sections: [
    {
      id: 'sec-header',
      preset: 'personal-info',
      shape: 'header',
      title: 'Personal Info',
      visible: true,
      data: {
        fullName: 'Alex Morgan',
        headline: 'Senior Full-Stack Engineer',
        email: 'alex.morgan@example.com',
        phone: '+1 (555) 019-2834',
        location: 'San Francisco, CA',
        links: [
          {
            id: 'link-linkedin',
            label: 'LinkedIn',
            url: 'https://linkedin.com/in/alexmorgan',
          },
          {
            id: 'link-github',
            label: 'GitHub',
            url: 'https://github.com/alexmorgan',
          },
        ],
      },
    },
    {
      id: 'sec-summary',
      preset: 'summary',
      shape: 'richtext',
      title: 'Professional Summary',
      visible: true,
      data: {
        body: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Results-driven Senior Full-Stack Engineer with 7+ years of experience designing high-throughput web applications, distributed microservices, and reactive user interfaces. Specialized in React, TypeScript, Node.js, and cloud architecture.',
                },
              ],
            },
          ],
        },
      },
    },
    {
      id: 'sec-experience',
      preset: 'experience',
      shape: 'entries',
      title: 'Work Experience',
      visible: true,
      fieldConfig: PRESET_DEFINITIONS.experience.fieldConfig,
      data: {
        items: [
          {
            id: 'exp-1',
            title: 'Senior Software Engineer',
            subtitle: 'Acme Corp',
            location: 'San Francisco, CA',
            dateRange: {
              start: '2022',
              end: null,
              current: true,
            },
            body: {
              type: 'doc',
              content: [
                {
                  type: 'bulletList',
                  content: [
                    {
                      type: 'listItem',
                      content: [
                        {
                          type: 'paragraph',
                          content: [
                            {
                              type: 'text',
                              text: 'Architected and led the development of a real-time collaborative workspace used by over 500,000 monthly active users.',
                            },
                          ],
                        },
                      ],
                    },
                    {
                      type: 'listItem',
                      content: [
                        {
                          type: 'paragraph',
                          content: [
                            {
                              type: 'text',
                              text: 'Reduced API response times by 45% through multi-tier caching and database query optimization.',
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
          {
            id: 'exp-2',
            title: 'Software Engineer',
            subtitle: 'Beta Labs',
            location: 'San Francisco, CA',
            dateRange: {
              start: '2019',
              end: '2022',
              current: false,
            },
            body: {
              type: 'doc',
              content: [
                {
                  type: 'bulletList',
                  content: [
                    {
                      type: 'listItem',
                      content: [
                        {
                          type: 'paragraph',
                          content: [
                            {
                              type: 'text',
                              text: 'Built and maintained full-stack customer-facing dashboard features using React, TypeScript, and Python FastAPI.',
                            },
                          ],
                        },
                      ],
                    },
                    {
                      type: 'listItem',
                      content: [
                        {
                          type: 'paragraph',
                          content: [
                            {
                              type: 'text',
                              text: 'Improved frontend bundle size by 35% with dynamic code-splitting and asset optimization.',
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'sec-education',
      preset: 'education',
      shape: 'entries',
      title: 'Education',
      visible: true,
      fieldConfig: PRESET_DEFINITIONS.education.fieldConfig,
      data: {
        items: [
          {
            id: 'edu-1',
            title: 'B.S. in Computer Science',
            subtitle: 'UC Berkeley',
            location: 'Berkeley, CA',
            dateRange: {
              start: '2015',
              end: '2019',
              current: false,
            },
            body: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'Graduated with Honors. Coursework in Algorithms, Operating Systems, Database Management Systems, and Machine Learning.',
                    },
                  ],
                },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'sec-projects',
      preset: 'projects',
      shape: 'entries',
      title: 'Projects',
      visible: true,
      fieldConfig: PRESET_DEFINITIONS.projects.fieldConfig,
      data: {
        items: [
          {
            id: 'proj-1',
            title: 'Resumate',
            subtitle: 'Next-Gen Resume & ATS Platform',
            location: 'https://github.com/alexmorgan/resumate',
            dateRange: {
              start: '2024',
              end: null,
              current: true,
            },
            body: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'Interactive resume builder with live LaTeX rendering, semantic ATS analysis, and drag-and-drop structural editor.',
                    },
                  ],
                },
              ],
            },
          },
          {
            id: 'proj-2',
            title: 'OpenStream',
            subtitle: 'High-Performance Event Broker',
            location: 'https://github.com/alexmorgan/openstream',
            dateRange: {
              start: '2023',
              end: '2024',
              current: false,
            },
            body: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'Distributed lightweight pub/sub system built with Rust and WebSockets capable of 100k events/sec per node.',
                    },
                  ],
                },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'sec-skills',
      preset: 'skills',
      shape: 'grouped',
      title: 'Technical Skills',
      visible: true,
      fieldConfig: PRESET_DEFINITIONS.skills.fieldConfig,
      data: {
        groups: [
          {
            id: 'grp-frontend',
            label: 'Frontend',
            values: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS', 'Vite', 'ProseMirror'],
          },
          {
            id: 'grp-backend',
            label: 'Backend',
            values: ['Node.js', 'Python', 'FastAPI', 'Go', 'GraphQL', 'REST APIs'],
          },
          {
            id: 'grp-cloud',
            label: 'Cloud & DevOps',
            values: ['Docker', 'Kubernetes', 'AWS', 'CI/CD Pipelines', 'Terraform'],
          },
          {
            id: 'grp-db',
            label: 'Databases',
            values: ['PostgreSQL', 'Redis', 'MongoDB', 'Elasticsearch'],
          },
        ],
      },
    },
    {
      id: 'sec-achievements',
      preset: 'achievements',
      shape: 'bullets',
      title: 'Key Achievements',
      visible: true,
      fieldConfig: PRESET_DEFINITIONS.achievements.fieldConfig,
      data: {
        items: [
          {
            id: 'ach-1',
            text: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'Awarded Best Technical Innovation 2024 for pioneering low-latency real-time collaboration engines.',
                    },
                  ],
                },
              ],
            },
          },
          {
            id: 'ach-2',
            text: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'text',
                      text: 'Scaled systems to 10M DAU with zero critical production outages and maintained 99.99% service uptime.',
                    },
                  ],
                },
              ],
            },
          },
        ],
      },
    },
  ],
};
