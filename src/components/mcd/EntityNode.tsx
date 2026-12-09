import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { AlertCircle, AlertTriangle, KeyRound } from "lucide-react";
import type { McdAttribute, McdEntity } from "@/core";

export interface EntityNodeData extends Record<string, unknown> {
  entity: McdEntity;
  errorCount: number;
  warningCount: number;
  isWeakEntity: boolean;
}

export type EntityFlowNode = Node<EntityNodeData, "mcdEntity">;

function formatAttrType(attr: McdAttribute): string {
  if (attr.type === "DECIMAL" && (attr.length || attr.scale)) {
    return `DECIMAL(${attr.length ?? 10},${attr.scale ?? 2})`;
  }
  if ((attr.type === "VARCHAR" || attr.type === "CHAR") && attr.length) {
    return `${attr.type}(${attr.length})`;
  }
  return attr.type;
}

const HANDLE_CLASS =
  "!h-2.5 !w-2.5 !border-2 !border-elevated !bg-merise-entity opacity-60 transition-opacity group-hover:opacity-100";

function EntityNodeComponent({ data, selected }: NodeProps<EntityFlowNode>) {
  const { entity, errorCount, warningCount, isWeakEntity } = data;

  return (
    <div
      className={`group min-w-[200px] max-w-[270px] overflow-hidden rounded-xl border bg-elevated shadow-float transition-shadow ${
        selected
          ? "border-merise-entity ring-2 ring-merise-entity/30"
          : "border-border hover:border-border-strong"
      }`}
    >
      {/* En-tête Entité */}
      <div
        className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2"
        style={{ backgroundColor: "var(--merise-entity-soft)" }}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: "var(--merise-entity)" }}
          />
          <span className="truncate text-xs font-semibold tracking-tight text-foreground">
            {entity.name || "Sans nom"}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isWeakEntity && (
            <span
              title="Entité faible (identifiant relatif)"
              className="rounded px-1 py-0.5 text-[9px] font-semibold tracking-wide text-merise-pk uppercase"
              style={{ backgroundColor: "var(--merise-pk-soft)" }}
            >
              Rel
            </span>
          )}
          {errorCount > 0 && (
            <span
              title={`${errorCount} erreur(s) Merise`}
              className="text-merise-error"
            >
              <AlertCircle className="h-3.5 w-3.5" />
            </span>
          )}
          {errorCount === 0 && warningCount > 0 && (
            <span
              title={`${warningCount} avertissement(s)`}
              className="text-merise-warning"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
      </div>

      {/* Attributs */}
      <div className="divide-y divide-border-subtle/60 px-2.5 py-1.5">
        {entity.attributes.length === 0 ? (
          <p className="py-1 text-[11px] italic text-muted">Aucun attribut</p>
        ) : (
          entity.attributes.map((attr) => (
            <div
              key={attr.id}
              className="flex items-center justify-between gap-2.5 py-1 text-[11px]"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                {attr.isPrimaryKey ? (
                  <KeyRound className="h-3 w-3 shrink-0 text-merise-pk" />
                ) : (
                  <span className="inline-block h-3 w-3 shrink-0" />
                )}
                <span
                  className={`truncate ${
                    attr.isPrimaryKey
                      ? "font-semibold text-foreground underline decoration-merise-pk/70 underline-offset-2"
                      : "text-foreground"
                  }`}
                >
                  {attr.name || "attribut"}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <span className="font-mono text-[10px] text-muted">
                  {formatAttrType(attr)}
                </span>
                {!attr.isPrimaryKey && attr.isUnique && (
                  <span className="rounded bg-subtle px-1 text-[9px] font-medium text-secondary">
                    UQ
                  </span>
                )}
                {!attr.isPrimaryKey && attr.isNullable && (
                  <span className="text-[10px] text-muted" title="Nullable">
                    ?
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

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

export const EntityNode = memo(EntityNodeComponent);
