import { createSectionFromPreset } from '../model/presets'
import { sampleResumeDocument } from '../model/sample'
import type { ResumeDocument } from '../model/schema'

export function cloneDocument(document: ResumeDocument): ResumeDocument {
  return JSON.parse(JSON.stringify(document)) as ResumeDocument
}

export function createBlankDocument(title: string): ResumeDocument {
  return {
    schemaVersion: 1,
    meta: { title },
    template: {
      id: 'classic',
      options: { fontSize: 10, margin: 'normal', accent: '#176F62' },
    },
    sections: [createSectionFromPreset('personal-info')],
  }
}

export function createSampleDocument(title: string): ResumeDocument {
  const document = cloneDocument(sampleResumeDocument)
  document.meta.title = title
  return document
}

export function createImportedDocument(source: ResumeDocument, title: string): ResumeDocument {
  const document = cloneDocument(source)
  document.meta.title = title
  return document
}
