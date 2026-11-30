import React, { useState } from 'react';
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
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { EntryCard } from './EntryCard';
import { createEmptyDoc } from '../../model/richtext';
import type { Section, EntriesData, EntryItem } from '../../model/schema';

export interface EntriesFormProps {
  section: Section & { data: EntriesData };
  onChange: (data: EntriesData) => void;
}

export const EntriesForm: React.FC<EntriesFormProps> = ({ section, onChange }) => {
  const entries = section.data.items;
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() =>
    entries.length > 0 ? { [entries[0].id]: true } : {}
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const updateEntries = (updated: EntryItem[]) => {
    onChange({ ...section.data, items: updated });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = entries.findIndex((e) => e.id === active.id);
      const newIndex = entries.findIndex((e) => e.id === over.id);
      updateEntries(arrayMove(entries, oldIndex, newIndex));
    }
  };

  const addEntry = () => {
    const id = `entry_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newEntry: EntryItem = {
      id,
      title: '',
      dateRange: { start: null, end: null, current: false },
      body: createEmptyDoc(),
    };
    updateEntries([...entries, newEntry]);
    setExpandedIds((prev) => ({ ...prev, [id]: true }));
  };

  const updateEntry = (id: string, patch: Partial<EntryItem>) => {
    updateEntries(entries.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const deleteEntry = (id: string) => {
    updateEntries(entries.filter((e) => e.id !== id));
  };

  return (
    <div className="space-y-3">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={entries.map((e) => e.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2.5">
            {entries.map((entry) => (
              <EntryCard
                key={entry.id}
                entry={entry}
                isExpanded={!!expandedIds[entry.id]}
                fieldConfig={section.fieldConfig}
                onToggleExpand={() => setExpandedIds((p) => ({ ...p, [entry.id]: !p[entry.id] }))}
                onUpdate={(patch) => updateEntry(entry.id, patch)}
                onDelete={() => deleteEntry(entry.id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <button
        type="button"
        onClick={addEntry}
        className="w-full py-2 px-3 border border-dashed border-[#DCE2DB] hover:border-[#176F62] rounded-lg text-xs font-medium text-[#176F62] hover:bg-[#E8F3ED]/40 flex items-center justify-center gap-1.5 transition-colors focus:ring-2 focus:ring-[#176F62] focus:outline-none"
      >
        <Plus className="w-3.5 h-3.5" />
        Add Entry
      </button>
    </div>
  );
};
