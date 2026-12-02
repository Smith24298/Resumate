import React from 'react';
import { RichTextField } from './RichTextField';
import type { Section, RichTextData, RichTextNode } from '../../model/schema';

export interface RichTextFormProps {
  section: Section & { data: RichTextData };
  onChange: (data: RichTextData) => void;
}

export const RichTextForm: React.FC<RichTextFormProps> = ({ section, onChange }) => {
  const handleChange = (val: RichTextNode) => {
    onChange({
      ...section.data,
      body: val,
    });
  };

  return (
    <div className="space-y-2">
      {section.description && (
        <p className="text-xs text-[#65716B]">{section.description}</p>
      )}
      <RichTextField
        value={section.data.body}
        onChange={handleChange}
        ariaLabel={`${section.title} content`}
        placeholder={`Write ${section.title.toLowerCase()} content here...`}
      />
    </div>
  );
};
