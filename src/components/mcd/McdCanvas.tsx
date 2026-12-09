import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type OnNodesChange,
} from "@xyflow/react";
import type { Position, ValidationDiagnostic } from "@/core";
import type { ResolvedTheme } from "@/lib/theme";
import {
  useProjectStore,
  type EditorSelection,
  type SelectionTargetKind,
} from "@/store/projectStore";
import { AssociationNode, type AssociationFlowNode } from "./AssociationNode";
import { EntityNode, type EntityFlowNode } from "./EntityNode";
import { InheritanceNode, type InheritanceFlowNode } from "./InheritanceNode";
import { McdToolbar } from "./McdToolbar";
import { MeriseEdge, type MeriseFlowEdge } from "./MeriseEdge";
import { QuickSearchModal } from "./QuickSearchModal";

type McdCanvasNode = EntityFlowNode | AssociationFlowNode | InheritanceFlowNode;

const NODE_TYPES = {
  mcdEntity: EntityNode,
  mcdAssociation: AssociationNode,
  mcdInheritance: InheritanceNode,
};

const EDGE_TYPES = {
  meriseEdge: MeriseEdge,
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

function parseNodeId(
  nodeId: string,
): { kind: SelectionTargetKind; id: string } | null {
  if (nodeId.startsWith("entity:")) {
    return { kind: "entity", id: nodeId.slice("entity:".length) };
  }
  if (nodeId.startsWith("association:")) {
    return { kind: "association", id: nodeId.slice("association:".length) };
  }
  if (nodeId.startsWith("inheritance:")) {
    return { kind: "inheritance", id: nodeId.slice("inheritance:".length) };
  }
  return null;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

interface McdCanvasInnerProps {
  resolvedTheme: ResolvedTheme;
  diagnostics: ValidationDiagnostic[];
  focusRequest: { position: Position; nonce: number } | null;
}

function McdCanvasInner({
  resolvedTheme,
  diagnostics,
  focusRequest,
}: McdCanvasInnerProps) {
  const {
    project,
    selection,
    past,
    future,
    setSelection,
    deleteSelection,
    undo,
    redo,
    recordHistorySnapshot,
    addEntity,
    addAssociation,
    addInheritance,
    moveNodePosition,
    connectCanvasNodes,
    autoLayoutMcd,
  } = useProjectStore();

  const { setCenter, screenToFlowPosition, fitView } = useReactFlow();
  const [searchOpen, setSearchOpen] = useState(false);

  // Pan viewport when an external focus request arrives (e.g. clicking a diagnostic in Inspector)
  useEffect(() => {
    if (!focusRequest) return;
    void setCenter(
      focusRequest.position.x + 100,
      focusRequest.position.y + 60,
      { zoom: 1, duration: 280 },
    );
  }, [focusRequest, setCenter]);

  // Keyboard shortcuts (Undo, Redo, Quick Search, Delete)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;

      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }

      if (isEditableElement(event.target)) {
        return;
      }

      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
        return;
      }

      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        selection
      ) {
        event.preventDefault();
        deleteSelection();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selection, undo, redo, deleteSelection]);

  const diagCounts = useMemo(() => {
    const map = new Map<string, { errors: number; warnings: number }>();
    for (const d of diagnostics) {
      if (!d.targetId) continue;
      const key = `${d.targetKind}:${d.targetId}`;
      const cur = map.get(key) ?? { errors: 0, warnings: 0 };
      if (d.severity === "error") cur.errors += 1;
      else cur.warnings += 1;
      map.set(key, cur);
    }
    return map;
  }, [diagnostics]);

  const weakEntityIds = useMemo(() => {
    const ids = new Set<string>();
    for (const assoc of project.mcd.associations) {
      for (const link of assoc.links) {
        if (link.isRelativeIdentifier) {
          ids.add(link.entityId);
        }
      }
    }
    return ids;
  }, [project.mcd.associations]);

  const nodes = useMemo<McdCanvasNode[]>(() => {
    const list: McdCanvasNode[] = [];

    for (const entity of project.mcd.entities) {
      const counts = diagCounts.get(`entity:${entity.id}`) ?? {
        errors: 0,
        warnings: 0,
      };
      list.push({
        id: `entity:${entity.id}`,
        type: "mcdEntity",
        position: entity.position,
        selected:
          selection?.kind === "entity" && selection.id === entity.id,
        data: {
          entity,
          errorCount: counts.errors,
          warningCount: counts.warnings,
          isWeakEntity: weakEntityIds.has(entity.id),
        },
      });
    }

    for (const assoc of project.mcd.associations) {
      const counts = diagCounts.get(`association:${assoc.id}`) ?? {
        errors: 0,
        warnings: 0,
      };
      list.push({
        id: `association:${assoc.id}`,
        type: "mcdAssociation",
        position: assoc.position,
        selected:
          selection?.kind === "association" && selection.id === assoc.id,
        data: {
          association: assoc,
          errorCount: counts.errors,
          warningCount: counts.warnings,
        },
      });
    }

    for (const inh of project.mcd.inheritances) {
      const counts = diagCounts.get(`inheritance:${inh.id}`) ?? {
        errors: 0,
        warnings: 0,
      };
      list.push({
        id: `inheritance:${inh.id}`,
        type: "mcdInheritance",
        position: inh.position,
        selected:
          selection?.kind === "inheritance" && selection.id === inh.id,
        data: {
          inheritance: inh,
          errorCount: counts.errors,
        },
      });
    }

    return list;
  }, [project.mcd, selection, diagCounts, weakEntityIds]);

  const edges = useMemo<MeriseFlowEdge[]>(() => {
    const list: MeriseFlowEdge[] = [];
    const entityPosMap = new Map(
      project.mcd.entities.map((e) => [e.id, e.position]),
    );

    // Association links
    for (const assoc of project.mcd.associations) {
      const pairCounts = new Map<string, number>();
      const pairSeen = new Map<string, number>();
      for (const link of assoc.links) {
        pairCounts.set(
          link.entityId,
          (pairCounts.get(link.entityId) ?? 0) + 1,
        );
      }

      for (const link of assoc.links) {
        const entityPos = entityPosMap.get(link.entityId);
        if (!entityPos) continue;

        const totalSameEntity = pairCounts.get(link.entityId) ?? 1;
        const indexInPair = pairSeen.get(link.entityId) ?? 0;
        pairSeen.set(link.entityId, indexInPair + 1);

        const curvatureOffset =
          totalSameEntity > 1
            ? (indexInPair - (totalSameEntity - 1) / 2) * 1.4
            : 0;

        const { sourceHandle, targetHandle } = chooseBestHandles(
          entityPos,
          assoc.position,
        );

        list.push({
          id: `edge:${assoc.id}:${link.id}`,
          type: "meriseEdge",
          source: `entity:${link.entityId}`,
          target: `association:${assoc.id}`,
          sourceHandle,
          targetHandle,
          selected:
            selection?.kind === "association" && selection.id === assoc.id,
          data: {
            kind: "association-link",
            cardinalityLabel: `${link.cardinality.min},${link.cardinality.max}`,
            role: link.role,
            isRelativeIdentifier: link.isRelativeIdentifier,
            curvatureOffset,
            ownerKind: "association",
            ownerId: assoc.id,
          },
        });
      }
    }

    // Inheritance edges (parent -> inheritance triangle -> children)
    for (const inh of project.mcd.inheritances) {
      if (entityPosMap.has(inh.parentEntityId)) {
        list.push({
          id: `edge:inh-parent:${inh.id}`,
          type: "meriseEdge",
          source: `entity:${inh.parentEntityId}`,
          target: `inheritance:${inh.id}`,
          sourceHandle: "bottom",
          targetHandle: "top",
          selected:
            selection?.kind === "inheritance" && selection.id === inh.id,
          data: {
            kind: "inheritance-parent",
            ownerKind: "inheritance",
            ownerId: inh.id,
          },
        });
      }

      for (const childId of inh.childEntityIds) {
        if (!entityPosMap.has(childId)) continue;
        list.push({
          id: `edge:inh-child:${inh.id}:${childId}`,
          type: "meriseEdge",
          source: `inheritance:${inh.id}`,
          target: `entity:${childId}`,
          sourceHandle: "bottom",
          targetHandle: "top",
          selected:
            selection?.kind === "inheritance" && selection.id === inh.id,
          data: {
            kind: "inheritance-child",
            ownerKind: "inheritance",
            ownerId: inh.id,
          },
        });
      }
    }

    return list;
  }, [project.mcd, selection]);

  const handleNodesChange: OnNodesChange<McdCanvasNode> = useCallback(
    (changes) => {
      for (const change of changes.getByType("position")) {
        if (change.position) {
          const parsed = parseNodeId(change.id);
          if (parsed) {
            moveNodePosition(parsed.kind, parsed.id, change.position, false);
          }
        }
      }
    },
    [moveNodePosition],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target) {
        connectCanvasNodes(connection.source, connection.target);
      }
    },
    [connectCanvasNodes],
  );

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      const parsed = parseNodeId(node.id);
      if (parsed) {
        setSelection(parsed);
      }
    },
    [setSelection],
  );

  const handleEdgeClick = useCallback(
    (_event: React.MouseEvent, edge: Edge) => {
      const data = edge.data as MeriseFlowEdge["data"] | undefined;
      if (data?.ownerKind && data?.ownerId) {
        setSelection({ kind: data.ownerKind, id: data.ownerId });
      }
    },
    [setSelection],
  );

  const getViewportCenter = useCallback((): Position => {
    const pos = screenToFlowPosition({
      x: window.innerWidth * 0.42,
      y: window.innerHeight * 0.45,
    });
    return {
      x: Math.round(pos.x + (Math.random() - 0.5) * 40),
      y: Math.round(pos.y + (Math.random() - 0.5) * 40),
    };
  }, [screenToFlowPosition]);

  const handleAutoLayout = useCallback(() => {
    autoLayoutMcd();
    window.requestAnimationFrame(() => {
      void fitView({ padding: 0.16, duration: 280 });
    });
  }, [autoLayoutMcd, fitView]);

  const handleQuickSelect = useCallback(
    (target: EditorSelection, position: Position) => {
      setSelection(target);
      void setCenter(position.x + 100, position.y + 60, {
        zoom: 1,
        duration: 280,
      });
    },
    [setSelection, setCenter],
  );

  const isEmpty =
    project.mcd.entities.length === 0 &&
    project.mcd.associations.length === 0 &&
    project.mcd.inheritances.length === 0;

  return (
    <div className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        connectionMode={ConnectionMode.Loose}
        onNodesChange={handleNodesChange}
        onNodeDragStart={() => recordHistorySnapshot()}
        onConnect={handleConnect}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={() => setSelection(null)}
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
            if (node.type === "mcdEntity") return "var(--merise-entity)";
            if (node.type === "mcdAssociation")
              return "var(--merise-association)";
            if (node.type === "mcdInheritance")
              return "var(--merise-inheritance)";
            return "var(--minimap-node)";
          }}
        />

        <Panel position="top-left" className="!m-3">
          <McdToolbar
            onAddEntity={() => addEntity(getViewportCenter())}
            onAddAssociation={() => addAssociation(getViewportCenter())}
            onAddInheritance={() => addInheritance(getViewportCenter())}
            onAutoLayout={handleAutoLayout}
            onOpenSearch={() => setSearchOpen(true)}
            onUndo={undo}
            onRedo={redo}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
          />
        </Panel>
      </ReactFlow>

      {isEmpty && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
          <div className="pointer-events-auto max-w-sm rounded-xl border border-border bg-elevated/92 p-6 text-center shadow-float backdrop-blur-md">
            <p className="text-[11px] font-semibold tracking-wider text-accent uppercase">
              MCD vide
            </p>
            <h2 className="mt-2 text-base font-semibold text-foreground">
              Commencez votre schéma Merise
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-secondary">
              Ajoutez votre première entité via la barre d&apos;outils en haut à
              gauche, ou reliez deux entités en tirant un lien entre leurs
              poignées.
            </p>
            <button
              type="button"
              onClick={() => addEntity({ x: 260, y: 180 })}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              Créer une première entité
            </button>
          </div>
        </div>
      )}

      <QuickSearchModal
        open={searchOpen}
        mcd={project.mcd}
        onClose={() => setSearchOpen(false)}
        onSelect={handleQuickSelect}
      />
    </div>
  );
}

interface McdCanvasProps {
  resolvedTheme: ResolvedTheme;
  diagnostics: ValidationDiagnostic[];
  focusRequest: { position: Position; nonce: number } | null;
}

export function McdCanvas(props: McdCanvasProps) {
  return (
    <ReactFlowProvider>
      <McdCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
