import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { AlertCircle, AlertTriangle } from "lucide-react";
import type { McdAssociation } from "@/core";

export interface AssociationNodeData extends Record<string, unknown> {
  association: McdAssociation;
  errorCount: number;
  warningCount: number;
}

export type AssociationFlowNode = Node<AssociationNodeData, "mcdAssociation">;

const HANDLE_CLASS =
  "!h-2.5 !w-2.5 !border-2 !border-elevated !bg-merise-association opacity-60 transition-opacity group-hover:opacity-100";

function AssociationNodeComponent({
  data,
  selected,
}: NodeProps<AssociationFlowNode>) {
  const { association, errorCount, warningCount } = data;
  const hasAttributes = association.attributes.length > 0;

  return (
    <div
      className={`group min-w-[126px] max-w-[220px] border bg-elevated shadow-float transition-shadow ${
        hasAttributes ? "rounded-2xl" : "rounded-full"
      } ${
        selected
          ? "border-merise-association ring-2 ring-merise-association/30"
          : "border-border hover:border-border-strong"
      }`}
    >
      <div
        className={`flex items-center justify-center gap-1.5 px-4 py-2 ${
          hasAttributes
            ? "rounded-t-2xl border-b border-border-subtle"
            : "rounded-full"
        }`}
        style={{ backgroundColor: "var(--merise-association-soft)" }}
      >
        <span className="truncate text-xs font-semibold text-foreground">
          {association.name || "Association"}
        </span>
        {errorCount > 0 && (
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-merise-error" />
        )}
        {errorCount === 0 && warningCount > 0 && (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-merise-warning" />
        )}
      </div>

      {hasAttributes && (
        <div className="divide-y divide-border-subtle/60 px-3 py-1.5">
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

      <Handle
        type="source"
        position={Position.Top}
        id="top"
        className={HANDLE_CLASS}
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className={HANDLE_CLASS}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className={HANDLE_CLASS}
      />
      <Handle
        type="source"
        position={Position.Left}
        id="left"
        className={HANDLE_CLASS}
      />
    </div>
  );
}

export const AssociationNode = memo(AssociationNodeComponent);
