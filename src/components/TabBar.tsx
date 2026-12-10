import { FileCode2, Plus, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { DocumentTab } from "@/store/projectStore";

interface TabBarProps {
  tabs: DocumentTab[];
  activeTabId: string;
  showWelcome: boolean;
  lastAutosavedAt: string | null;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
}

export function TabBar({
  tabs,
  activeTabId,
  showWelcome,
  lastAutosavedAt,
  onSelectTab,
  onCloseTab,
  onNewTab,
}: TabBarProps) {
  const { tr } = useT();
  return (
    <div
      role="tablist"
      aria-label={tr("Projets ouverts", "Open projects")}
      className="flex h-9 shrink-0 items-center justify-between border-b border-border-subtle bg-subtle px-2"
    >
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = !showWelcome && tab.tabId === activeTabId;
          return (
            <div
              key={tab.tabId}
              role="tab"
              aria-selected={isActive}
              className={`group flex max-w-[220px] shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors ${
                isActive
                  ? "border-border bg-surface font-medium text-foreground shadow-surface"
                  : "border-transparent text-secondary hover:bg-hover hover:text-foreground"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTab(tab.tabId)}
                className="flex min-w-0 items-center gap-1.5 text-left focus:outline-none"
                title={tab.filePath ?? tab.project.name}
              >
                <FileCode2 className="h-3 w-3 shrink-0 text-muted" />
                <span className="truncate">{tab.project.name}</span>
                {tab.isDirty && (
                  <span
                    aria-label={tr(
                      "Modifications non enregistrées",
                      "Unsaved changes",
                    )}
                    title={tr(
                      "Modifications non enregistrées",
                      "Unsaved changes",
                    )}
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onCloseTab(tab.tabId);
                }}
                aria-label={`${tr("Fermer", "Close")} ${tab.project.name}`}
                className="ml-0.5 rounded p-0.5 text-muted opacity-60 transition-opacity hover:bg-hover hover:text-foreground group-hover:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onNewTab}
          aria-label={tr("Nouvel onglet", "New tab")}
          title={tr("Nouveau schéma (⌘N / Ctrl+N)", "New schema (⌘N / Ctrl+N)")}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-foreground"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {lastAutosavedAt && (
        <span className="hidden shrink-0 px-2 text-[10px] text-muted sm:inline">
          {tr("Autosave actif", "Autosave active")}
        </span>
      )}
    </div>
  );
}
