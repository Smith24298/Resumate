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
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2, Plus, X } from 'lucide-react';
import type { Section, GroupedData, GroupItem } from '../../model/schema';

export interface GroupedFormProps {
  section: Section & { data: GroupedData };
  onChange: (data: GroupedData) => void;
}

interface GroupCardProps {
  group: GroupItem;
  onUpdate: (patch: Partial<GroupItem>) => void;
  onDelete: () => void;
}

const GroupCard: React.FC<GroupCardProps> = ({ group, onUpdate, onDelete }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: group.id,
  });
  const [inputValue, setInputValue] = useState('');

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const addValues = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
    onUpdate({ values: Array.from(new Set([...(group.values || []), ...parts])) });
    setInputValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addValues(inputValue);
    }
  };

  return (
    <div ref={setNodeRef} style={style} className="p-3 bg-white border border-[#DCE2DB] rounded-lg space-y-2.5 transition-all">
      <div className="flex items-center gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder group"
          className="cursor-grab text-[#65716B] hover:text-[#176F62] p-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#176F62]"
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <input
          type="text"
          value={group.label || ''}
          onChange={(e) => onUpdate({ label: e.target.value })}
          aria-label="Group name"
          placeholder="Group name (e.g. Languages, Frontend)"
          className="flex-1 px-2.5 py-1.5 text-xs font-semibold text-[#1B302B] bg-[#F5F6F2]/50 border border-[#DCE2DB] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#176F62]"
        />
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${group.label || 'group'}`}
          className="p-1 text-[#65716B] hover:text-red-500 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-2 pl-6">
        <div className="flex flex-wrap gap-1.5 items-center">
          {(group.values || []).map((val, idx) => (
            <span
              key={`${group.id}_val_${idx}`}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium bg-[#E8F3ED] text-[#176F62] rounded-full border border-[#65BCA6]/30"
            >
              <span>{val}</span>
              <button
                type="button"
                onClick={() => onUpdate({ values: (group.values || []).filter((_, i) => i !== idx) })}
                aria-label={`Remove ${val}`}
                className="rounded hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}

          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={() => addValues(inputValue)}
            aria-label={`Values for ${group.label || 'group'}`}
            placeholder="Type and press Enter or comma..."
            className="flex-1 min-w-[150px] px-2 py-1 text-xs text-[#1B302B] bg-transparent border-b border-[#DCE2DB] focus:outline-none focus:border-[#176F62] focus-visible:ring-2 focus-visible:ring-[#176F62]/40"
          />
        </div>
      </div>
    </div>
  );
};

export const GroupedForm: React.FC<GroupedFormProps> = ({ section, onChange }) => {
  const groups = section.data.groups || [];

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = groups.findIndex((g) => g.id === active.id);
      const newIndex = groups.findIndex((g) => g.id === over.id);
      onChange({ ...section.data, groups: arrayMove(groups, oldIndex, newIndex) });
    }
  };

  const addGroup = () => {
    const id = `group_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    onChange({ ...section.data, groups: [...groups, { id, label: '', values: [] }] });
  };

  return (
    <div className="space-y-3">
      {section.description && <p className="text-xs text-[#65716B]">{section.description}</p>}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={groups.map((g) => g.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2.5">
            {groups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                onUpdate={(patch) =>
                  onChange({
                    ...section.data,
                    groups: groups.map((g) => (g.id === group.id ? { ...g, ...patch } : g)),
                  })
                }
                onDelete={() => onChange({ ...section.data, groups: groups.filter((g) => g.id !== group.id) })}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {groups.length === 0 && <p className="text-xs text-[#65716B] italic py-2">No groups or categories added yet.</p>}

      <button
        type="button"
        onClick={addGroup}
        className="w-full py-2 px-3 border border-dashed border-[#DCE2DB] hover:border-[#176F62] rounded-lg text-xs font-medium text-[#176F62] hover:bg-[#E8F3ED]/40 flex items-center justify-center gap-1.5 transition-colors focus:ring-2 focus:ring-[#176F62] focus:outline-none"
      >
        <Plus className="w-3.5 h-3.5" />
        Add Group
      </button>
    </div>
  );
};
