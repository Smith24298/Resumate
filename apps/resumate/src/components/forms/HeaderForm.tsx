import React, { useId, useState } from 'react';
import { Plus, Trash2, ExternalLink } from 'lucide-react';
import { isSafeHref, type Section, type HeaderData, type HeaderLink } from '../../model/schema';
import { isValidEmail } from '../../model/validation';

export interface HeaderFormProps {
  section: Section & { data: HeaderData };
  onChange: (data: HeaderData) => void;
}

export const HeaderForm: React.FC<HeaderFormProps> = ({ section, onChange }) => {
  const data = section.data;
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const idPrefix = useId().replaceAll(':', '');

  const handleBlur = (field: string) => setTouched((p) => ({ ...p, [field]: true }));
  const updateField = <K extends keyof HeaderData>(key: K, value: HeaderData[K]) =>
    onChange({ ...data, [key]: value });

  const addLink = () => {
    const newLink: HeaderLink = {
      id: `link_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      label: '',
      url: '',
    };
    onChange({ ...data, links: [...(data.links || []), newLink] });
  };

  const updateLink = (id: string, patch: Partial<HeaderLink>) => {
    onChange({ ...data, links: (data.links || []).map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  };

  const removeLink = (id: string) => {
    onChange({ ...data, links: (data.links || []).filter((l) => l.id !== id) });
  };

  const isUrlValid = (url: string) => !url.trim() || isSafeHref(url);

  const showNameError = touched.fullName && !data.fullName?.trim();
  const showEmailError = touched.email && (!data.email?.trim() || !isValidEmail(data.email));

  const inputBase =
    'w-full px-3 py-2 text-sm text-[#1B302B] bg-white border border-[#DCE2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#176F62] focus:border-transparent transition-all';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${idPrefix}-full-name`} className="block text-xs font-medium text-[#1B302B] mb-1">
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            id={`${idPrefix}-full-name`}
            type="text"
            value={data.fullName || ''}
            onChange={(e) => updateField('fullName', e.target.value)}
            onBlur={() => handleBlur('fullName')}
            placeholder="e.g. Jane Doe"
            className={`${inputBase} ${showNameError ? 'border-red-500 focus:ring-red-400' : ''}`}
          />
          {showNameError && <p className="text-xs text-red-500 mt-1">Full name is required</p>}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-headline`} className="block text-xs font-medium text-[#1B302B] mb-1">Headline</label>
          <input
            id={`${idPrefix}-headline`}
            type="text"
            value={data.headline || ''}
            onChange={(e) => updateField('headline', e.target.value)}
            placeholder="e.g. Senior Software Engineer"
            className={inputBase}
          />
        </div>

        <div>
          <label htmlFor={`${idPrefix}-email`} className="block text-xs font-medium text-[#1B302B] mb-1">
            Email <span className="text-red-500">*</span>
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            value={data.email || ''}
            onChange={(e) => updateField('email', e.target.value)}
            onBlur={() => handleBlur('email')}
            placeholder="jane@example.com"
            className={`${inputBase} ${showEmailError ? 'border-red-500 focus:ring-red-400' : ''}`}
          />
          {showEmailError && (
            <p className="text-xs text-red-500 mt-1">
              {!data.email?.trim() ? 'Email is required' : 'Please enter a valid email address'}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-phone`} className="block text-xs font-medium text-[#1B302B] mb-1">Phone</label>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            value={data.phone || ''}
            onChange={(e) => updateField('phone', e.target.value)}
            placeholder="+1 (555) 000-0000"
            className={inputBase}
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor={`${idPrefix}-location`} className="block text-xs font-medium text-[#1B302B] mb-1">Location</label>
          <input
            id={`${idPrefix}-location`}
            type="text"
            value={data.location || ''}
            onChange={(e) => updateField('location', e.target.value)}
            placeholder="e.g. San Francisco, CA (or Remote)"
            className={inputBase}
          />
        </div>
      </div>

      <div className="pt-2 border-t border-[#DCE2DB]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#1B302B] uppercase tracking-wider">
            Links & Social Profiles
          </span>
          <button
            type="button"
            onClick={addLink}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#176F62] bg-[#E8F3ED] hover:bg-[#d8ece1] rounded-lg transition-colors focus:ring-2 focus:ring-[#176F62] focus:outline-none"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Link
          </button>
        </div>

        {(!data.links || data.links.length === 0) ? (
          <p className="text-xs text-[#65716B] italic py-1">No links added yet.</p>
        ) : (
          <div className="space-y-2">
            {data.links.map((link, index) => {
              const urlKey = `url_${link.id}`;
              const hasUrlError = touched[urlKey] && !isUrlValid(link.url);
              return (
                <div key={link.id} className="flex flex-col sm:flex-row items-start sm:items-center gap-2 bg-[#F5F6F2]/60 p-2 rounded-lg border border-[#DCE2DB]">
                  <input
                    type="text"
                    value={link.label}
                    onChange={(e) => updateLink(link.id, { label: e.target.value })}
                    placeholder="Label (e.g. GitHub)"
                    aria-label={`Link label ${index + 1}`}
                    className="w-full sm:w-1/3 px-2.5 py-1.5 text-xs text-[#1B302B] bg-white border border-[#DCE2DB] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#176F62]"
                  />
                  <div className="w-full sm:flex-1">
                    <input
                      type="url"
                      value={link.url}
                      onChange={(e) => updateLink(link.id, { url: e.target.value })}
                      onBlur={() => handleBlur(urlKey)}
                      placeholder="https://..."
                      aria-label={`Link URL ${index + 1}`}
                      className={`w-full px-2.5 py-1.5 text-xs text-[#1B302B] bg-white border rounded-lg focus:outline-none focus:ring-1 focus:ring-[#176F62] ${
                        hasUrlError ? 'border-red-500' : 'border-[#DCE2DB]'
                      }`}
                    />
                    {hasUrlError && <span className="text-[10px] text-red-500 block mt-0.5">URL should begin with https:// or http://</span>}
                  </div>
                  {link.url && isUrlValid(link.url) && (
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className="p-1.5 text-[#65716B] hover:text-[#176F62] rounded" aria-label="Open link in new tab">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => removeLink(link.id)}
                    aria-label={`Remove ${link.label || 'link'}`}
                    className="p-1.5 text-[#65716B] hover:text-red-500 hover:bg-red-50 rounded transition-colors focus:ring-2 focus:ring-red-400 focus:outline-none"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
