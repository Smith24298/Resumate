import React from 'react';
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
import { GripVertical, Trash2, Plus } from 'lucide-react';
import { RichTextField } from './RichTextField';
import type { Section, BulletsData, BulletItem, RichTextNode } from '../../model/schema';

export interface BulletsFormProps {
  section: Section & { data: BulletsData };
  onChange: (data: BulletsData) => void;
}

interface BulletRowProps {
  item: BulletItem;
  ariaLabel: string;
  onUpdate: (content: RichTextNode) => void;
  onDelete: () => void;
}

const BulletRow: React.FC<BulletRowProps> = ({ item, ariaLabel, onUpdate, onDelete }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const content = item.text;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-start gap-2 p-2 bg-[#F5F6F2]/60 border border-[#DCE2DB] rounded-lg transition-all"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder bullet"
        className="cursor-grab text-[#65716B] hover:text-[#176F62] p-1.5 mt-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#176F62]"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      <div className="flex-1 min-w-0">
        <RichTextField
          value={content}
          onChange={onUpdate}
          ariaLabel={ariaLabel}
          placeholder="Describe certification, award, or bullet point..."
          className="border-0 shadow-none focus-within:ring-1"
        />
      </div>

      <button
        type="button"
        onClick={onDelete}
        aria-label="Delete bullet item"
        className="p-1.5 mt-1 text-[#65716B] hover:text-red-500 hover:bg-red-50 rounded transition-colors focus:ring-2 focus:ring-red-400 focus:outline-none"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
};

export const BulletsForm: React.FC<BulletsFormProps> = ({ section, onChange }) => {
  const items = section.data.items || [];

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = items.findIndex((i) => i.id === active.id);
      const newIndex = items.findIndex((i) => i.id === over.id);
      onChange({ ...section.data, items: arrayMove(items, oldIndex, newIndex) });
    }
  };

  const addBullet = () => {
    const id = `bullet_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newItem: BulletItem = {
      id,
      text: { type: 'doc', content: [{ type: 'paragraph' }] },
    };
    onChange({ ...section.data, items: [...items, newItem] });
  };

  const updateBullet = (id: string, text: RichTextNode) => {
    const updated = items.map((item) =>
      item.id === id ? { ...item, text } : item
    );
    onChange({ ...section.data, items: updated });
  };

  const deleteBullet = (id: string) => {
    onChange({ ...section.data, items: items.filter((i) => i.id !== id) });
  };

  return (
    <div className="space-y-3">
      {section.description && (
        <p className="text-xs text-[#65716B]">{section.description}</p>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {items.map((item, index) => (
              <BulletRow
                key={item.id}
                item={item}
                ariaLabel={`${section.title} item ${index + 1}`}
                onUpdate={(content) => updateBullet(item.id, content)}
                onDelete={() => deleteBullet(item.id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {items.length === 0 && (
        <p className="text-xs text-[#65716B] italic py-2">No bullet points added yet.</p>
      )}

      <button
        type="button"
        onClick={addBullet}
        className="w-full py-2 px-3 border border-dashed border-[#DCE2DB] hover:border-[#176F62] rounded-lg text-xs font-medium text-[#176F62] hover:bg-[#E8F3ED]/40 flex items-center justify-center gap-1.5 transition-colors focus:ring-2 focus:ring-[#176F62] focus:outline-none"
      >
        <Plus className="w-3.5 h-3.5" />
        Add Item
      </button>
    </div>
  );
};
