import React, { useId, useMemo, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { RichTextField } from './RichTextField';
import { formatDateRange } from '../../model/normalize';
import { validateEntry } from '../../model/validation';
import type { DateRange, EntryItem, SectionFieldConfig } from '../../model/schema';

export interface EntryCardProps {
  entry: EntryItem;
  isExpanded: boolean;
  fieldConfig?: SectionFieldConfig;
  onToggleExpand: () => void;
  onUpdate: (patch: Partial<EntryItem>) => void;
  onDelete: () => void;
}

export const EntryCard: React.FC<EntryCardProps> = ({
  entry,
  isExpanded,
  fieldConfig,
  onToggleExpand,
  onUpdate,
  onDelete,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: entry.id,
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const idPrefix = useId().replaceAll(':', '');

  const labels = {
    title: fieldConfig?.labels?.title || 'Title / Role',
    subtitle: fieldConfig?.labels?.subtitle || 'Organization / Company',
    location: fieldConfig?.labels?.location || 'Location',
    dates: fieldConfig?.labels?.dates || 'Dates',
    body: fieldConfig?.labels?.body || 'Description',
  };
  const isHidden = (field: string) => Boolean(fieldConfig?.hidden?.includes(field));

  const errors = useMemo(() => validateEntry(entry), [entry]);
  const titleError = errors[`items.${entry.id}.title`];
  const dateError = errors[`items.${entry.id}.end`];

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const range: DateRange = entry.dateRange ?? { start: null, end: null, current: false };
  const updateRange = (patch: Partial<DateRange>) =>
    onUpdate({ dateRange: { ...range, ...patch } });

  const formattedDates = formatDateRange(range);
  const dateText = formattedDates ? ` • ${formattedDates}` : '';

  const inputClass =
    'w-full px-3 py-1.5 text-xs text-[#1B302B] bg-white border border-[#DCE2DB] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#176F62]';
  const handleBlur = (field: string) => setTouched((previous) => ({ ...previous, [field]: true }));
  const fieldId = (field: string) => `${idPrefix}-${field}`;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="bg-white border border-[#DCE2DB] rounded-lg shadow-xs overflow-hidden transition-all"
    >
      <div className="flex items-center gap-2 px-3 py-2.5 bg-[#F5F6F2]/70 border-b border-[#DCE2DB]/70 select-none">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
          className="cursor-grab text-[#65716B] hover:text-[#176F62] p-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#176F62]"
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex-1 text-left flex items-center justify-between text-xs font-medium text-[#1B302B] hover:text-[#176F62] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#176F62] truncate"
        >
          <span className="truncate pr-2">
            {entry.title || 'Untitled Entry'}
            <span className="font-normal text-[#65716B]">
              {entry.subtitle ? ` at ${entry.subtitle}` : ''}
              {dateText}
            </span>
          </span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" />
          )}
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label="Delete entry"
          className="p-1 text-[#65716B] hover:text-red-500 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {isExpanded && (
        <div className="p-3.5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!isHidden('title') && (
              <div>
                <label htmlFor={fieldId('title')} className="block text-[11px] font-medium text-[#1B302B] mb-1">
                  {labels.title} <span className="text-red-500">*</span>
                </label>
                <input
                  id={fieldId('title')}
                  type="text"
                  value={entry.title || ''}
                  onChange={(event) => onUpdate({ title: event.target.value })}
                  onBlur={() => handleBlur('title')}
                  placeholder={labels.title}
                  aria-invalid={Boolean(touched.title && titleError)}
                  className={`${inputClass} ${touched.title && titleError ? 'border-red-500' : ''}`}
                />
                {touched.title && titleError && (
                  <span className="text-[10px] text-red-500 mt-0.5 block">{titleError}</span>
                )}
              </div>
            )}

            {!isHidden('subtitle') && (
              <div>
                <label htmlFor={fieldId('subtitle')} className="block text-[11px] font-medium text-[#1B302B] mb-1">
                  {labels.subtitle}
                </label>
                <input
                  id={fieldId('subtitle')}
                  type="text"
                  value={entry.subtitle || ''}
                  onChange={(event) => onUpdate({ subtitle: event.target.value })}
                  placeholder={labels.subtitle}
                  className={inputClass}
                />
              </div>
            )}

            {!isHidden('location') && (
              <div>
                <label htmlFor={fieldId('location')} className="block text-[11px] font-medium text-[#1B302B] mb-1">
                  {labels.location}
                </label>
                <input
                  id={fieldId('location')}
                  type="text"
                  value={entry.location || ''}
                  onChange={(event) => onUpdate({ location: event.target.value })}
                  placeholder={labels.location}
                  className={inputClass}
                />
              </div>
            )}

            {!isHidden('dates') && (
              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-[#1B302B]">{labels.dates}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label={`${labels.dates} start`}
                    value={range.start || ''}
                    onChange={(event) =>
                      updateRange({ start: event.target.value.trim() ? event.target.value : null })
                    }
                    onBlur={() => handleBlur('start')}
                    placeholder="Start date (e.g. Sep 2021)"
                    className={inputClass}
                  />
                  {!range.current && (
                    <input
                      type="text"
                      aria-label={`${labels.dates} end`}
                      value={range.end || ''}
                      onChange={(event) =>
                        updateRange({ end: event.target.value.trim() ? event.target.value : null })
                      }
                      onBlur={() => handleBlur('end')}
                      placeholder="End date"
                      aria-invalid={Boolean(touched.end && dateError)}
                      className={`${inputClass} ${touched.end && dateError ? 'border-red-500' : ''}`}
                    />
                  )}
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#65716B] cursor-pointer mt-1">
                  <input
                    type="checkbox"
                    checked={range.current}
                    onChange={(event) => updateRange({ current: event.target.checked })}
                    className="rounded text-[#176F62] focus:ring-[#176F62]"
                  />
                  Currently ongoing / Present
                </label>
                {touched.end && dateError && (
                  <span className="text-[10px] text-red-500 block">{dateError}</span>
                )}
              </div>
            )}
          </div>

          {!isHidden('body') && (
            <div>
              <label className="block text-[11px] font-medium text-[#1B302B] mb-1">
                {labels.body}
              </label>
              <RichTextField
                value={entry.body}
                onChange={(body) => onUpdate({ body })}
                ariaLabel={`${labels.body} for ${entry.title || 'entry'}`}
                placeholder="Bullet points, accomplishments, impact..."
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
