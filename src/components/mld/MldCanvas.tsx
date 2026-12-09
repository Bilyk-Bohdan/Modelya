import { useCallback, useEffect, useMemo } from "react";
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
  resolveNonOverlappingPosition,
  type MldModel,
  type NodeRect,
  type Position,
} from "@/core";
import type { ResolvedTheme } from "@/lib/theme";
import { useProjectStore } from "@/store/projectStore";
import { useUiStore } from "@/store/uiStore";
import { MldFkEdge, type MldFkFlowEdge } from "./MldFkEdge";
import { MldTableNode, type MldTableFlowNode } from "./MldTableNode";
import { MldToolbar } from "./MldToolbar";

const NODE_TYPES = {
  mldTable: MldTableNode,
};

const EDGE_TYPES = {
  mldFkEdge: MldFkEdge,
};

function chooseBestHandles(
  from: Position,
  to: Position,
): { sourceHandle: string; targetHandle: string } {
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
    const posById = new Map(mld.tables.map((t) => [t.id, t.position]));
    const list: MldFkFlowEdge[] = [];

    for (const table of mld.tables) {
      const pairCounts = new Map<string, number>();
      const pairSeen = new Map<string, number>();

      for (const fk of table.foreignKeys) {
        pairCounts.set(
          fk.targetTableId,
          (pairCounts.get(fk.targetTableId) ?? 0) + 1,
        );
      }

      for (const fk of table.foreignKeys) {
        const targetPos = posById.get(fk.targetTableId);
        if (!targetPos) continue;

        const isReflexive = fk.targetTableId === table.id;
        const totalPair = pairCounts.get(fk.targetTableId) ?? 1;
        const idx = pairSeen.get(fk.targetTableId) ?? 0;
        pairSeen.set(fk.targetTableId, idx + 1);

        const parallelOffset =
          !isReflexive && totalPair > 1
            ? (idx - (totalPair - 1) / 2) * 1.4
            : 0;

        const handles = isReflexive
          ? { sourceHandle: "right", targetHandle: "top" }
          : chooseBestHandles(table.position, targetPos);

        const isSelected = selectedMldTableId === table.id;

        list.push({
          id: `fk:${table.id}:${fk.name}`,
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
            parallelOffset,
            sourceTableId: table.id,
          },
        });
      }
    }

    return list;
  }, [mld.tables, selectedMldTableId]);

  const handleNodesChange: OnNodesChange<MldTableFlowNode> = useCallback(
    (changes) => {
      const posChanges = changes.getByType("position");
      if (posChanges.length === 0) return;

      const rects = getTableRects();
      const rectById = new Map(rects.map((r) => [r.id, r]));

      for (const change of posChanges) {
        if (!change.position) continue;
        const sourceId = tableSourceMap.get(change.id);
        if (!sourceId) continue;

        const selfRect = rectById.get(change.id);
        const obstacles = rects.filter((r) => r.id !== change.id);
        const safePos = selfRect
          ? resolveNonOverlappingPosition(
              change.position,
              selfRect.width,
              selfRect.height,
              obstacles,
              { x: selfRect.x, y: selfRect.y },
              24,
            )
          : change.position;

        if (selfRect) {
          selfRect.x = safePos.x;
          selfRect.y = safePos.y;
        }

        setMldTablePosition(sourceId, safePos);
      }
    },
    [getTableRects, tableSourceMap, setMldTablePosition],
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

  return (
    <div className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        connectionMode={ConnectionMode.Loose}
        onNodesChange={handleNodesChange}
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
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.25} />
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
          <MldToolbar
            inheritanceStrategy={project.mldOptions.defaultInheritanceStrategy}
            fkNamingConvention={project.mldOptions.fkNamingConvention}
            edgeRoutingStyle={edgeRoutingStyle}
            tableCount={mld.tables.length}
            hasCustomPositions={hasCustomPositions}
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
        </Panel>
      </ReactFlow>

      {mld.tables.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
          <div className="pointer-events-auto max-w-sm rounded-xl border border-border bg-elevated/92 p-6 text-center shadow-float backdrop-blur-md">
            <p className="text-[11px] font-semibold tracking-wider text-accent uppercase">
              MLD — Modèle Logique de Données
            </p>
            <h2 className="mt-2 text-base font-semibold text-foreground">
              Aucune table dérivée
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-secondary">
              Ajoutez des entités dans le MCD pour générer automatiquement le
              schéma relationnel en temps réel.
            </p>
            <button
              type="button"
              onClick={onOpenMcd}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              Aller au MCD
            </button>
          </div>
        </div>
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
