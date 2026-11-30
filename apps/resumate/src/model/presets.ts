import { createEmptyDoc } from './richtext';
import type {
  FieldConfig,
  PresetId,
  Section,
  SectionData,
  Shape,
} from './schema';

export interface PresetDefinition {
  id: PresetId;
  defaultTitle: string;
  shape: Shape;
  description: string;
  fieldConfig?: FieldConfig;
}

export const SINGLE_USE_PRESETS: readonly PresetId[] = ['personal-info', 'summary'];

export function isSingleUsePreset(presetId: PresetId): boolean {
  return SINGLE_USE_PRESETS.includes(presetId);
}

export const PRESET_DEFINITIONS: Record<PresetId, PresetDefinition> = {
  'personal-info': {
    id: 'personal-info',
    defaultTitle: 'Personal Info',
    shape: 'header',
    description: 'Name, headline, email, phone, location, and profile links',
  },
  summary: {
    id: 'summary',
    defaultTitle: 'Professional Summary',
    shape: 'richtext',
    description: 'A short narrative of your background and strengths',
  },
  experience: {
    id: 'experience',
    defaultTitle: 'Experience',
    shape: 'entries',
    description: 'Roles, companies, dates, and accomplishments',
    fieldConfig: {
      labels: {
        title: 'Position',
        subtitle: 'Company',
        location: 'Location',
        dates: 'Dates',
        body: 'Details',
      },
      hidden: [],
    },
  },
  education: {
    id: 'education',
    defaultTitle: 'Education',
    shape: 'entries',
    description: 'Degrees, institutions, dates, and notes',
    fieldConfig: {
      labels: {
        title: 'Degree',
        subtitle: 'Institution',
        location: 'Location',
        dates: 'Dates',
        body: 'GPA & notes',
      },
      hidden: [],
    },
  },
  projects: {
    id: 'projects',
    defaultTitle: 'Projects',
    shape: 'entries',
    description: 'Notable projects, their stack, and their impact',
    fieldConfig: {
      labels: {
        title: 'Project name',
        subtitle: 'Role or tech',
        dates: 'Dates (optional)',
        body: 'Details',
      },
      hidden: ['location'],
    },
  },
  volunteer: {
    id: 'volunteer',
    defaultTitle: 'Volunteer Experience',
    shape: 'entries',
    description: 'Volunteer roles, organisations, and contributions',
    fieldConfig: {
      labels: {
        title: 'Role',
        subtitle: 'Organisation',
        location: 'Location',
        dates: 'Dates',
        body: 'Details',
      },
      hidden: [],
    },
  },
  certifications: {
    id: 'certifications',
    defaultTitle: 'Certifications',
    shape: 'entries',
    description: 'Credentials, issuers, and issue dates',
    fieldConfig: {
      labels: {
        title: 'Certification',
        subtitle: 'Issuer',
        dates: 'Issue date',
        body: 'Notes (optional)',
      },
      hidden: ['location'],
    },
  },
  publications: {
    id: 'publications',
    defaultTitle: 'Publications',
    shape: 'entries',
    description: 'Papers, articles, and conference proceedings',
    fieldConfig: {
      labels: {
        title: 'Publication',
        subtitle: 'Venue',
        location: 'Link or DOI',
        dates: 'Date',
        body: 'Notes',
      },
      hidden: [],
    },
  },
  achievements: {
    id: 'achievements',
    defaultTitle: 'Achievements',
    shape: 'bullets',
    description: 'Awards, milestones, and measurable results',
  },
  skills: {
    id: 'skills',
    defaultTitle: 'Skills',
    shape: 'grouped',
    description: 'Categorised technical and professional skills',
  },
  languages: {
    id: 'languages',
    defaultTitle: 'Languages',
    shape: 'grouped',
    description: 'Languages and proficiency levels',
  },
  custom: {
    id: 'custom',
    defaultTitle: 'Custom Section',
    shape: 'entries',
    description: 'A section you define yourself',
  },
};

export interface SectionPreset {
  id: PresetId;
  title: string;
  description: string;
  shape: Shape;
  singleUse: boolean;
  fieldConfig?: FieldConfig;
}

/** Presets shown in the dialog; custom sections are built in the separate tab. */
export const PRESET_SECTIONS: SectionPreset[] = (Object.values(PRESET_DEFINITIONS) as PresetDefinition[])
  .filter((definition) => definition.id !== 'custom')
  .map((definition) => ({
    id: definition.id,
    title: definition.defaultTitle,
    description: definition.description,
    shape: definition.shape,
    singleUse: isSingleUsePreset(definition.id),
    fieldConfig: definition.fieldConfig,
  }));

export function createSectionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptySectionData(shape: Shape): SectionData {
  switch (shape) {
    case 'header':
      return { fullName: '', email: '', links: [] };
    case 'richtext':
      return { body: createEmptyDoc() };
    case 'entries':
      return { items: [] };
    case 'bullets':
      return { items: [] };
    case 'grouped':
      return { groups: [] };
  }
}

export interface CreateSectionOptions {
  id?: string;
  title?: string;
  description?: string;
  shape?: Shape;
  fieldConfig?: FieldConfig;
}

/** Creates a section from a preset. Predefined and custom sections share this path. */
export function createSectionFromPreset(
  presetOrId: PresetId | SectionPreset,
  options: CreateSectionOptions = {},
): Section {
  const id = typeof presetOrId === 'string' ? presetOrId : presetOrId.id;
  const definition = PRESET_DEFINITIONS[id] ?? PRESET_DEFINITIONS.custom;
  const shape = options.shape ?? definition.shape;
  const preset: PresetId = id === 'custom' || options.shape ? 'custom' : id;

  return {
    id: options.id ?? createSectionId(),
    preset,
    shape,
    title: options.title ?? (typeof presetOrId === 'object' ? presetOrId.title : definition.defaultTitle),
    description: options.description,
    visible: true,
    fieldConfig: options.fieldConfig ?? definition.fieldConfig,
    data: createEmptySectionData(shape),
  } as Section;
}

/** Guided custom-section form result -> canonical section. Header is preset-only. */
export function createCustomSection(options: CreateSectionOptions & { shape: Exclude<Shape, 'header'> }): Section {
  return createSectionFromPreset('custom', options);
}
