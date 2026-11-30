import React from 'react';
import { List, PenLine, Eye } from 'lucide-react';
import { cn } from '../../lib/cn';

export type MobileTab = 'sections' | 'edit' | 'preview';

interface MobileTabsProps {
  activeTab: MobileTab;
  onChange: (tab: MobileTab) => void;
}

const TABS: { id: MobileTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'sections', label: 'Sections', icon: List },
  { id: 'edit', label: 'Edit', icon: PenLine },
  { id: 'preview', label: 'Preview', icon: Eye },
];

export function MobileTabs({ activeTab, onChange }: MobileTabsProps) {
  return (
    <nav
      className="flex border-t border-border-hairline bg-pure-white shrink-0"
      aria-label="Editor tabs"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            aria-pressed={isActive}
            aria-label={tab.label}
            className={cn(
              'flex-1 flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-teal',
              isActive
                ? 'text-primary-teal border-t-2 border-primary-teal bg-soft-mint/40 -mt-px'
                : 'text-secondary-text hover:text-main-text',
            )}
          >
            <Icon className="w-4 h-4" />
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
