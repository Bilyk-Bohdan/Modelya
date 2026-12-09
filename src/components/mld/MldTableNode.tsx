import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { KeyRound, Link2, Table2 } from "lucide-react";
import type { MldColumn, MldTable } from "@/core";

export interface MldTableNodeData extends Record<string, unknown> {
  table: MldTable;
  hasCustomPosition: boolean;
}

export type MldTableFlowNode = Node<MldTableNodeData, "mldTable">;

function formatColType(col: MldColumn): string {
  if (col.type === "DECIMAL" && (col.length || col.scale)) {
    return `DECIMAL(${col.length ?? 10},${col.scale ?? 2})`;
  }
  if ((col.type === "VARCHAR" || col.type === "CHAR") && col.length) {
    return `${col.type}(${col.length})`;
  }
  return col.type;
}

const HANDLE_CLASS =
  "!h-2 !w-2 !border-2 !border-elevated !bg-merise-fk opacity-50 transition-opacity group-hover:opacity-100";

function MldTableNodeComponent({
  data,
  selected,
}: NodeProps<MldTableFlowNode>) {
  const { table } = data;
  const isJoinTable = table.sourceKind === "association";

  return (
    <div
      className={`group min-w-[230px] max-w-[300px] overflow-hidden rounded-xl border bg-elevated shadow-float transition-shadow ${
        selected
          ? "border-accent ring-2 ring-accent/30"
          : "border-border hover:border-border-strong"
      }`}
    >
      {/* En-tête table MLD */}
      <div
        className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2"
        style={{
          backgroundColor: isJoinTable
            ? "var(--merise-association-soft)"
            : "var(--merise-entity-soft)",
        }}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <Table2
            className="h-3.5 w-3.5 shrink-0"
            style={{
              color: isJoinTable
                ? "var(--merise-association)"
                : "var(--merise-entity)",
            }}
          />
          <span className="truncate font-mono text-xs font-semibold text-foreground">
            {table.name}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isJoinTable && (
            <span
              className="rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-merise-association uppercase"
              style={{ backgroundColor: "var(--merise-association-soft)" }}
            >
              Table N-N
            </span>
          )}
        </div>
      </div>

      {/* Colonnes relationnelles */}
      <div className="divide-y divide-border-subtle/60 px-2.5 py-1.5">
        {table.columns.length === 0 ? (
          <p className="py-1 text-[11px] italic text-muted">Aucune colonne</p>
        ) : (
          table.columns.map((col) => (
            <div
              key={col.id}
              className="flex items-center justify-between gap-2.5 py-1 text-[11px]"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="flex w-6 shrink-0 items-center gap-0.5">
                  {col.isPrimaryKey && (
                    <KeyRound
                      aria-label="Clé primaire"
                      className="h-3 w-3 text-merise-pk"
                    />
                  )}
                  {col.isForeignKey && (
                    <Link2
                      aria-label="Clé étrangère"
                      className="h-3 w-3 text-merise-fk"
                    />
                  )}
                </span>

                <span
                  className={`truncate font-mono ${
                    col.isPrimaryKey
                      ? "font-semibold text-foreground underline decoration-merise-pk/70 underline-offset-2"
                      : col.isForeignKey
                        ? "font-medium text-merise-fk"
                        : "text-foreground"
                  }`}
                >
                  {col.name}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <span className="font-mono text-[10px] text-muted">
                  {formatColType(col)}
                </span>
                {col.isUnique && !col.isPrimaryKey && (
                  <span className="rounded bg-subtle px-1 text-[9px] font-medium text-secondary">
                    UQ
                  </span>
                )}
                {col.isNullable && (
                  <span className="text-[10px] text-muted" title="Nullable">
                    ?
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pied discret si index */}
      {table.indexes.length > 0 && (
        <div className="flex items-center justify-between border-t border-border-subtle bg-subtle/60 px-3 py-1 text-[10px] text-muted">
          <span>
            {table.indexes.length} index
          </span>
          {table.foreignKeys.length > 0 && (
            <span className="text-merise-fk">
              {table.foreignKeys.length} FK
            </span>
          )}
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

export const MldTableNode = memo(MldTableNodeComponent);
