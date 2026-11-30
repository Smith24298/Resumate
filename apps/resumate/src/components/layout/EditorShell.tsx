import { useState } from 'react';
import { useDocumentStore } from '../../store/documentStore';
import { SectionNavigator } from './SectionNavigator';
import { SectionFormPanel } from './SectionFormPanel';
import { PreviewPanel } from '../preview/PreviewPanel';
import { MobileTabs, type MobileTab } from './MobileTabs';
import { EditorTopBar } from '../editor/EditorTopBar';

export function EditorShell({ resumeId }: { resumeId: string }) {
  const doc = useDocumentStore((state) => state.doc);
  const [mobileTab, setMobileTab] = useState<MobileTab>('edit');

  if (!doc) return null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-warm-off-white">
      <EditorTopBar resumeId={resumeId} />

      {/* Desktop: three-panel layout */} 
      <div className="hidden flex-1 overflow-hidden lg:flex">
        <div className="w-56 shrink-0 overflow-hidden xl:w-64">
          <SectionNavigator />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden border-x border-border-hairline">
          <SectionFormPanel />
        </div>
        <div className="w-[420px]    shrink-0 overflow-hidden p-3 xl:w-[480px] 2xl:w-[560px]">
          <PreviewPanel document={doc} className="h-full" />
        </div>
      </div>

      {/* Mobile: single column with tab bar */}
      <div className="flex flex-1 flex-col overflow-hidden lg:hidden">
        <div className="flex-1 overflow-hidden">
          {mobileTab === 'sections' && (
            <div className="h-full overflow-hidden">
              <SectionNavigator />
            </div>
          )}
          {mobileTab === 'edit' && (
            <div className="h-full overflow-hidden">
              <SectionFormPanel />
            </div>
          )}
          {mobileTab === 'preview' && (
            <div className="h-full overflow-auto p-3">
              <PreviewPanel document={doc} className="min-h-[700px]" />
            </div>
          )}
        </div>
        <MobileTabs activeTab={mobileTab} onChange={setMobileTab} />
      </div>
    </div>
  );
}
