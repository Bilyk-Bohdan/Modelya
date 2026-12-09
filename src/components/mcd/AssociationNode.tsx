import { memo } from "react";
import type { Node, NodeProps } from "@xyflow/react";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { EdgeHandles } from "@/components/canvas/EdgeHandles";
import type { McdAssociation } from "@/core";

export interface AssociationNodeData extends Record<string, unknown> {
  association: McdAssociation;
  errorCount: number;
  warningCount: number;
}

export type AssociationFlowNode = Node<AssociationNodeData, "mcdAssociation">;

function AssociationNodeComponent({
  data,
  selected,
}: NodeProps<AssociationFlowNode>) {
  const { association, errorCount, warningCount } = data;
  const hasAttributes = association.attributes.length > 0;

  return (
    <div
      className={`group relative overflow-hidden border bg-elevated shadow-surface transition-shadow ${
        hasAttributes
          ? "min-w-[148px] max-w-[220px] rounded-xl"
          : "min-w-[96px] max-w-[190px] rounded-full"
      } ${
        selected
          ? "border-merise-association ring-2 ring-merise-association/25"
          : "border-border hover:border-border-strong"
      }`}
    >
      {/* Filet cyan ultra-fin sur le haut si l'association porte des attributs */}
      {hasAttributes && (
        <div
          className="h-[2px] w-full"
          style={{ backgroundColor: "var(--merise-association)" }}
        />
      )}

      <div
        className={`flex items-center justify-center gap-1.5 ${
          hasAttributes
            ? "border-b border-border-subtle px-3 py-1.5"
            : "px-3 py-1"
        }`}
      >
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: "var(--merise-association)" }}
        />
        <span className="truncate text-[11px] font-medium tracking-tight text-foreground">
          {association.name || "Association"}
        </span>
        {errorCount > 0 && (
          <AlertCircle className="h-3 w-3 shrink-0 text-merise-error" />
        )}
        {errorCount === 0 && warningCount > 0 && (
          <AlertTriangle className="h-3 w-3 shrink-0 text-merise-warning" />
        )}
      </div>

      {hasAttributes && (
        <div className="divide-y divide-border-subtle/60 px-2.5 py-1">
          {association.attributes.map((attr) => (
            <div
              key={attr.id}
              className="flex items-center justify-between gap-2 py-0.5 text-[11px]"
            >
              <span className="truncate text-foreground">{attr.name}</span>
              <span className="shrink-0 font-mono text-[10px] text-muted">
                {attr.type}
              </span>
            </div>
          ))}
        </div>
      )}

      <EdgeHandles accentClass="after:bg-merise-association" />
    </div>
  );
}

export const AssociationNode = memo(AssociationNodeComponent);
