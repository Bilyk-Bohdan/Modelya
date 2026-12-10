import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type OnNodesChange,
} from "@xyflow/react";
import {
  computeDistributedBorderOffsets,
  computeMagneticAlignment,
  resolveNonOverlappingPosition,
  type AlignmentCandidate,
  type AlignmentGuide,
  type EdgeAnchorInput,
  type HandleSide,
  type MldModel,
  type NodeRect,
  type Position,
} from "@/core";
import { AlignmentGuidesOverlay } from "@/components/canvas/AlignmentGuidesOverlay";
import { useT } from "@/lib/i18n";
import type { ResolvedTheme } from "@/lib/theme";
import { useProjectStore } from "@/store/projectStore";
import { useUiStore } from "@/store/uiStore";
import { MldFkEdge, type MldFkFlowEdge } from "./MldFkEdge";
import { MldRelationalTextPanel } from "./MldRelationalTextPanel";
import { MldTableNode, type MldTableFlowNode } from "./MldTableNode";
import { MldToolbar, type MldDisplayMode } from "./MldToolbar";

const NODE_TYPES = {
  mldTable: MldTableNode,
};

const EDGE_TYPES = {
  mldFkEdge: MldFkEdge,
};

function chooseBestHandles(
  from: Position,
  to: Position,
): { sourceHandle: HandleSide; targetHandle: HandleSide } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: "right", targetHandle: "left" }
      : { sourceHandle: "left", targetHandle: "right" };
  }
  return dy >= 0
    ? { sourceHandle: "bottom", targetHandle: "top" }
    : { sourceHandle: "top", targetHandle: "bottom" };
}

interface MldCanvasInnerProps {
  mld: MldModel;
  resolvedTheme: ResolvedTheme;
  focusRequest: { position: Position; nonce: number } | null;
  onOpenSql: () => void;
  onOpenMcd: () => void;
}

