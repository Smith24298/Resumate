/**
 * Canonical editor state and autosave queue.
 *
 * One Zustand store holds the loaded document, selection, undo/redo stacks and
 * validation errors. `mutate()` updates the document and schedules a debounced
 * save; `runSave()` serializes writes through `activeRepository` and coalesces
 * the newest edit made while a save is in flight.
 *
 * Autosave rules:
 * - Only canonical, valid documents are persisted (`DocumentSchema` plus a
 *   non-empty title of at most 255 characters). Invalid edits are kept locally
 *   but never sent to the backend, and never flip the store to an `'error'`
 *   state merely because the document is temporarily incomplete.
 * - Saves are serialized and de-duplicated by serialized document content so
 *   unchanged saves are skipped and out-of-order responses cannot overwrite
 *   newer content.
 * - Field-level validation errors are only surfaced for sections the user has
 *   touched (or every section when `validate()` / `showAllErrors` is active),
 *   so idle or untouched fields never produce validation noise.
 */
import { create } from 'zustand';
import { activeRepository } from '../data/activeRepository';
import { cloneDocument, createBlankDocument, createSampleDocument } from '../data/seed';
import {
  DocumentSchema,
  SectionSchema,
  type BulletItem,
  type EntryItem,
  type GroupItem,
  type HeaderLink,
  type ResumeDocument,
  type Section,
  type TemplateOptions,
} from '../model/schema';
import { sampleResumeDocument } from '../model/sample';
import { validateDocument } from '../model/validation';
import type { TemplateId } from '../model/document';

export type SectionItem = EntryItem | BulletItem | GroupItem | HeaderLink;
export type ValidationErrors = Record<string, string[]>;
export type LoadStatus = 'idle' | 'loading' | 'ready' | 'notFound' | 'error';
export type SaveStatus = 'saved' | 'saving' | 'dirty' | 'error';

export const AUTOSAVE_DEBOUNCE_MS = 800;

// A document is persistable only when it conforms to the canonical schema and
// has a meaningful, length-bounded title.
function isCanonicallyValid(doc: ResumeDocument): boolean {
  if (!DocumentSchema.safeParse(doc).success) return false;
  const title = typeof doc.meta?.title === 'string' ? doc.meta.title.trim() : '';
  return title.length > 0 && title.length <= 255;
}

export interface DocumentState {
  status: LoadStatus;
  doc: ResumeDocument | null;
  saveStatus: SaveStatus;
  lastSavedAt: Date | null;
  error: string | null;

  selectedSectionId: string | null;
  history: ResumeDocument[];
  future: ResumeDocument[];
  validationErrors: ValidationErrors;

  /** Section ids the user has directly edited; errors surface for these only. */
  touchedSectionIds: string[];
  /** When true, every field-level error is shown (triggered by `validate()`). */
  showAllErrors: boolean;

  loadResume: (id: string) => Promise<void>;
  retrySave: () => Promise<void>;
  flushSave: () => Promise<void>;

  setSelectedSectionId: (id: string | null) => void;
  addSection: (section: Section, index?: number) => void;
  removeSection: (id: string) => void;
  reorderSections: (activeId: string, overId: string) => void;
  toggleVisibility: (id: string) => void;
  updateSection: (id: string, updater: (section: Section) => Section) => void;
  /**
   * Replaces a whole section from the JSON editor. Returns an error instead of
   * mutating when the section is invalid or its id collides with another one.
   */
  replaceSection: (
    id: string,
    section: Section,
  ) => { ok: true } | { ok: false; error: string };
  addItem: (sectionId: string, item: SectionItem) => void;
  removeItem: (sectionId: string, itemId: string) => void;
  reorderItems: (sectionId: string, activeId: string, overId: string) => void;
  setTemplate: (templateId: TemplateId) => void;
  setTemplateOptions: (options: Partial<TemplateOptions>) => void;
  setDocumentTitle: (title: string) => void;
  undo: () => void;
  redo: () => void;
  resetToSample: () => void;
  clearAll: () => void;
  validate: () => boolean;
}

