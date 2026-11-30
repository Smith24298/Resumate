import React, { useState, useEffect } from 'react';
import { X, Plus, Check, Sparkles, SlidersHorizontal } from 'lucide-react';
import {
  PRESET_SECTIONS,
  createCustomSection,
  createSectionFromPreset,
  type SectionPreset,
} from '../../model/presets';
import { CustomSectionBuilder, type CustomSectionResult } from './CustomSectionBuilder';
import type { Section } from '../../model/schema';

export interface AddSectionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  existingPresetIds: string[];
  onAddSection: (section: Section) => void;
}

export const AddSectionDialog: React.FC<AddSectionDialogProps> = ({
  isOpen,
  onClose,
  existingPresetIds,
  onAddSection,
}) => {
  const [activeTab, setActiveTab] = useState<'presets' | 'custom'>('presets');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectPreset = (preset: SectionPreset) => {
    const section = createSectionFromPreset(preset);
    onAddSection(section);
    onClose();
  };

  const handleCustomSubmit = (custom: CustomSectionResult) => {
    onAddSection(createCustomSection(custom));
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-section-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#102F2A]/40 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-xl shadow-xl max-w-xl w-full max-h-[85vh] flex flex-col border border-[#DCE2DB] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#DCE2DB] bg-white">
          <h2 id="add-section-title" className="text-base font-semibold text-[#102F2A]">
            Add Resume Section
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 text-[#65716B] hover:text-[#1B302B] hover:bg-[#F5F6F2] rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[#176F62]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#DCE2DB] bg-[#F5F6F2]/50 px-5 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('presets')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors focus:outline-none ${
              activeTab === 'presets'
                ? 'border-[#176F62] text-[#176F62]'
                : 'border-transparent text-[#65716B] hover:text-[#1B302B]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Standard Presets
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('custom')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors focus:outline-none ${
              activeTab === 'custom'
                ? 'border-[#176F62] text-[#176F62]'
                : 'border-transparent text-[#65716B] hover:text-[#1B302B]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Custom Section
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1">
          {activeTab === 'presets' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PRESET_SECTIONS.map((preset) => {
                const isAdded = !!preset.singleUse && existingPresetIds.includes(preset.id);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isAdded}
                    onClick={() => handleSelectPreset(preset)}
                    className={`p-3 text-left rounded-lg border transition-all flex flex-col justify-between ${
                      isAdded
                        ? 'opacity-50 cursor-not-allowed bg-[#F5F6F2] border-[#DCE2DB]'
                        : 'bg-white border-[#DCE2DB] hover:border-[#176F62] hover:shadow-xs group'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-[#1B302B] group-hover:text-[#176F62]">
                          {preset.title}
                        </span>
                        {isAdded ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-medium bg-[#DCE2DB] text-[#65716B] rounded">
                            <Check className="w-2.5 h-2.5" /> Added
                          </span>
                        ) : (
                          <Plus className="w-3.5 h-3.5 text-[#65716B] group-hover:text-[#176F62]" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#65716B] line-clamp-2 leading-relaxed">
                        {preset.description}
                      </p>
                    </div>
                    <div className="mt-2 text-[10px] uppercase font-bold tracking-wider text-[#176F62]">
                      {preset.shape}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <CustomSectionBuilder onSubmit={handleCustomSubmit} onCancel={onClose} />
          )}
        </div>
      </div>
    </div>
  );
};
