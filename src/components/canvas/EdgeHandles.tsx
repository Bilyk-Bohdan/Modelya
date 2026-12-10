import { Handle, Position } from "@xyflow/react";

interface EdgeHandlesProps {
  /** Which sides should render handles */
  sides?: Array<"top" | "right" | "bottom" | "left">;
  /** Semantic color class for the hover glow bar (e.g. "after:bg-merise-entity") */
  accentClass?: string;
  /** When false (e.g. read-only MLD tables), handles stay completely invisible even on hover */
  interactive?: boolean;
}

const HORIZONTAL_BASE =
  "!h-4 !w-16 !rounded-full !border-0 !bg-transparent !cursor-crosshair after:pointer-events-none after:content-[''] after:absolute after:inset-x-3 after:top-1/2 after:-translate-y-1/2 after:h-[4px] after:rounded-full after:opacity-0 after:transition-opacity";

const VERTICAL_BASE =
  "!w-4 !h-14 !rounded-full !border-0 !bg-transparent !cursor-crosshair after:pointer-events-none after:content-[''] after:absolute after:inset-y-3 after:left-1/2 after:-translate-x-1/2 after:w-[4px] after:rounded-full after:opacity-0 after:transition-opacity";

const READONLY_HANDLE =
  "!h-1 !w-1 !border-0 !bg-transparent !opacity-0 !pointer-events-none";

export function EdgeHandles({
  sides = ["top", "right", "bottom", "left"],
  accentClass = "after:bg-accent",
  interactive = true,
}: EdgeHandlesProps) {
  const hoverClass = interactive
    ? `group-hover:after:opacity-55 hover:after:!opacity-100 ${accentClass}`
    : "";

  return (
    <>
      {sides.includes("top") && (
        <Handle
          type="source"
          position={Position.Top}
          id="top"
          className={
            interactive ? `${HORIZONTAL_BASE} ${hoverClass}` : READONLY_HANDLE
          }
        />
      )}
      {sides.includes("right") && (
        <Handle
          type="source"
          position={Position.Right}
          id="right"
          className={
            interactive ? `${VERTICAL_BASE} ${hoverClass}` : READONLY_HANDLE
          }
        />
      )}
      {sides.includes("bottom") && (
        <Handle
          type="source"
          position={Position.Bottom}
          id="bottom"
          className={
            interactive ? `${HORIZONTAL_BASE} ${hoverClass}` : READONLY_HANDLE
          }
        />
      )}
      {sides.includes("left") && (
        <Handle
          type="source"
          position={Position.Left}
          id="left"
          className={
            interactive ? `${VERTICAL_BASE} ${hoverClass}` : READONLY_HANDLE
          }
        />
      )}
    </>
  );
}