function MldCanvasInner({
  mld,
  resolvedTheme,
  focusRequest,
  onOpenSql,
  onOpenMcd,
}: MldCanvasInnerProps) {
  const { tr } = useT();
  const {
    project,
    selectedMldTableId,
    setSelectedMldTableId,
    setMldTablePosition,
    updateMldOptions,
    autoLayoutMld,
    resetMldPositions,
  } = useProjectStore();

  const { edgeRoutingStyle, setEdgeRoutingStyle } = useUiStore();
  const { getNodes, setCenter, fitView } = useReactFlow();
  const [displayMode, setDisplayMode] = useState<MldDisplayMode>("split");
  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentGuide[]>([]);
  const alignModifierRef = useRef(false);

  useEffect(() => {
    const syncModifier = (event: KeyboardEvent | PointerEvent) => {
      const next = event.metaKey || event.ctrlKey;
      alignModifierRef.current = next;
      if (!next) {
        setAlignmentGuides((prev) => (prev.length > 0 ? [] : prev));
      }
    };
    const clearModifier = () => {
      alignModifierRef.current = false;
      setAlignmentGuides([]);
    };
    window.addEventListener("keydown", syncModifier);
    window.addEventListener("keyup", syncModifier);
    window.addEventListener("pointermove", syncModifier);
    window.addEventListener("blur", clearModifier);
    return () => {
      window.removeEventListener("keydown", syncModifier);
      window.removeEventListener("keyup", syncModifier);
      window.removeEventListener("pointermove", syncModifier);
      window.removeEventListener("blur", clearModifier);
    };
  }, []);

  const getTableRects = useCallback((): NodeRect[] => {
    return getNodes().map((n) => ({
      id: n.id,
      x: n.position.x,
      y: n.position.y,
      width: n.measured?.width ?? 260,
      height: n.measured?.height ?? 170,
    }));
  }, [getNodes]);

  useEffect(() => {
    if (!focusRequest) return;
    void setCenter(
      focusRequest.position.x + 120,
      focusRequest.position.y + 70,
      { zoom: 1, duration: 280 },
    );
  }, [focusRequest, setCenter]);

  const tableSourceMap = useMemo(
    () => new Map(mld.tables.map((t) => [t.id, t.sourceId])),
    [mld.tables],
  );

  const hasCustomPositions = useMemo(
    () =>
      Object.values(project.mldOptions.tableOverrides).some((ov) =>
        Boolean(ov.position),
      ),
    [project.mldOptions.tableOverrides],
  );

  const nodes = useMemo<MldTableFlowNode[]>(() => {
    return mld.tables.map((table) => ({
      id: table.id,
      type: "mldTable",
      position: table.position,
      selected: selectedMldTableId === table.id,
      data: {
        table,
        hasCustomPosition: Boolean(
          project.mldOptions.tableOverrides[table.sourceId]?.position,
        ),
      },
    }));
  }, [mld.tables, selectedMldTableId, project.mldOptions.tableOverrides]);

  const edges = useMemo<MldFkFlowEdge[]>(() => {
    const tableById = new Map(mld.tables.map((t) => [t.id, t]));
    const getSize = (id: string) => {
      const t = tableById.get(id);
      const rows = Math.max(1, t?.columns.length ?? 1);
      return { width: 256, height: 42 + rows * 26 };
    };

    const rawEdges: MldFkFlowEdge[] = [];
    const anchorInputs: EdgeAnchorInput[] = [];

    for (const table of mld.tables) {
      const srcSize = getSize(table.id);
      const srcCenter = {
        x: table.position.x + srcSize.width / 2,
        y: table.position.y + srcSize.height / 2,
      };

      for (const fk of table.foreignKeys) {
        const targetTable = tableById.get(fk.targetTableId);
        if (!targetTable) continue;

        const tgtSize = getSize(targetTable.id);
        const tgtCenter = {
          x: targetTable.position.x + tgtSize.width / 2,
          y: targetTable.position.y + tgtSize.height / 2,
        };

        const isReflexive = fk.targetTableId === table.id;
        const handles: { sourceHandle: HandleSide; targetHandle: HandleSide } =
          isReflexive
            ? { sourceHandle: "right", targetHandle: "top" }
            : chooseBestHandles(srcCenter, tgtCenter);

        const isSelected = selectedMldTableId === table.id;
        const edgeId = `fk:${table.id}:${fk.name}`;

        if (!isReflexive) {
          anchorInputs.push({
            id: edgeId,
            sourceId: table.id,
            sourceSide: handles.sourceHandle,
            sourceCenter: srcCenter,
            sourceSize: srcSize,
            targetId: fk.targetTableId,
            targetSide: handles.targetHandle,
            targetCenter: tgtCenter,
            targetSize: tgtSize,
          });
        }

        rawEdges.push({
          id: edgeId,
          type: "mldFkEdge",
          source: table.id,
          target: fk.targetTableId,
          sourceHandle: handles.sourceHandle,
          targetHandle: handles.targetHandle,
          selected: isSelected,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 16,
            height: 16,
            color: isSelected ? "var(--accent)" : "var(--merise-fk)",
          },
          data: {
            fkColumns: fk.columns,
            onDelete: fk.onDelete,
            isReflexive,
            sourceTableId: table.id,
          },
        });
      }
    }

    const offsets = computeDistributedBorderOffsets(anchorInputs);
    return rawEdges.map((edge) => {
      const off = offsets.get(edge.id);
      if (!off || !edge.data) return edge;
      return {
        ...edge,
        data: {
          ...edge.data,
          sourceBorderOffset: off.sourceBorderOffset,
          targetBorderOffset: off.targetBorderOffset,
        },
      };
    });
  }, [mld.tables, selectedMldTableId]);

  const handleNodesChange: OnNodesChange<MldTableFlowNode> = useCallback(
    (changes) => {
      const posChanges = changes.getByType("position");
      if (posChanges.length === 0) return;

      const rects = getTableRects();
      const rectById = new Map(rects.map((r) => [r.id, r]));
      let nextGuides: AlignmentGuide[] = [];

      for (const change of posChanges) {
        if (!change.position) continue;
        const sourceId = tableSourceMap.get(change.id);
        if (!sourceId) continue;

        const selfRect = rectById.get(change.id);
        let targetPos = change.position;

        if (alignModifierRef.current && selfRect) {
          const connectedIds = new Set<string>();
          for (const edge of edges) {
            if (edge.source === change.id) connectedIds.add(edge.target);
            if (edge.target === change.id) connectedIds.add(edge.source);
          }
          const candidates: AlignmentCandidate[] = rects
            .filter((r) => r.id !== change.id)
            .map((r) => ({
              id: r.id,
              x: r.x,
              y: r.y,
              width: r.width,
              height: r.height,
              connected: connectedIds.has(r.id),
            }));
          const aligned = computeMagneticAlignment({
            draggedId: change.id,
            desired: change.position,
            width: selfRect.width,
            height: selfRect.height,
            candidates,
          });
          targetPos = aligned.position;
          nextGuides = aligned.guides;
        }

        const obstacles = rects.filter((r) => r.id !== change.id);
        const safePos = selfRect
          ? resolveNonOverlappingPosition(
              targetPos,
              selfRect.width,
              selfRect.height,
              obstacles,
              { x: selfRect.x, y: selfRect.y },
              24,
            )
          : targetPos;

        if (selfRect) {
          selfRect.x = safePos.x;
          selfRect.y = safePos.y;
        }

        setMldTablePosition(sourceId, safePos);
      }

      setAlignmentGuides((prev) =>
        prev.length === 0 && nextGuides.length === 0 ? prev : nextGuides,
      );
    },
    [getTableRects, tableSourceMap, setMldTablePosition, edges],
  );

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      setSelectedMldTableId(node.id);
    },
    [setSelectedMldTableId],
  );

  const handleEdgeClick = useCallback(
    (_event: React.MouseEvent, edge: Edge) => {
      const data = edge.data as MldFkFlowEdge["data"] | undefined;
      if (data?.sourceTableId) {
        setSelectedMldTableId(data.sourceTableId);
      }
    },
    [setSelectedMldTableId],
  );

  const handleAutoLayout = useCallback(() => {
    autoLayoutMld();
    window.requestAnimationFrame(() => {
      void fitView({ padding: 0.16, duration: 280 });
    });
  }, [autoLayoutMld, fitView]);

  const handleResetPositions = useCallback(() => {
    resetMldPositions();
    window.requestAnimationFrame(() => {
      void fitView({ padding: 0.16, duration: 280 });
    });
  }, [resetMldPositions, fitView]);

  const toolbar = (
    <MldToolbar
      displayMode={displayMode}
      inheritanceStrategy={project.mldOptions.defaultInheritanceStrategy}
      fkNamingConvention={project.mldOptions.fkNamingConvention}
      edgeRoutingStyle={edgeRoutingStyle}
      tableCount={mld.tables.length}
      hasCustomPositions={hasCustomPositions}
      onChangeDisplayMode={setDisplayMode}
      onChangeInheritance={(defaultInheritanceStrategy) =>
        updateMldOptions({ defaultInheritanceStrategy })
      }
      onChangeFkNaming={(fkNamingConvention) =>
        updateMldOptions({ fkNamingConvention })
      }
      onChangeEdgeRoutingStyle={setEdgeRoutingStyle}
      onAutoLayout={handleAutoLayout}
      onResetPositions={handleResetPositions}
      onOpenSql={onOpenSql}
    />
  );

  return (
    <div className="flex h-full w-full flex-col">
      {displayMode === "text" ? (
        <>
          <div className="shrink-0 border-b border-border-subtle bg-canvas p-3">
            {toolbar}
          </div>
          <MldRelationalTextPanel
            mld={mld}
            selectedTableId={selectedMldTableId}
            fullHeight
            onSelectTable={(table) => setSelectedMldTableId(table.id)}
          />
        </>
      ) : (
        <>
          <div className="relative min-h-0 flex-1">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={NODE_TYPES}
              edgeTypes={EDGE_TYPES}
              connectionMode={ConnectionMode.Loose}
              onNodesChange={handleNodesChange}
              onNodeDragStop={() => setAlignmentGuides([])}
              onNodeClick={handleNodeClick}
              onEdgeClick={handleEdgeClick}
              onPaneClick={() => setSelectedMldTableId(null)}
              nodesConnectable={false}
              className={resolvedTheme}
              onlyRenderVisibleElements
              fitView
              fitViewOptions={{ padding: 0.16 }}
              minZoom={0.15}
              maxZoom={2}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={20}
                size={1.25}
              />
              <AlignmentGuidesOverlay guides={alignmentGuides} />
              <Controls />
              <MiniMap
                pannable
                zoomable
                nodeColor={(node) => {
                  const data = node.data as MldTableFlowNode["data"] | undefined;
                  if (data?.table.sourceKind === "association") {
                    return "var(--merise-association)";
                  }
                  return "var(--merise-entity)";
                }}
              />

              <Panel position="top-left" className="!m-3">
                {toolbar}
              </Panel>
            </ReactFlow>

            {mld.tables.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                <div className="pointer-events-auto max-w-sm rounded-xl border border-border bg-elevated/92 p-6 text-center shadow-float backdrop-blur-md">
                  <p className="text-[11px] font-semibold tracking-wider text-accent uppercase">
                    {tr(
                      "MLD — Modèle Logique de Données",
                      "MLD — Logical Data Model",
                    )}
                  </p>
                  <h2 className="mt-2 text-base font-semibold text-foreground">
                    {tr("Aucune table dérivée", "No derived tables")}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    {tr(
                      "Ajoutez des entités dans le MCD pour générer automatiquement le schéma relationnel en temps réel.",
                      "Add entities in the MCD to automatically generate the relational schema in real time.",
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenMcd}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
                  >
                    {tr("Aller au MCD", "Go to MCD")}
                  </button>
                </div>
              </div>
            )}
          </div>

          {displayMode === "split" && (
            <MldRelationalTextPanel
              mld={mld}
              selectedTableId={selectedMldTableId}
              onSelectTable={(table) => {
                setSelectedMldTableId(table.id);
                void setCenter(
                  table.position.x + 120,
                  table.position.y + 70,
                  { zoom: 1, duration: 240 },
                );
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

interface MldCanvasProps {
  mld: MldModel;
  resolvedTheme: ResolvedTheme;
  focusRequest: { position: Position; nonce: number } | null;
  onOpenSql: () => void;
  onOpenMcd: () => void;
}

export function MldCanvas(props: MldCanvasProps) {
  return (
    <ReactFlowProvider>
      <MldCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
