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
import {
  findFreeSpawnPosition,
  isCardinalityMany,
  resolveNonOverlappingPosition,
  type McdAssociation,
  type NodeRect,
  type Position,
  type ValidationDiagnostic,
} from "@/core";
import type { ResolvedTheme } from "@/lib/theme";
import {
  useProjectStore,
  type EditorSelection,
  type SelectionTargetKind,
} from "@/store/projectStore";
import { useUiStore, type McdAssociationStyle } from "@/store/uiStore";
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

/**
 * In "clean" (hybrid) mode, functional binary associations without carried attributes
 * (non-reflexive 1-N or 1-1) render as direct straight edges with a centered verb label.
 * N-N, n-ary, reflexive, attribute-carrying, or incomplete associations stay compact nodes.
 */
function shouldRenderAsDirectEdge(
  assoc: McdAssociation,
  style: McdAssociationStyle,
  entityIds: Set<string>,
): boolean {
  if (style !== "clean") return false;
  if (assoc.attributes.length > 0) return false;
  if (assoc.links.length !== 2) return false;

  const [a, b] = assoc.links;
  if (!entityIds.has(a.entityId) || !entityIds.has(b.entityId)) return false;
  if (a.entityId === b.entityId) return false;

  const aMany = isCardinalityMany(a.cardinality.max);
  const bMany = isCardinalityMany(b.cardinality.max);
  // N-N associations keep a visible node so they stand out as join tables
  if (aMany && bMany) return false;

  return true;
}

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

  const {
    mcdAssociationStyle,
    edgeRoutingStyle,
    setMcdAssociationStyle,
    setEdgeRoutingStyle,
  } = useUiStore();
  const { getNodes, setCenter, screenToFlowPosition, fitView } = useReactFlow();
  const [searchOpen, setSearchOpen] = useState(false);

  const getNodeRects = useCallback((): Array<NodeRect & { nodeType: string }> => {
    return getNodes().map((n) => {
      const fallbackWidth =
        n.type === "mcdEntity"
          ? 240
          : n.type === "mcdInheritance"
            ? 56
            : 150;
      const fallbackHeight =
        n.type === "mcdEntity"
          ? 160
          : n.type === "mcdInheritance"
            ? 44
            : 44;
      return {
        id: n.id,
        nodeType: n.type ?? "mcdEntity",
        x: n.position.x,
        y: n.position.y,
        width: n.measured?.width ?? fallbackWidth,
        height: n.measured?.height ?? fallbackHeight,
      };
    });
  }, [getNodes]);

  useEffect(() => {
    if (!focusRequest) return;
    void setCenter(
      focusRequest.position.x + 100,
      focusRequest.position.y + 60,
      { zoom: 1, duration: 280 },
    );
  }, [focusRequest, setCenter]);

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

  const entityIds = useMemo(
    () => new Set(project.mcd.entities.map((e) => e.id)),
    [project.mcd.entities],
  );

  const directAssocIds = useMemo(() => {
    const set = new Set<string>();
    for (const assoc of project.mcd.associations) {
      if (shouldRenderAsDirectEdge(assoc, mcdAssociationStyle, entityIds)) {
        set.add(assoc.id);
      }
    }
    return set;
  }, [project.mcd.associations, mcdAssociationStyle, entityIds]);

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
      if (directAssocIds.has(assoc.id)) continue;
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
  }, [project.mcd, selection, diagCounts, weakEntityIds, directAssocIds]);

  const edges = useMemo<MeriseFlowEdge[]>(() => {
    const list: MeriseFlowEdge[] = [];
    const entityPosMap = new Map(
      project.mcd.entities.map((e) => [e.id, e.position]),
    );

    // Count parallel direct-binary edges between the same unordered entity pair
    const directPairCounts = new Map<string, number>();
    const directPairSeen = new Map<string, number>();
    for (const assoc of project.mcd.associations) {
      if (!directAssocIds.has(assoc.id)) continue;
      const pairKey = [assoc.links[0].entityId, assoc.links[1].entityId]
        .sort()
        .join("::");
      directPairCounts.set(pairKey, (directPairCounts.get(pairKey) ?? 0) + 1);
    }

    for (const assoc of project.mcd.associations) {
      const counts = diagCounts.get(`association:${assoc.id}`) ?? {
        errors: 0,
        warnings: 0,
      };

      // Mode Hybride Épuré: direct straight edge between the 2 entities
      if (directAssocIds.has(assoc.id)) {
        const [linkA, linkB] = assoc.links;
        const posA = entityPosMap.get(linkA.entityId);
        const posB = entityPosMap.get(linkB.entityId);
        if (!posA || !posB) continue;

        const pairKey = [linkA.entityId, linkB.entityId].sort().join("::");
        const totalPair = directPairCounts.get(pairKey) ?? 1;
        const idx = directPairSeen.get(pairKey) ?? 0;
        directPairSeen.set(pairKey, idx + 1);
        const parallelOffset =
          totalPair > 1 ? (idx - (totalPair - 1) / 2) * 1.6 : 0;

        const { sourceHandle, targetHandle } = chooseBestHandles(posA, posB);

        list.push({
          id: `edge:direct:${assoc.id}`,
          type: "meriseEdge",
          source: `entity:${linkA.entityId}`,
          target: `entity:${linkB.entityId}`,
          sourceHandle,
          targetHandle,
          selected:
            selection?.kind === "association" && selection.id === assoc.id,
          data: {
            kind: "direct-binary",
            verbLabel: assoc.name,
            sourceCardinalityLabel: `${linkA.cardinality.min},${linkA.cardinality.max}`,
            sourceRole: linkA.role,
            sourceIsRelative: linkA.isRelativeIdentifier,
            targetCardinalityLabel: `${linkB.cardinality.min},${linkB.cardinality.max}`,
            targetRole: linkB.role,
            targetIsRelative: linkB.isRelativeIdentifier,
            errorCount: counts.errors,
            warningCount: counts.warnings,
            parallelOffset,
            ownerKind: "association",
            ownerId: assoc.id,
          },
        });
        continue;
      }

      // Node-based association: straight links from each entity to the association node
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

        const parallelOffset =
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
            parallelOffset,
            ownerKind: "association",
            ownerId: assoc.id,
          },
        });
      }
    }

    // Inheritance edges (straight segments)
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
  }, [project.mcd, selection, directAssocIds, diagCounts]);

  const buildObstaclesForDrag = useCallback(
    (
      draggedId: string,
      draggedType: string,
      rects: Array<NodeRect & { nodeType: string }>,
    ): NodeRect[] => {
      const rectById = new Map(rects.map((r) => [r.id, r]));
      const obstacles: NodeRect[] = [];

      // Pre-compute required clearance between pairs of entities linked by a direct-binary verb
      // so the two cardinality pills + centered verb pill NEVER overlap each other.
      const directPairClearance = new Map<
        string,
        { padX: number; padY: number }
      >();
      for (const edge of edges) {
        if (edge.data?.kind !== "direct-binary") continue;
        const verbLen = (edge.data.verbLabel ?? "Association").length;
        const estimatedVerbWidth = Math.max(88, verbLen * 7.8 + 42);
        // Horizontal: left card (50) + gap (14) + verb + gap (14) + right card (50)
        const requiredPadX = Math.round(estimatedVerbWidth + 132);
        // Vertical: top card (34) + gap (12) + verb (34) + gap (12) + bottom card (34) + margin
        const requiredPadY = 144;

        const pairKey = [edge.source, edge.target].sort().join("::");
        const prev = directPairClearance.get(pairKey);
        directPairClearance.set(pairKey, {
          padX: Math.max(prev?.padX ?? 0, requiredPadX),
          padY: Math.max(prev?.padY ?? 0, requiredPadY),
        });
      }

      // 1. All other nodes with adaptive directional padding:
      //    - Association <-> Entity: extra clearance (72x64) so it never hits cardinalities
      //    - Direct-binary connected Entity <-> Entity: clearance sized for card + verb + card
      //    - Other nodes: comfortable separation (28px)
      for (const r of rects) {
        if (r.id === draggedId) continue;
        const isAssocVsEntity =
          (draggedType === "mcdAssociation" && r.nodeType === "mcdEntity") ||
          (draggedType === "mcdEntity" && r.nodeType === "mcdAssociation");

        const pairKey = [draggedId, r.id].sort().join("::");
        const directClearance = directPairClearance.get(pairKey);

        obstacles.push({
          id: r.id,
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          paddingX: directClearance
            ? directClearance.padX
            : isAssocVsEntity
              ? 74
              : 28,
          paddingY: directClearance
            ? directClearance.padY
            : isAssocVsEntity
              ? 66
              : 28,
        });
      }

      // 2. Protected zones for rendered cardinality pills & direct-binary verb pills
      //    (so neither associations nor entities can be dropped onto another edge's cardinalities)
      const anchorOffset = (
        rect: NodeRect,
        side: string | null | undefined,
        dist: number,
      ): Position => {
        switch (side) {
          case "left":
            return { x: rect.x - dist, y: rect.y + rect.height / 2 };
          case "right":
            return { x: rect.x + rect.width + dist, y: rect.y + rect.height / 2 };
          case "top":
            return { x: rect.x + rect.width / 2, y: rect.y - dist };
          case "bottom":
          default:
            return { x: rect.x + rect.width / 2, y: rect.y + rect.height + dist };
        }
      };

      const CARD_W = 44;
      const CARD_H = 26;

      for (const edge of edges) {
        const edgeData = edge.data;
        if (!edgeData) continue;
        // Skip edges directly attached to the node being dragged (they move dynamically with it)
        if (edge.source === draggedId || edge.target === draggedId) continue;

        const srcRect = rectById.get(edge.source);
        const tgtRect = rectById.get(edge.target);

        if (edgeData.kind === "association-link" && srcRect) {
          const center = anchorOffset(srcRect, edge.sourceHandle, 24);
          obstacles.push({
            id: `card:${edge.id}`,
            x: center.x - CARD_W / 2,
            y: center.y - CARD_H / 2,
            width: CARD_W,
            height: CARD_H,
            padding: 10,
          });
        } else if (edgeData.kind === "direct-binary" && srcRect && tgtRect) {
          const c1 = anchorOffset(srcRect, edge.sourceHandle, 24);
          const c2 = anchorOffset(tgtRect, edge.targetHandle, 24);
          obstacles.push(
            {
              id: `card-src:${edge.id}`,
              x: c1.x - CARD_W / 2,
              y: c1.y - CARD_H / 2,
              width: CARD_W,
              height: CARD_H,
              padding: 10,
            },
            {
              id: `card-tgt:${edge.id}`,
              x: c2.x - CARD_W / 2,
              y: c2.y - CARD_H / 2,
              width: CARD_W,
              height: CARD_H,
              padding: 10,
            },
          );
        }
      }

      return obstacles;
    },
    [edges],
  );

  const handleNodesChange: OnNodesChange<McdCanvasNode> = useCallback(
    (changes) => {
      const posChanges = changes.getByType("position");
      if (posChanges.length === 0) return;

      const rects = getNodeRects();
      const rectById = new Map(rects.map((r) => [r.id, r]));

      for (const change of posChanges) {
        if (!change.position) continue;
        const parsed = parseNodeId(change.id);
        if (!parsed) continue;

        const selfRect = rectById.get(change.id);
        const obstacles = selfRect
          ? buildObstaclesForDrag(change.id, selfRect.nodeType, rects)
          : [];
        const safePos = selfRect
          ? resolveNonOverlappingPosition(
              change.position,
              selfRect.width,
              selfRect.height,
              obstacles,
              { x: selfRect.x, y: selfRect.y },
              28,
            )
          : change.position;

        // Update rect snapshot for subsequent changes in the same batch
        if (selfRect) {
          selfRect.x = safePos.x;
          selfRect.y = safePos.y;
        }

        moveNodePosition(parsed.kind, parsed.id, safePos, false);
      }
    },
    [getNodeRects, buildObstaclesForDrag, moveNodePosition],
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

  const getViewportSpawnPosition = useCallback(
    (width: number, height: number, nodeType: string): Position => {
      const raw = screenToFlowPosition({
        x: window.innerWidth * 0.42,
        y: window.innerHeight * 0.45,
      });
      const obstacles = buildObstaclesForDrag("__new__", nodeType, getNodeRects());
      return findFreeSpawnPosition(
        { x: Math.round(raw.x), y: Math.round(raw.y) },
        width,
        height,
        obstacles,
        28,
      );
    },
    [screenToFlowPosition, buildObstaclesForDrag, getNodeRects],
  );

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
            associationStyle={mcdAssociationStyle}
            edgeRoutingStyle={edgeRoutingStyle}
            onChangeAssociationStyle={setMcdAssociationStyle}
            onChangeEdgeRoutingStyle={setEdgeRoutingStyle}
            onAddEntity={() =>
              addEntity(getViewportSpawnPosition(240, 150, "mcdEntity"))
            }
            onAddAssociation={() =>
              addAssociation(
                getViewportSpawnPosition(150, 44, "mcdAssociation"),
              )
            }
            onAddInheritance={() =>
              addInheritance(getViewportSpawnPosition(60, 44, "mcdInheritance"))
            }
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
              gauche, ou survolez le bord d&apos;une entité pour tirer un lien.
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
