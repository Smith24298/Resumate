import { useState, useRef } from "react";
import { useDocumentStore } from "../../store/documentStore";
import { SectionNavigator } from "./SectionNavigator";
import { SectionFormPanel } from "./SectionFormPanel";
import { PreviewPanel } from "../preview/PreviewPanel";
import { MobileTabs, type MobileTab } from "./MobileTabs";
import { EditorTopBar } from "../editor/EditorTopBar";

export function EditorShell({ resumeId }: { resumeId: string }) {
  const doc = useDocumentStore((state) => state.doc);
  const touchedSectionIds = useDocumentStore((state) => state.touchedSectionIds);
  const showAllErrors = useDocumentStore((state) => state.showAllErrors);
  const [mobileTab, setMobileTab] = useState<MobileTab>("edit");

  const [sidebarWidth, setSidebarWidth] = useState(280);
  const [previewWidth, setPreviewWidth] = useState(700);

  const resizeRef = useRef<{
    type: "sidebar" | "preview";
    startX: number;
    startWidth: number;
  } | null>(null);

  const handleResizeStart = (
    type: "sidebar" | "preview",
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    event.preventDefault();

    resizeRef.current = {
      type,
      startX: event.clientX,
      startWidth: type === "sidebar" ? sidebarWidth : previewWidth,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleResizeMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = resizeRef.current;
    if (!drag) return;

    const delta = event.clientX - drag.startX;

    if (drag.type === "sidebar") {
      setSidebarWidth(Math.min(320, Math.max(180, drag.startWidth + delta)));
    } else {
      setPreviewWidth(Math.min(800, Math.max(300, drag.startWidth - delta)));
    }
  };

  const handleResizeEnd = () => {
    resizeRef.current = null;
  };

  if (!doc) return null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-warm-off-white">
      <EditorTopBar resumeId={resumeId} />

      {/* Desktop: Resizable workspace */}
      <div className="hidden flex-1 overflow-hidden xl:flex">
        {/* Sections sidebar */}
        <div
          className="shrink-0 overflow-hidden"
          style={{ width: sidebarWidth }}
        >
          <SectionNavigator />
        </div>

        {/* Sidebar resize handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sections panel"
          onPointerDown={(e) => handleResizeStart("sidebar", e)}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeEnd}
          onDoubleClick={() => setSidebarWidth(240)}
          className="group z-10 w-1 shrink-0 cursor-col-resize touch-none
      bg-border-hairline hover:bg-primary/50
      active:bg-primary transition-colors"
        />

        {/* Main editor */}
        <div className="min-w-0 flex-1 overflow-hidden">
          <SectionFormPanel />
        </div>

        {/* Preview resize handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize preview panel"
          onPointerDown={(e) => handleResizeStart("preview", e)}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeEnd}
          onDoubleClick={() => setPreviewWidth(420)}
          className="group z-10 w-1 shrink-0 cursor-col-resize touch-none
      bg-border-hairline hover:bg-primary/50
      active:bg-primary transition-colors"
        />

        {/* Preview */}
        <div
          className="shrink-0 border-l border-border-hairline"
          style={{ width: previewWidth }}
        >
          <div className="h-full min-w-0 p-3 overflow-x-auto">
            <PreviewPanel
              document={doc}
              className="h-full min-w-0"
              touchedSectionIds={touchedSectionIds}
              showAllErrors={showAllErrors}
            />
          </div>
        </div>
      </div>

      {/* Mobile and tablet: Tab-based workspace */}
      <div className="flex flex-1 flex-col overflow-hidden xl:hidden">
        <div className="min-h-0 flex-1 overflow-hidden">
          {mobileTab === "sections" && (
            <div className="h-full overflow-hidden">
              <SectionNavigator />
            </div>
          )}

          {mobileTab === "edit" && (
            <div className="h-full overflow-y-auto">
              <SectionFormPanel />
            </div>
          )}

          {mobileTab === "preview" && (
            <div className="h-full overflow-auto p-3">
              <PreviewPanel
                document={doc}
                className="min-h-[60vh] w-full"
                touchedSectionIds={touchedSectionIds}
                showAllErrors={showAllErrors}
              />
            </div>
          )}
        </div>

        <MobileTabs activeTab={mobileTab} onChange={setMobileTab} />
      </div>
    </div>
  );
}
