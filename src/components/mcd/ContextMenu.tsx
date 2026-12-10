import { useEffect, useRef } from "react";
import {
  CircleDot,
  Copy,
  GitBranch,
  Layers,
  PlusSquare,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { Position } from "@/core";
import { useT } from "@/lib/i18n";
import type { EditorSelection } from "@/store/projectStore";

export type CanvasContextMenuState =
  | {
      mode: "pane";
      screenX: number;
      screenY: number;
      flowPosition: Position;
    }
  | {
      mode: "node";
      screenX: number;
      screenY: number;
      selection: EditorSelection;
      label: string;
      canDuplicate: boolean;
      canResetPosition: boolean;
    };

interface ContextMenuProps {
  menu: CanvasContextMenuState | null;
  onClose: () => void;
  onAddEntity: (pos: Position) => void;
  onAddAssociation: (pos: Position) => void;
  onAddConstraint: (pos: Position) => void;
  onAddInheritance: (pos: Position) => void;
  onAddGroup: (pos: Position) => void;
  onDuplicate: () => void;
  onResetAssociationPosition: (assocId: string) => void;
  onDelete: () => void;
}

export function ContextMenu({
  menu,
  onClose,
  onAddEntity,
  onAddAssociation,
  onAddConstraint,
  onAddInheritance,
  onAddGroup,
  onDuplicate,
  onResetAssociationPosition,
  onDelete,
}: ContextMenuProps) {
  const { tr } = useT();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  // Keep menu inside viewport bounds
  const left = Math.min(menu.screenX, Math.max(12, window.innerWidth - 236));
  const top = Math.min(menu.screenY, Math.max(12, window.innerHeight - 240));

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Menu contextuel du schéma"
      style={{ left, top }}
      className="fixed z-50 w-56 rounded-xl border border-border bg-elevated/98 p-1.5 shadow-float backdrop-blur-md"
    >
      {menu.mode === "pane" ? (
        <>
          <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-muted uppercase">
            {tr("Créer ici", "Create here")}
          </p>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onAddEntity(menu.flowPosition);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-hover"
          >
            <PlusSquare className="h-3.5 w-3.5 text-merise-entity" />
            {tr("Entité", "Entity")}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onAddAssociation(menu.flowPosition);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-hover"
          >
            <CircleDot className="h-3.5 w-3.5 text-merise-association" />
            Association
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onAddConstraint(menu.flowPosition);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-hover"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-merise-error" />
            {tr("Contrainte logique (XOR…)", "Logical constraint (XOR…)")}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onAddInheritance(menu.flowPosition);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-hover"
          >
            <GitBranch className="h-3.5 w-3.5 text-merise-inheritance" />
            {tr("Héritage", "Inheritance")}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onAddGroup(menu.flowPosition);
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-hover"
          >
            <Layers className="h-3.5 w-3.5 text-accent" />
            {tr("Zone visuelle", "Visual group")}
          </button>
        </>
      ) : (
        <>
          <p className="truncate px-2 py-1 text-[10px] font-semibold tracking-wider text-muted uppercase">
            {menu.label}
          </p>
          {menu.canDuplicate && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onDuplicate();
                onClose();
              }}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-hover"
            >
              <span className="inline-flex items-center gap-2">
                <Copy className="h-3.5 w-3.5 text-secondary" />
                {tr("Dupliquer", "Duplicate")}
              </span>
              <kbd className="rounded bg-subtle px-1 font-mono text-[10px] text-muted">
                ⌘D
              </kbd>
            </button>
          )}
          {menu.canResetPosition && menu.selection.kind === "association" && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onResetAssociationPosition(menu.selection.id);
                onClose();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-hover"
            >
              <RotateCcw className="h-3.5 w-3.5 text-secondary" />
              {tr("Recentrer automatiquement", "Auto-recenter")}
            </button>
          )}
          <div className="my-1 h-px bg-border-subtle" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDelete();
              onClose();
            }}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-merise-error transition-colors hover:bg-hover"
          >
            <span className="inline-flex items-center gap-2">
              <Trash2 className="h-3.5 w-3.5" />
              {tr("Supprimer", "Delete")}
            </span>
            <kbd className="rounded bg-subtle px-1 font-mono text-[10px] text-muted">
              ⌫
            </kbd>
          </button>
        </>
      )}
    </div>
  );
}
