import React, { useState } from 'react';
import { Layers, List, Tags, AlignLeft, Check } from 'lucide-react';
import type { SectionShape, SectionFieldConfig } from '../../model/schema';

export type CustomSectionShape = Exclude<SectionShape, 'header'>;

export interface CustomSectionResult {
  title: string;
  description?: string;
  shape: CustomSectionShape;
  fieldConfig?: SectionFieldConfig;
}

export interface CustomSectionBuilderProps {
  onSubmit: (result: CustomSectionResult) => void;
  onCancel?: () => void;
}

const SHAPES: Array<{
  id: CustomSectionShape;
  title: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'entries', title: 'Timeline Entries', desc: 'Roles, organizations, dates & details', icon: Layers },
  { id: 'bullets', title: 'Bullet List', desc: 'Simple list of accomplishments or items', icon: List },
  { id: 'grouped', title: 'Grouped Tags', desc: 'Categorized tags like skills or tools', icon: Tags },
  { id: 'richtext', title: 'Freeform Text', desc: 'Open text with bold, italic, links', icon: AlignLeft },
];

export const CustomSectionBuilder: React.FC<CustomSectionBuilderProps> = ({ onSubmit, onCancel }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [shape, setShape] = useState<CustomSectionShape>('entries');
  const [touched, setTouched] = useState(false);
  const [fields, setFields] = useState<Record<string, { enabled: boolean; label: string }>>({
    subtitle: { enabled: true, label: 'Organization / Subtitle' },
    location: { enabled: true, label: 'Location' },
    dates: { enabled: true, label: 'Dates' },
    body: { enabled: true, label: 'Description' },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!title.trim()) return;

    let fieldConfig: SectionFieldConfig | undefined;
    if (shape === 'entries') {
      const hidden = Object.keys(fields).filter((k) => !fields[k].enabled);
      const labels: Record<string, string> = { title: 'Title / Role' };
      Object.entries(fields).forEach(([k, v]) => {
        if (v.enabled && v.label.trim()) labels[k] = v.label.trim();
      });
      fieldConfig = { hidden, labels };
    }
    onSubmit({ title: title.trim(), description: description.trim() || undefined, shape, fieldConfig });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-[#1B302B] mb-1">
          Section Name <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="e.g. Volunteer Experience, Publications"
          className={`w-full px-3 py-2 text-sm text-[#1B302B] bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#176F62] ${
            touched && !title.trim() ? 'border-red-500' : 'border-[#DCE2DB]'
          }`}
        />
        {touched && !title.trim() && <span className="text-[11px] text-red-500 mt-1 block">Please enter a section name</span>}
      </div>

      <div>
        <label className="block text-xs font-medium text-[#1B302B] mb-1">Short Description (optional)</label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Community involvement and open source contributions"
          className="w-full px-3 py-1.5 text-xs text-[#1B302B] bg-white border border-[#DCE2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#176F62]"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#1B302B] mb-1.5">Choose Content Format</label>
        <div className="grid grid-cols-2 gap-2">
          {SHAPES.map((s) => {
            const Icon = s.icon;
            const isSelected = shape === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setShape(s.id)}
                className={`p-2.5 text-left rounded-lg border transition-all flex flex-col justify-between ${
                  isSelected ? 'border-[#176F62] bg-[#E8F3ED]/60 ring-1 ring-[#176F62]' : 'border-[#DCE2DB] bg-white hover:border-[#65BCA6]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <Icon className={`w-4 h-4 ${isSelected ? 'text-[#176F62]' : 'text-[#65716B]'}`} />
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#176F62]" />}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#1B302B]">{s.title}</div>
                  <div className="text-[10px] text-[#65716B] leading-tight mt-0.5">{s.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {shape === 'entries' && (
        <div className="p-3 bg-[#F5F6F2]/70 border border-[#DCE2DB] rounded-lg space-y-2">
          <span className="text-xs font-semibold text-[#1B302B]">Configure Entry Fields</span>
          <div className="space-y-1.5">
            {Object.entries(fields).map(([key, config]) => (
              <div key={key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id={`field_${key}`}
                  checked={config.enabled}
                  onChange={() => setFields((p) => ({ ...p, [key]: { ...p[key], enabled: !p[key].enabled } }))}
                  className="rounded text-[#176F62] focus:ring-[#176F62]"
                />
                <label htmlFor={`field_${key}`} className="text-xs text-[#1B302B] capitalize w-20 shrink-0 cursor-pointer">
                  {key}
                </label>
                {config.enabled && (
                  <input
                    type="text"
                    value={config.label}
                    onChange={(e) => setFields((p) => ({ ...p, [key]: { ...p[key], label: e.target.value } }))}
                    placeholder="Custom label..."
                    className="flex-1 px-2 py-1 text-xs bg-white border border-[#DCE2DB] rounded focus:outline-none focus:ring-1 focus:ring-[#176F62]"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mini live preview */}
      <div className="p-2.5 border border-[#DCE2DB] bg-[#F5F6F2]/40 rounded-lg">
        <span className="text-[10px] uppercase font-bold tracking-wider text-[#65716B] block mb-1">Live Preview</span>
        <div className="text-xs font-bold text-[#102F2A] border-b border-[#DCE2DB] pb-1">{title.trim() || 'Custom Section Title'}</div>
        <div className="mt-1.5 text-[11px] text-[#65716B]">
          {shape === 'entries' && (
            <div className="space-y-0.5">
              <div className="font-semibold text-[#1B302B]">
                Title / Role
                {fields.subtitle.enabled && <span className="font-normal text-[#65716B]"> at Acme Corp</span>}
                {fields.dates.enabled && <span className="font-normal text-[#65716B]"> • 2023 - Present</span>}
              </div>
              {fields.location.enabled && <div className="text-[10px] text-[#65716B]">City, State</div>}
              {fields.body.enabled && <div className="text-[10px] text-[#1B302B] italic">• Key responsibility or achievement</div>}
            </div>
          )}
          {shape === 'bullets' && (
            <ul className="list-disc list-inside space-y-0.5 text-[#1B302B]">
              <li>First accomplishment or certification</li>
              <li>Second notable highlight or metric</li>
            </ul>
          )}
          {shape === 'grouped' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-medium text-[#1B302B]">Category:</span>
              <span className="px-2 py-0.5 rounded-full bg-[#E8F3ED] text-[#176F62] text-[10px]">Skill A</span>
              <span className="px-2 py-0.5 rounded-full bg-[#E8F3ED] text-[#176F62] text-[10px]">Skill B</span>
            </div>
          )}
          {shape === 'richtext' && (
            <p className="leading-relaxed">This section will contain formatted freeform text, summary paragraphs, or narrative statements.</p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        {onCancel && (
          <button type="button" onClick={onCancel} className="px-3 py-1.5 text-xs font-medium text-[#65716B] hover:text-[#1B302B] rounded-lg transition-colors">
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="px-4 py-1.5 text-xs font-semibold text-white bg-[#176F62] hover:bg-[#102F2A] rounded-lg shadow-xs transition-colors focus:ring-2 focus:ring-[#176F62] focus:outline-none"
        >
          Create Section
        </button>
      </div>
    </form>
  );
};
