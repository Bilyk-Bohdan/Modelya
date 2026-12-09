import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { McdInheritance } from "@/core";

export interface InheritanceNodeData extends Record<string, unknown> {
  inheritance: McdInheritance;
  errorCount: number;
}

export type InheritanceFlowNode = Node<InheritanceNodeData, "mcdInheritance">;

const HANDLE_CLASS =
  "!h-2.5 !w-2.5 !border-2 !border-elevated !bg-merise-inheritance opacity-70 transition-opacity group-hover:opacity-100";

function InheritanceNodeComponent({
  data,
  selected,
}: NodeProps<InheritanceFlowNode>) {
  const { inheritance, errorCount } = data;
  const label = inheritance.constraint === "none" ? "Δ" : inheritance.constraint;

  return (
    <div
      title={`Héritage (${inheritance.constraint === "none" ? "sans contrainte" : inheritance.constraint})`}
      className={`group relative flex h-11 w-14 items-center justify-center rounded-xl border bg-elevated shadow-float transition-shadow ${
        errorCount > 0
          ? "border-merise-error ring-2 ring-merise-error/25"
          : selected
            ? "border-merise-inheritance ring-2 ring-merise-inheritance/35"
            : "border-border hover:border-border-strong"
      }`}
      style={{ backgroundColor: "var(--merise-inheritance-soft)" }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 44 34"
        className="pointer-events-none absolute inset-0 m-auto h-8 w-10 opacity-30"
      >
        <polygon
          points="22,2 42,32 2,32"
          fill="none"
          stroke="var(--merise-inheritance)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>

      <span className="relative text-xs font-bold tracking-wide text-merise-inheritance">
        {label}
      </span>

      <Handle
        type="source"
        position={Position.Top}
        id="top"
        className={HANDLE_CLASS}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className={HANDLE_CLASS}
      />
    </div>
  );
}

export const InheritanceNode = memo(InheritanceNodeComponent);
