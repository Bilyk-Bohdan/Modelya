import { useViewport } from "@xyflow/react";
import type { AlignmentGuide } from "@/core";

interface AlignmentGuidesOverlayProps {
  guides: AlignmentGuide[];
}

/**
 * Renders subtle dashed indigo alignment guide lines in React Flow canvas space
 * while holding Cmd / Ctrl to snap nodes straight with their neighbors.
 */
export function AlignmentGuidesOverlay({
  guides,
}: AlignmentGuidesOverlayProps) {
  const { x, y, zoom } = useViewport();

  if (guides.length === 0) return null;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
    >
      <g transform={`translate(${x}, ${y}) scale(${zoom})`}>
        {guides.map((g, idx) =>
          g.orientation === "vertical" ? (
            <line
              key={`v-${idx}-${g.position}`}
              x1={g.position}
              y1={g.from}
              x2={g.position}
              y2={g.to}
              stroke="var(--accent)"
              strokeWidth={1.5 / Math.max(0.4, zoom)}
              strokeDasharray={`${6 / Math.max(0.4, zoom)} ${4 / Math.max(0.4, zoom)}`}
              strokeOpacity={0.85}
            />
          ) : (
            <line
              key={`h-${idx}-${g.position}`}
              x1={g.from}
              y1={g.position}
              x2={g.to}
              y2={g.position}
              stroke="var(--accent)"
              strokeWidth={1.5 / Math.max(0.4, zoom)}
              strokeDasharray={`${6 / Math.max(0.4, zoom)} ${4 / Math.max(0.4, zoom)}`}
              strokeOpacity={0.85}
            />
          ),
        )}
      </g>
    </svg>
  );
}
