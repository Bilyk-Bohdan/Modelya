import { memo } from "react";
import type { Node, NodeProps } from "@xyflow/react";
import { EdgeHandles } from "@/components/canvas/EdgeHandles";
import type { McdInheritance } from "@/core";

export interface InheritanceNodeData extends Record<string, unknown> {
  inheritance: McdInheritance;
  errorCount: number;
}

export type InheritanceFlowNode = Node<InheritanceNodeData, "mcdInheritance">;

function InheritanceNodeComponent({
  data,
  selected,
}: NodeProps<InheritanceFlowNode>) {
  const { inheritance, errorCount } = data;
  const label = inheritance.constraint === "none" ? "Δ" : inheritance.constraint;

  return (
    <div
      title={`Héritage (${inheritance.constraint === "none" ? "sans contrainte" : inheritance.constraint})`}
      className={`group relative flex h-10 w-13 items-center justify-center rounded-xl border bg-elevated shadow-float transition-shadow ${
        errorCount > 0
          ? "border-merise-error ring-2 ring-merise-error/25"
          : selected
            ? "border-merise-inheritance ring-2 ring-merise-inheritance/35"
            : "border-border hover:border-border-strong"
      }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 44 34"
        className="pointer-events-none absolute inset-0 m-auto h-7 w-9 opacity-30"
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

      <EdgeHandles
        sides={["top", "bottom"]}
        accentClass="after:bg-merise-inheritance"
      />
    </div>
  );
}

export const InheritanceNode = memo(InheritanceNodeComponent);