function addError(errors: ValidationErrors, key: string, message: string): void {
  if (!errors[key]) errors[key] = [];
  if (!errors[key].includes(message)) errors[key].push(message);
}

/** Combines schema issues with field-level rules; messages are kept generic. */
function runValidation(document: ResumeDocument): ValidationErrors {
  const errors: ValidationErrors = {};
  const parsed = DocumentSchema.safeParse(document);

  if (!parsed.success) {
    if (import.meta.env.DEV) {
      console.warn(`Document validation failed with ${parsed.error.issues.length} issue(s).`);
    }
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === 'sections' && typeof issue.path[1] === 'number') {
        const section = document.sections[issue.path[1]];
        addError(errors, section?.id ?? `section_${issue.path[1]}`, issue.message);
      } else {
        addError(errors, String(issue.path[0] ?? '_root'), issue.message);
      }
    }
  }

  for (const [sectionId, fields] of Object.entries(validateDocument(document))) {
    for (const message of Object.values(fields)) addError(errors, sectionId, message);
  }

  return errors;
}

/** Returns validation errors limited to touched sections unless showing all. */
function filteredValidationErrors(
  document: ResumeDocument,
  touchedSectionIds: string[],
  showAllErrors: boolean,
): ValidationErrors {
  const all = runValidation(document);
  if (showAllErrors) return all;
  const touched = new Set(touchedSectionIds);
  const result: ValidationErrors = {};
  for (const [key, messages] of Object.entries(all)) {
    if (touched.has(key)) result[key] = messages;
  }
  return result;
}

function moveArrayItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

function itemIds(section: Section): string[] {
  switch (section.shape) {
    case 'header':
      return section.data.links.map((link) => link.id);
    case 'entries':
      return section.data.items.map((item) => item.id);
    case 'bullets':
      return section.data.items.map((item) => item.id);
    case 'grouped':
      return section.data.groups.map((group) => group.id);
    case 'richtext':
      return [];
  }
}

function appendItem(section: Section, item: SectionItem): Section {
  switch (section.shape) {
    case 'header':
      return {
        ...section,
        data: { ...section.data, links: [...section.data.links, item as HeaderLink] },
      };
    case 'entries':
      return {
        ...section,
        data: { ...section.data, items: [...section.data.items, item as EntryItem] },
      };
    case 'bullets':
      return {
        ...section,
        data: { ...section.data, items: [...section.data.items, item as BulletItem] },
      };
    case 'grouped':
      return {
        ...section,
        data: { ...section.data, groups: [...section.data.groups, item as GroupItem] },
      };
    case 'richtext':
      return section;
  }
}

function removeItemFromSection(section: Section, itemId: string): Section {
  switch (section.shape) {
    case 'header':
      return {
        ...section,
        data: { ...section.data, links: section.data.links.filter((link) => link.id !== itemId) },
      };
    case 'entries':
      return {
        ...section,
        data: { ...section.data, items: section.data.items.filter((item) => item.id !== itemId) },
      };
    case 'bullets':
      return {
        ...section,
        data: { ...section.data, items: section.data.items.filter((item) => item.id !== itemId) },
      };
    case 'grouped':
      return {
        ...section,
        data: { ...section.data, groups: section.data.groups.filter((group) => group.id !== itemId) },
      };
    case 'richtext':
      return section;
  }
}

function reorderSectionItems(section: Section, activeId: string, overId: string): Section {
  const reorder = <T extends { id: string }>(items: T[]): T[] => {
    const from = items.findIndex((item) => item.id === activeId);
    const to = items.findIndex((item) => item.id === overId);
    if (from === -1 || to === -1) return items;
    return moveArrayItem(items, from, to);
  };

  switch (section.shape) {
    case 'header':
      return { ...section, data: { ...section.data, links: reorder(section.data.links) } };
    case 'entries':
      return { ...section, data: { ...section.data, items: reorder(section.data.items) } };
    case 'bullets':
      return { ...section, data: { ...section.data, items: reorder(section.data.items) } };
    case 'grouped':
      return { ...section, data: { ...section.data, groups: reorder(section.data.groups) } };
    case 'richtext':
      return section;
  }
}

