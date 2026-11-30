import { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical,
  Eye,
  EyeOff,
  Trash2,
  Plus,
  AlertCircle,
  RotateCcw,
  Eraser,
  ChevronDown,
} from 'lucide-react';
import { useDocumentStore } from '../../store/documentStore';
import { AddSectionDialog } from '../sections/AddSectionDialog';
import type { Section } from '../../model/schema';
import { cn } from '../../lib/cn';

const SHAPE_ICONS: Record<string, string> = {
  header: '𝗛',
  richtext: '¶',
  entries: '☰',
  bullets: '•',
  grouped: '#',
};

interface SectionRowProps {
  section: Section;
  isSelected: boolean;
  hasErrors: boolean;
  onSelect: () => void;
  onToggleVisibility: () => void;
  onDelete: () => void;
}

function SectionRow({
  section,
  isSelected,
  hasErrors,
  onSelect,
  onToggleVisibility,
  onDelete,
}: SectionRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const isHidden = section.visible === false;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-center gap-1.5 px-2 py-1.5 rounded-lg border transition-all cursor-pointer',
        isSelected
          ? 'bg-soft-mint border-primary-teal/50 shadow-xs'
          : 'bg-pure-white border-border-hairline hover:border-primary-teal/40 hover:bg-soft-mint/40',
        isHidden && 'opacity-50',
        isDragging && 'shadow-paper-active',
      )}
      onClick={onSelect}
      role="button"
      aria-pressed={isSelected}
      aria-label={`Select ${section.title} section`}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      {/* Drag handle */}
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder section"
        className="shrink-0 cursor-grab text-secondary-text hover:text-primary-teal p-0.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal"
        onClick={(e) => e.stopPropagation()}
        tabIndex={-1}
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>

      {/* Shape badge */}
      <span
        className={cn(
          'shrink-0 w-5 h-5 rounded text-[10px] flex items-center justify-center font-mono font-bold',
          isSelected ? 'bg-primary-teal/15 text-primary-teal' : 'bg-warm-off-white text-secondary-text',
        )}
        aria-hidden="true"
      >
        {SHAPE_ICONS[section.shape] ?? '?'}
      </span>

      {/* Title */}
      <span
        className={cn(
          'flex-1 text-xs font-medium truncate',
          isSelected ? 'text-deep-evergreen' : 'text-main-text',
          isHidden && 'line-through decoration-secondary-text',
        )}
      >
        {section.title}
      </span>

      {/* Error dot */}
      {hasErrors && (
        <AlertCircle
          className="shrink-0 w-3.5 h-3.5 text-amber-accent"
          aria-label={`${section.title} has validation errors`}
        />
      )}

      {/* Visibility toggle */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleVisibility();
        }}
        aria-label={isHidden ? `Show ${section.title}` : `Hide ${section.title}`}
        className="shrink-0 p-0.5 rounded text-secondary-text hover:text-primary-teal opacity-0 group-hover:opacity-100 focus:opacity-100 focus-visible:ring-2 focus-visible:ring-primary-teal focus:outline-none transition-opacity"
      >
        {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
      </button>

      {/* Delete */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        aria-label={`Delete ${section.title} section`}
        className="shrink-0 p-0.5 rounded text-secondary-text hover:text-red-500 opacity-0 group-hover:opacity-100 focus:opacity-100 focus-visible:ring-2 focus-visible:ring-red-400 focus:outline-none transition-opacity"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function SectionNavigator() {
  const {
    doc,
    selectedSectionId,
    validationErrors,
    setSelectedSectionId,
    addSection,
    removeSection,
    reorderSections,
    toggleVisibility,
    resetToSample,
    clearAll,
  } = useDocumentStore();

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const sections = doc?.sections ?? [];
  const existingPresetIds = sections.map((s) => s.preset as string);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderSections(String(active.id), String(over.id));
    }
  };

  return (
    <aside
      className="flex flex-col h-full bg-pure-white border-r border-border-hairline overflow-hidden"
      aria-label="Section navigator"
    >
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-border-hairline flex items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="font-headline text-label-lg text-deep-evergreen">Sections</h2>
          <p className="text-[10px] text-secondary-text mt-0.5">{sections.length} section{sections.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex items-center gap-1">
          {/* Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((p) => !p)}
              aria-label="More options"
              aria-expanded={menuOpen}
              className="p-1 rounded text-secondary-text hover:text-primary-teal focus-visible:ring-2 focus-visible:ring-primary-teal focus:outline-none"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                  aria-hidden
                />
                <div className="absolute right-0 top-full mt-1 z-20 w-44 bg-pure-white border border-border-hairline rounded-lg shadow-paper overflow-hidden text-xs">
                  <button
                    type="button"
                    className="w-full px-3 py-2 text-left text-main-text hover:bg-soft-mint hover:text-primary-teal flex items-center gap-2 transition-colors"
                    onClick={() => { resetToSample(); setMenuOpen(false); }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset to sample
                  </button>
                  <button
                    type="button"
                    className="w-full px-3 py-2 text-left text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                    onClick={() => { clearAll(); setMenuOpen(false); }}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Clear all
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Section list */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1 no-scrollbar">
        {sections.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-xs text-secondary-text italic">No sections yet.</p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={sections.map((s) => s.id)}
              strategy={verticalListSortingStrategy}
            >
              {sections.map((section) => (
                <SectionRow
                  key={section.id}
                  section={section}
                  isSelected={section.id === selectedSectionId}
                  hasErrors={!!(validationErrors[section.id]?.length)}
                  onSelect={() => setSelectedSectionId(section.id)}
                  onToggleVisibility={() => toggleVisibility(section.id)}
                  onDelete={() => {
                    if (window.confirm(`Delete "${section.title}"?`)) {
                      removeSection(section.id);
                    }
                  }}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Footer */}
      <div className="px-2 py-2 border-t border-border-hairline shrink-0 space-y-2">
        <button
          type="button"
          onClick={() => setAddDialogOpen(true)}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary-teal text-on-primary-teal text-xs font-semibold hover:bg-secondary-teal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-teal focus-visible:ring-offset-1"
        >
          <Plus className="w-3.5 h-3.5" />
          Add section
        </button>
      </div>

      <AddSectionDialog
        isOpen={addDialogOpen}
        onClose={() => setAddDialogOpen(false)}
        existingPresetIds={existingPresetIds}
        onAddSection={(section) => addSection(section)}
      />
    </aside>
  );
}
