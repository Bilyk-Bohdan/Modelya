import { memo, useState } from "react";
import {
  NodeToolbar,
  Position,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Link2,
  Trash2,
} from "lucide-react";
import { EdgeHandles } from "@/components/canvas/EdgeHandles";
import type { LogicalConstraintOperator, McdConstraint } from "@/core";
import { useProjectStore } from "@/store/projectStore";

export interface ConstraintNodeData extends Record<string, unknown> {
  constraint: McdConstraint;
  errorCount: number;
  warningCount: number;
}

export type ConstraintFlowNode = Node<ConstraintNodeData, "mcdConstraint">;

const OPERATORS: Array<{
  value: LogicalConstraintOperator;
  short: string;
  title: string;
}> = [
  { value: "XOR", short: "XOR", title: "OU exclusif — exactement une association" },
  { value: "OR", short: "OR", title: "OU inclusif — au moins une association" },
  { value: "AND", short: "AND", title: "ET simultané — toutes ensemble" },
  {
    value: "EXCLUSION",
    short: "EXCL",
    title: "Exclusion mutuelle — au plus une association",
  },
  {
    value: "INCLUSION",
    short: "⇒",
    title: "Inclusion — la source implique la cible",
  },
];

function formatConstraintBadge(op: LogicalConstraintOperator): string {
  switch (op) {
    case "EXCLUSION":
      return "EXCL";
    case "INCLUSION":
      return "⇒";
    default:
      return op;
  }
}

function ConstraintNodeComponent({
  data,
  selected,
}: NodeProps<ConstraintFlowNode>) {
  const { constraint, errorCount, warningCount } = data;
  const [linkOpen, setLinkOpen] = useState(false);

  const associations = useProjectStore((s) => s.project.mcd.associations);
  const updateConstraint = useProjectStore((s) => s.updateConstraint);
  const toggleConstraintAssociation = useProjectStore(
    (s) => s.toggleConstraintAssociation,
  );
  const deleteConstraint = useProjectStore((s) => s.deleteConstraint);

  const isLinkOpen = selected && linkOpen;
  const badge = formatConstraintBadge(constraint.operator);
  const opMeta = OPERATORS.find((o) => o.value === constraint.operator);

  return (
    <>
      <NodeToolbar
        isVisible={selected}
        position={Position.Bottom}
        offset={10}
        className="nodrag nopan flex flex-col items-center"
      >
        <div
          role="toolbar"
          aria-label={`Actions pour contrainte ${badge}`}
          className="flex items-center gap-1 rounded-xl border border-border bg-elevated/95 p-1 shadow-float backdrop-blur-md"
        >
          <div className="flex items-center gap-0.5 rounded-lg bg-subtle p-0.5">
            {OPERATORS.map((op) => {
              const active = constraint.operator === op.value;
              return (
                <button
                  key={op.value}
                  type="button"
                  title={op.title}
                  onClick={() =>
                    updateConstraint(constraint.id, { operator: op.value })
                  }
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                    active
                      ? "bg-elevated text-merise-error shadow-surface"
                      : "text-secondary hover:text-foreground"
                  }`}
                >
                  {op.short}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setLinkOpen((prev) => !prev)}
            aria-pressed={isLinkOpen}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
              isLinkOpen
                ? "bg-active text-foreground"
                : "text-secondary hover:bg-hover hover:text-foreground"
            }`}
          >
            <Link2 className="h-3 w-3 text-merise-error" />
            Associations ({constraint.associationIds.length})
          </button>

          <span className="h-4 w-px bg-border-subtle" aria-hidden="true" />

          <button
            type="button"
            onClick={() => deleteConstraint(constraint.id)}
            aria-label="Supprimer la contrainte logique"
            title="Supprimer la contrainte logique"
            className="rounded-lg p-1 text-muted transition-colors hover:bg-hover hover:text-merise-error"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {isLinkOpen && (
          <div className="mt-1.5 w-60 rounded-xl border border-border bg-elevated p-2 shadow-float">
            <p className="px-1.5 pb-1.5 text-[10px] font-semibold tracking-wide text-muted uppercase">
              Associations liées
            </p>
            {associations.length === 0 ? (
              <p className="px-1.5 py-1 text-xs italic text-muted">
                Créez d&apos;abord des associations sur le canvas.
              </p>
            ) : (
              <div className="max-h-44 space-y-0.5 overflow-y-auto">
                {associations.map((assoc) => {
                  const linked = constraint.associationIds.includes(assoc.id);
                  return (
                    <button
                      key={assoc.id}
                      type="button"
                      onClick={() =>
                        toggleConstraintAssociation(constraint.id, assoc.id)
                      }
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                        linked
                          ? "bg-active font-medium text-foreground"
                          : "text-secondary hover:bg-hover hover:text-foreground"
                      }`}
                    >
                      <span className="truncate">{assoc.name}</span>
                      {linked && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-merise-error" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </NodeToolbar>

      <div
        title={opMeta ? `${badge} — ${opMeta.title}` : badge}
        className={`group relative flex h-9 min-w-[54px] items-center justify-center gap-1 rounded-full border-2 border-dashed bg-elevated px-2.5 shadow-float transition-shadow ${
          errorCount > 0
            ? "border-merise-error ring-2 ring-merise-error/30"
            : selected
              ? "border-merise-error ring-2 ring-merise-error/30"
              : "border-merise-error/65 hover:border-merise-error"
        }`}
      >
        <span className="font-mono text-[11px] font-bold tracking-wide text-merise-error">
          {badge}
        </span>
        {errorCount > 0 && (
          <AlertCircle className="h-3 w-3 shrink-0 text-merise-error" />
        )}
        {errorCount === 0 && warningCount > 0 && (
          <AlertTriangle className="h-3 w-3 shrink-0 text-merise-warning" />
        )}

        <EdgeHandles accentClass="after:bg-merise-error" />
      </div>
    </>
  );
}

export const ConstraintNode = memo(ConstraintNodeComponent);