function mapSection(
  document: ResumeDocument,
  sectionId: string,
  updater: (section: Section) => Section,
): ResumeDocument {
  if (!document.sections.some((section) => section.id === sectionId)) return document;
  return {
    ...document,
    sections: document.sections.map((section) =>
      section.id === sectionId ? updater(section) : section,
    ),
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong while saving.';
}

// Autosave is module-scoped so one debounce/in-flight queue covers all editor
// actions, including undo/redo.
let activeId: string | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let inFlight: Promise<void> | null = null;
let queuedDocument: ResumeDocument | null = null;

// Serialized JSON of the document that was last successfully persisted for the
// active resume. Used to skip unchanged saves and to know whether the current
// edits have been persisted.
let lastSavedJson: string | null = null;

export const useDocumentStore = create<DocumentState>((set, get) => {
  function clearDebounce(): void {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  function resetPersistedTracking(): void {
    lastSavedJson = null;
  }

  async function runSave(override?: ResumeDocument): Promise<void> {
    const state = get();
    const id = activeId;
    if (!id || state.status !== 'ready' || !state.doc) return;

    const target = cloneDocument(override ?? state.doc);

    // Never persist an invalid canonical document: keep edits local, stay
    // 'dirty', and do not record an error state merely for being incomplete.
    if (!isCanonicallyValid(target)) {
      set({ saveStatus: 'dirty', error: null });
      return;
    }

    const currentJson = JSON.stringify(target);
    if (currentJson === lastSavedJson) {
      // Nothing changed since the last successful persist.
      if (activeId === id) set({ saveStatus: 'saved', error: null });
      return;
    }

    if (inFlight) {
      // One save at a time; remember only the newest edit made during the save.
      queuedDocument = target;
      return;
    }

    clearDebounce();
    set({ saveStatus: 'saving', error: null });

    const task = (async () => {
      try {
        const summary = await activeRepository.save(id, target);
        if (activeId === id) {
          lastSavedJson = currentJson;
          set({ lastSavedAt: new Date(summary.updatedAt), saveStatus: 'saved', error: null });
        }
      } catch (error) {
        if (activeId === id) set({ saveStatus: 'error', error: errorMessage(error) });
      }
    })();

    inFlight = task;
    try {
      await task;
    } finally {
      if (inFlight === task) inFlight = null;
    }

    if (activeId !== id) return;
    if (queuedDocument) {
      const next = queuedDocument;
      queuedDocument = null;
      await runSave(next);
      return;
    }
    // `runSave` already set 'saved' on success or 'error' on failure above.
  }

  function scheduleSave(document: ResumeDocument): void {
    set({ saveStatus: 'dirty' });
    if (inFlight) {
      // One save at a time; remember only the newest edit made during the save.
      queuedDocument = cloneDocument(document);
      return;
    }
    clearDebounce();
    // Defer the network save while the document is canonically invalid; local
    // edits are preserved and the timer starts once the document becomes valid.
    if (!isCanonicallyValid(document)) return;
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void runSave();
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  function touchSection(sectionId: string | null | undefined): string[] {
    if (!sectionId) return get().touchedSectionIds;
    const state = get();
    if (state.touchedSectionIds.includes(sectionId)) return state.touchedSectionIds;
    return [...state.touchedSectionIds, sectionId];
  }

  function mutate(
    updater: (document: ResumeDocument) => ResumeDocument,
    selectedSectionId?: string | null,
    touchedSectionId?: string | null,
  ): void {
    const state = get();
    if (!state.doc) return;
    const previous = state.doc;
    const next = updater(cloneDocument(previous));
    if (JSON.stringify(next) === JSON.stringify(previous)) return; // unchanged: no history, no save

    const touched = touchSection(touchedSectionId);
    set({
      doc: next,
      history: [...state.history.slice(-49), previous],
      future: [],
      validationErrors: filteredValidationErrors(next, touched, state.showAllErrors),
      saveStatus: 'dirty',
      touchedSectionIds: touched,
      ...(selectedSectionId !== undefined ? { selectedSectionId } : {}),
    });
    scheduleSave(next);
  }

  function scheduleUndoRedo(document: ResumeDocument): void {
    set({ saveStatus: 'dirty' });
    scheduleSave(document);
  }

  return {
    status: 'idle',
    doc: null,
    saveStatus: 'saved',
    lastSavedAt: null,
    error: null,
    selectedSectionId: null,
    history: [],
    future: [],
    validationErrors: {},
    touchedSectionIds: [],
    showAllErrors: false,

    loadResume: async (id) => {
      if (inFlight) await inFlight;
      clearDebounce();
      queuedDocument = null;
      resetPersistedTracking();
      const switching = activeId !== id;
      activeId = id;
      set({
        status: 'loading',
        error: null,
        saveStatus: 'saved',
        ...(switching
          ? {
              doc: null,
              selectedSectionId: null,
              history: [],
              future: [],
              validationErrors: {},
              touchedSectionIds: [],
              showAllErrors: false,
            }
          : {}),
      });

      try {
        const document = await activeRepository.get(id);
        if (activeId !== id) return;
        if (!document) {
          set({ status: 'notFound', doc: null, error: null, saveStatus: 'saved' });
          return;
        }
        set({
          status: 'ready',
          doc: document,
          selectedSectionId: document.sections[0]?.id ?? null,
          validationErrors: {},
          saveStatus: 'saved',
          lastSavedAt: null,
          error: null,
          touchedSectionIds: [],
          showAllErrors: false,
        });
      } catch (error) {
        if (activeId === id) set({ status: 'error', error: errorMessage(error) });
      }
    },

    retrySave: async () => {
      const pending = queuedDocument;
      queuedDocument = null;
      await runSave(pending ?? get().doc ?? undefined);
    },

    flushSave: async () => {
      clearDebounce();
      if (inFlight) {
        await inFlight;
        if (queuedDocument) {
          const next = queuedDocument;
          queuedDocument = null;
          await runSave(next);
        }
        return;
      }
      if (get().status !== 'ready') return;
      if (get().saveStatus === 'dirty' || get().saveStatus === 'error') await runSave();
    },

    setSelectedSectionId: (id) => set({ selectedSectionId: id }),

    addSection: (section, index) =>
      mutate(
        (document) => {
          const sections = [...document.sections];
          if (index !== undefined && index >= 0 && index <= sections.length) {
            sections.splice(index, 0, section);
          } else {
            sections.push(section);
          }
          return { ...document, sections };
        },
        section.id,
        section.id,
      ),

    removeSection: (id) => {
      if (!get().doc?.sections.some((section) => section.id === id)) return;
      mutate(
        (document) => ({
          ...document,
          sections: document.sections.filter((section) => section.id !== id),
        }),
        get().selectedSectionId === id ? null : undefined,
      );
    },

    reorderSections: (activeId, overId) => {
      if (activeId === overId || !get().doc) return;
      const from = get().doc!.sections.findIndex((section) => section.id === activeId);
      const to = get().doc!.sections.findIndex((section) => section.id === overId);
      if (from === -1 || to === -1) return;
      mutate((document) => ({ ...document, sections: moveArrayItem(document.sections, from, to) }));
    },

    toggleVisibility: (id) =>
      mutate((document) =>
        mapSection(document, id, (section) => ({ ...section, visible: !section.visible })),
        id,
      ),

    updateSection: (id, updater) =>
      mutate((document) => mapSection(document, id, updater), undefined, id),

    replaceSection: (id, section) => {
      const state = get();
      if (!state.doc) return { ok: false, error: 'No resume is loaded.' };
      if (!state.doc.sections.some((candidate) => candidate.id === id)) {
        return { ok: false, error: 'This section no longer exists.' };
      }

      const parsed = SectionSchema.safeParse(section);
      if (!parsed.success) {
        return { ok: false, error: 'The section does not match the resume schema.' };
      }

      const nextSection = parsed.data;
      const duplicateId = state.doc.sections.some(
        (candidate) => candidate.id === nextSection.id && candidate.id !== id,
      );
      if (duplicateId) {
        return { ok: false, error: `Section id "${nextSection.id}" is already in use.` };
      }

      mutate(
        (document) => mapSection(document, id, () => nextSection),
        state.selectedSectionId === id ? nextSection.id : undefined,
        nextSection.id,
      );
      return { ok: true };
    },

    addItem: (sectionId, item) => {
      const section = get().doc?.sections.find((candidate) => candidate.id === sectionId);
      if (!section || section.shape === 'richtext') return;
      mutate((document) => mapSection(document, sectionId, (current) => appendItem(current, item)), undefined, sectionId);
    },

    removeItem: (sectionId, itemId) => {
      const section = get().doc?.sections.find((candidate) => candidate.id === sectionId);
      if (!section || !itemIds(section).includes(itemId)) return;
      mutate((document) =>
        mapSection(document, sectionId, (current) => removeItemFromSection(current, itemId)),
        undefined,
        sectionId,
      );
    },

    reorderItems: (sectionId, activeId, overId) => {
      if (activeId === overId) return;
      const section = get().doc?.sections.find((candidate) => candidate.id === sectionId);
      const ids = section ? itemIds(section) : [];
      if (!ids.includes(activeId) || !ids.includes(overId)) return;
      mutate((document) =>
        mapSection(document, sectionId, (current) =>
          reorderSectionItems(current, activeId, overId),
        ),
        undefined,
        sectionId,
      );
    },

    setTemplate: (templateId) =>
      mutate((document) => ({
        ...document,
        template: { ...document.template, id: templateId },
      })),

    setTemplateOptions: (options) =>
      mutate((document) => ({
        ...document,
        template: {
          ...document.template,
          options: { ...document.template.options, ...options },
        },
      })),

    setDocumentTitle: (title) =>
      mutate((document) => ({ ...document, meta: { ...document.meta, title } })),

    undo: () => {
      const state = get();
      if (state.history.length === 0 || !state.doc) return;
      const previous = state.history[state.history.length - 1];
      set({
        doc: previous,
        history: state.history.slice(0, -1),
        future: [state.doc, ...state.future].slice(0, 50),
        validationErrors: filteredValidationErrors(previous, state.touchedSectionIds, state.showAllErrors),
      });
      scheduleUndoRedo(previous);
    },

    redo: () => {
      const state = get();
      if (state.future.length === 0 || !state.doc) return;
      const next = state.future[0];
      set({
        doc: next,
        history: [...state.history.slice(-49), state.doc],
        future: state.future.slice(1),
        validationErrors: filteredValidationErrors(next, state.touchedSectionIds, state.showAllErrors),
      });
      scheduleUndoRedo(next);
    },

    resetToSample: () => {
      const sample = createSampleDocument(sampleResumeDocument.meta.title);
      resetPersistedTracking();
      mutate(() => sample, sample.sections[0]?.id ?? null, sample.sections[0]?.id ?? null);
    },

    clearAll: () => {
      resetPersistedTracking();
      const emptyDocument = createBlankDocument('Untitled Resume');
      emptyDocument.sections = [];
      mutate(() => emptyDocument, null, null);
    },

    validate: () => {
      const state = get();
      if (!state.doc) return false;
      const validationErrors = runValidation(state.doc);
      set({ validationErrors, showAllErrors: true });
      return Object.keys(validationErrors).length === 0;
    },
  };
});
