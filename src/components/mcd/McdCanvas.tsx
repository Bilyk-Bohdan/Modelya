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
  type Connection,
  type Edge,
  type Node,
  type OnNodesChange,
} from "@xyflow/react";
import {
  computeDistributedBorderOffsets,
  computeMagneticAlignment,
  findFreeSpawnPosition,
  resolveNonOverlappingPosition,
  type AlignmentCandidate,
  type AlignmentGuide,
  type EdgeAnchorInput,
  type HandleSide,
  type McdAssociation,
  type NodeRect,
  type Position,
  type ValidationDiagnostic,
} from "@/core";
import { AlignmentGuidesOverlay } from "@/components/canvas/AlignmentGuidesOverlay";
import { useT } from "@/lib/i18n";
import type { ResolvedTheme } from "@/lib/theme";
import {
  useProjectStore,
  type EditorSelection,
  type SelectionTargetKind,
} from "@/store/projectStore";
import { useUiStore } from "@/store/uiStore";
import { AssociationNode, type AssociationFlowNode } from "./AssociationNode";
import { ConstraintNode, type ConstraintFlowNode } from "./ConstraintNode";
import { ContextMenu, type CanvasContextMenuState } from "./ContextMenu";
import { EntityNode, type EntityFlowNode } from "./EntityNode";
import { GroupNode, type GroupFlowNode } from "./GroupNode";
import { InheritanceNode, type InheritanceFlowNode } from "./InheritanceNode";
import { McdToolbar } from "./McdToolbar";
import { MeriseEdge, type MeriseFlowEdge } from "./MeriseEdge";
import { QuickSearchModal } from "./QuickSearchModal";

type McdCanvasNode =
  | EntityFlowNode
  | AssociationFlowNode
  | InheritanceFlowNode
  | ConstraintFlowNode
  | GroupFlowNode;

const NODE_TYPES = {
  mcdEntity: EntityNode,
  mcdAssociation: AssociationNode,
  mcdInheritance: InheritanceNode,
  mcdConstraint: ConstraintNode,
  mcdGroup: GroupNode,
};

const EDGE_TYPES = {
  meriseEdge: MeriseEdge,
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
  if (nodeId.startsWith("constraint:")) {
    return { kind: "constraint", id: nodeId.slice("constraint:".length) };
  }
  if (nodeId.startsWith("group:")) {
    return { kind: "group", id: nodeId.slice("group:".length) };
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
  const { tr } = useT();
  const {
    project,
    selection,
    past,
    future,
    setSelection,
    deleteSelection,
    duplicateSelection,
    undo,
    redo,
    recordHistorySnapshot,
    addEntity,
    addAssociation,
    addInheritance,
    addConstraint,
    addGroup,
    resetAssociationPosition,
    moveNodePosition,
    connectCanvasNodes,
    autoLayoutMcd,
  } = useProjectStore();

  const { edgeRoutingStyle, setEdgeRoutingStyle } = useUiStore();
  const { getNodes, setCenter, screenToFlowPosition, fitView } = useReactFlow();
  const [searchOpen, setSearchOpen] = useState(false);
  const [contextMenu, setContextMenu] =
    useState<CanvasContextMenuState | null>(null);
  const [linkMode, setLinkMode] = useState<{
    active: boolean;
    sourceEntityId: string | null;
  }>({ active: false, sourceEntityId: null });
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

  const getNodeRects = useCallback((): Array<
    NodeRect & { nodeType: string }
  > => {
    return getNodes().map((n) => {
      const fallbackWidth =
        n.type === "mcdEntity"
          ? 240
          : n.type === "mcdInheritance"
            ? 56
            : n.type === "mcdConstraint"
              ? 60
              : n.type === "mcdGroup"
                ? 360
                : 140;
      const fallbackHeight =
        n.type === "mcdEntity"
          ? 160
          : n.type === "mcdInheritance"
            ? 44
            : n.type === "mcdConstraint"
              ? 36
              : n.type === "mcdGroup"
                ? 260
                : 36;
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

      if (event.key === "Escape" && linkMode.active) {
        event.preventDefault();
        setLinkMode({ active: false, sourceEntityId: null });
        return;
      }

      if (!mod && event.key.toLowerCase() === "l") {
        event.preventDefault();
        setLinkMode((prev) =>
          prev.active
            ? { active: false, sourceEntityId: null }
            : {
                active: true,
                sourceEntityId:
                  selection?.kind === "entity" ? selection.id : null,
              },
        );
        return;
      }

      if (mod && event.key.toLowerCase() === "d" && selection) {
        event.preventDefault();
        duplicateSelection();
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
  }, [selection, deleteSelection, duplicateSelection, linkMode.active]);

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

    // 1. Zones visuelles en arrière-plan (zIndex négatif)
    for (const group of project.mcd.groups) {
      list.push({
        id: `group:${group.id}`,
        type: "mcdGroup",
        position: group.position,
        zIndex: -1,
        style: { width: group.width, height: group.height },
        selected: selection?.kind === "group" && selection.id === group.id,
        data: { group },
      });
    }

    for (const entity of project.mcd.entities) {
      const counts = diagCounts.get(`entity:${entity.id}`) ?? {
        errors: 0,
        warnings: 0,
      };
      list.push({
        id: `entity:${entity.id}`,
        type: "mcdEntity",
        position: entity.position,
        zIndex: 2,
        selected:
          selection?.kind === "entity" && selection.id === entity.id,
        data: {
          entity,
          errorCount: counts.errors,
          warningCount: counts.warnings,
          isWeakEntity: weakEntityIds.has(entity.id),
          isLinkSource:
            linkMode.active && linkMode.sourceEntityId === entity.id,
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
        zIndex: 2,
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
        zIndex: 2,
        selected:
          selection?.kind === "inheritance" && selection.id === inh.id,
        data: {
          inheritance: inh,
          errorCount: counts.errors,
        },
      });
    }

    for (const cst of project.mcd.constraints ?? []) {
      const counts = diagCounts.get(`constraint:${cst.id}`) ?? {
        errors: 0,
        warnings: 0,
      };
      list.push({
        id: `constraint:${cst.id}`,
        type: "mcdConstraint",
        position: cst.position,
        zIndex: 2,
        selected:
          selection?.kind === "constraint" && selection.id === cst.id,
        data: {
          constraint: cst,
          errorCount: counts.errors,
          warningCount: counts.warnings,
        },
      });
    }

    return list;
  }, [project.mcd, selection, diagCounts, weakEntityIds, linkMode]);

  const edges = useMemo<MeriseFlowEdge[]>(() => {
    const rawEdges: MeriseFlowEdge[] = [];
    const anchorInputs: EdgeAnchorInput[] = [];

    const entityMap = new Map(project.mcd.entities.map((e) => [e.id, e]));
    const getEntitySize = (id: string) => {
      const e = entityMap.get(id);
      const rows = Math.max(1, e?.attributes.length ?? 1);
      return { width: 236, height: 42 + rows * 26 };
    };
    const getAssocSize = (assoc: McdAssociation) => ({
      width:
        assoc.attributes.length > 0
          ? 180
          : Math.max(106, assoc.name.length * 7.5 + 36),
      height:
        assoc.attributes.length > 0
          ? 32 + assoc.attributes.length * 22 + 8
          : 30,
    });

    for (const assoc of project.mcd.associations) {
      const assocSize = getAssocSize(assoc);
      const assocCenter = {
        x: assoc.position.x + assocSize.width / 2,
        y: assoc.position.y + assocSize.height / 2,
      };

      for (const link of assoc.links) {
        const entity = entityMap.get(link.entityId);
        if (!entity) continue;

        const entitySize = getEntitySize(entity.id);
        const entityCenter = {
          x: entity.position.x + entitySize.width / 2,
          y: entity.position.y + entitySize.height / 2,
        };

        const { sourceHandle, targetHandle } = chooseBestHandles(
          entityCenter,
          assocCenter,
        );
        const edgeId = `edge:${assoc.id}:${link.id}`;

        anchorInputs.push({
          id: edgeId,
          sourceId: `entity:${link.entityId}`,
          sourceSide: sourceHandle,
          sourceCenter: entityCenter,
          sourceSize: entitySize,
          targetId: `association:${assoc.id}`,
          targetSide: targetHandle,
          targetCenter: assocCenter,
          targetSize: assocSize,
        });

        rawEdges.push({
          id: edgeId,
          type: "meriseEdge",
          source: `entity:${link.entityId}`,
          target: `association:${assoc.id}`,
          sourceHandle,
          targetHandle,
          selected:
            selection?.kind === "association" && selection.id === assoc.id,
          data: {
            kind: "association-link",
            linkId: link.id,
            cardinality: link.cardinality,
            cardinalityLabel: `${link.cardinality.min},${link.cardinality.max}`,
            role: link.role,
            isRelativeIdentifier: link.isRelativeIdentifier,
            ownerKind: "association",
            ownerId: assoc.id,
          },
        });
      }
    }

    for (const inh of project.mcd.inheritances) {
      const inhSize = { width: 54, height: 40 };
      const inhCenter = {
        x: inh.position.x + inhSize.width / 2,
        y: inh.position.y + inhSize.height / 2,
      };

      const parentEntity = entityMap.get(inh.parentEntityId);
      if (parentEntity) {
        const parentSize = getEntitySize(parentEntity.id);
        const parentCenter = {
          x: parentEntity.position.x + parentSize.width / 2,
          y: parentEntity.position.y + parentSize.height / 2,
        };
        const edgeId = `edge:inh-parent:${inh.id}`;
        anchorInputs.push({
          id: edgeId,
          sourceId: `entity:${inh.parentEntityId}`,
          sourceSide: "bottom",
          sourceCenter: parentCenter,
          sourceSize: parentSize,
          targetId: `inheritance:${inh.id}`,
          targetSide: "top",
          targetCenter: inhCenter,
          targetSize: inhSize,
        });
        rawEdges.push({
          id: edgeId,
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
        const childEntity = entityMap.get(childId);
        if (!childEntity) continue;
        const childSize = getEntitySize(childId);
        const childCenter = {
          x: childEntity.position.x + childSize.width / 2,
          y: childEntity.position.y + childSize.height / 2,
        };
        const edgeId = `edge:inh-child:${inh.id}:${childId}`;
        anchorInputs.push({
          id: edgeId,
          sourceId: `inheritance:${inh.id}`,
          sourceSide: "bottom",
          sourceCenter: inhCenter,
          sourceSize: inhSize,
          targetId: `entity:${childId}`,
          targetSide: "top",
          targetCenter: childCenter,
          targetSize: childSize,
        });
        rawEdges.push({
          id: edgeId,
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

    // Contraintes logiques inter-associations (lignes pointillées + flèche sur cible d'inclusion)
    const assocMap = new Map(project.mcd.associations.map((a) => [a.id, a]));
    for (const cst of project.mcd.constraints ?? []) {
      const cstSize = { width: 58, height: 36 };
      const cstCenter = {
        x: cst.position.x + cstSize.width / 2,
        y: cst.position.y + cstSize.height / 2,
      };
      const isSelected =
        selection?.kind === "constraint" && selection.id === cst.id;

      for (const assocId of cst.associationIds) {
        const assoc = assocMap.get(assocId);
        if (!assoc) continue;
        const assocSize = getAssocSize(assoc);
        const assocCenter = {
          x: assoc.position.x + assocSize.width / 2,
          y: assoc.position.y + assocSize.height / 2,
        };
        const { sourceHandle, targetHandle } = chooseBestHandles(
          cstCenter,
          assocCenter,
        );
        const edgeId = `edge:cst:${cst.id}:${assocId}`;
        const isInclusionTarget =
          cst.operator === "INCLUSION" &&
          Boolean(cst.sourceAssociationId) &&
          assocId !== cst.sourceAssociationId;

        anchorInputs.push({
          id: edgeId,
          sourceId: `constraint:${cst.id}`,
          sourceSide: sourceHandle,
          sourceCenter: cstCenter,
          sourceSize: cstSize,
          targetId: `association:${assocId}`,
          targetSide: targetHandle,
          targetCenter: assocCenter,
          targetSize: assocSize,
        });

        rawEdges.push({
          id: edgeId,
          type: "meriseEdge",
          source: `constraint:${cst.id}`,
          target: `association:${assocId}`,
          sourceHandle,
          targetHandle,
          selected: isSelected,
          ...(isInclusionTarget
            ? {
                markerEnd: {
                  type: MarkerType.ArrowClosed,
                  width: 15,
                  height: 15,
                  color: isSelected ? "var(--accent)" : "var(--merise-error)",
                },
              }
            : {}),
          data: {
            kind: "constraint-link",
            isInclusionTarget,
            ownerKind: "constraint",
            ownerId: cst.id,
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
  }, [project.mcd, selection]);

  const buildObstaclesForDrag = useCallback(
    (
      draggedId: string,
      draggedType: string,
      rects: Array<NodeRect & { nodeType: string }>,
    ): NodeRect[] => {
      const rectById = new Map(rects.map((r) => [r.id, r]));
      const obstacles: NodeRect[] = [];

      // When dragging an entity, its auto-following associations move with it smoothly,
      // and we enforce enough clearance between the two linked entities so the centered
      // association capsule + both cardinalities NEVER overlap.
      const autoFollowAssocNodeIds = new Set<string>();
      const linkedEntityPairClearance = new Map<
        string,
        { padX: number; padY: number }
      >();

      if (draggedType === "mcdEntity") {
        const draggedEntityId = draggedId.slice("entity:".length);
        for (const assoc of project.mcd.associations) {
          if (assoc.manualPosition) continue;
          const isLinked = assoc.links.some(
            (l) => l.entityId === draggedEntityId,
          );
          if (!isLinked) continue;
          autoFollowAssocNodeIds.add(`association:${assoc.id}`);

          const assocRect = rectById.get(`association:${assoc.id}`);
          const assocW =
            assocRect?.width ??
            Math.max(106, assoc.name.length * 7.5 + 36);
          const assocH = assocRect?.height ?? 34;

          for (const link of assoc.links) {
            if (link.entityId === draggedEntityId) continue;
            const otherNodeId = `entity:${link.entityId}`;
            const prev = linkedEntityPairClearance.get(otherNodeId);
            // Left card + gap (72) + assoc capsule + right card + gap (72)
            linkedEntityPairClearance.set(otherNodeId, {
              padX: Math.max(prev?.padX ?? 0, Math.round(assocW + 144)),
              padY: Math.max(prev?.padY ?? 0, Math.round(assocH + 128)),
            });
          }
        }
      }

      // 1. All other nodes with adaptive directional padding (exclude background groups)
      for (const r of rects) {
        if (r.id === draggedId) continue;
        if (r.nodeType === "mcdGroup") continue;
        if (autoFollowAssocNodeIds.has(r.id)) continue;

        const isAssocVsEntity =
          (draggedType === "mcdAssociation" && r.nodeType === "mcdEntity") ||
          (draggedType === "mcdEntity" && r.nodeType === "mcdAssociation");

        const pairClearance = linkedEntityPairClearance.get(r.id);

        obstacles.push({
          id: r.id,
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          paddingX: pairClearance
            ? pairClearance.padX
            : isAssocVsEntity
              ? 74
              : 28,
          paddingY: pairClearance
            ? pairClearance.padY
            : isAssocVsEntity
              ? 66
              : 28,
        });
      }

      // 2. Protected zones for rendered cardinality pills of unrelated edges
      const anchorOffset = (
        rect: NodeRect,
        side: string | null | undefined,
        dist: number,
      ): Position => {
        switch (side) {
          case "left":
            return { x: rect.x - dist, y: rect.y + rect.height / 2 };
          case "right":
            return {
              x: rect.x + rect.width + dist,
              y: rect.y + rect.height / 2,
            };
          case "top":
            return { x: rect.x + rect.width / 2, y: rect.y - dist };
          case "bottom":
          default:
            return {
              x: rect.x + rect.width / 2,
              y: rect.y + rect.height + dist,
            };
        }
      };

      const CARD_W = 44;
      const CARD_H = 26;

      for (const edge of edges) {
        if (edge.data?.kind !== "association-link") continue;
        if (
          edge.source === draggedId ||
          edge.target === draggedId ||
          autoFollowAssocNodeIds.has(edge.target)
        ) {
          continue;
        }
        const srcRect = rectById.get(edge.source);
        if (!srcRect) continue;

        const center = anchorOffset(srcRect, edge.sourceHandle, 24);
        const shift = edge.data.sourceBorderOffset ?? 0;
        const shiftedCenter =
          edge.sourceHandle === "top" || edge.sourceHandle === "bottom"
            ? { x: center.x + shift, y: center.y }
            : { x: center.x, y: center.y + shift };
        obstacles.push({
          id: `card:${edge.id}`,
          x: shiftedCenter.x - CARD_W / 2,
          y: shiftedCenter.y - CARD_H / 2,
          width: CARD_W,
          height: CARD_H,
          padding: 10,
        });
      }

      return obstacles;
    },
    [edges, project.mcd.associations],
  );

  const handleNodesChange: OnNodesChange<McdCanvasNode> = useCallback(
    (changes) => {
      const posChanges = changes.getByType("position");
      if (posChanges.length === 0) return;

      const rects = getNodeRects();
      const rectById = new Map(rects.map((r) => [r.id, r]));
      let nextGuides: AlignmentGuide[] = [];

      for (const change of posChanges) {
        if (!change.position) continue;
        const parsed = parseNodeId(change.id);
        if (!parsed) continue;

        if (parsed.kind === "group") {
          const rounded = {
            x: Math.round(change.position.x),
            y: Math.round(change.position.y),
          };
          moveNodePosition("group", parsed.id, rounded, false);
          continue;
        }

        const selfRect = rectById.get(change.id);
        let targetPos = change.position;

        // Aimantation d'alignement au maintien de ⌘ (macOS) / Ctrl (Windows)
        if (alignModifierRef.current && selfRect) {
          const connectedNodeIds = new Set<string>();
          for (const edge of edges) {
            if (edge.source === change.id) connectedNodeIds.add(edge.target);
            if (edge.target === change.id) connectedNodeIds.add(edge.source);
          }
          // When dragging an entity, also treat entities sharing a direct association as connected neighbors
          if (parsed.kind === "entity") {
            for (const assoc of project.mcd.associations) {
              if (assoc.links.some((l) => l.entityId === parsed.id)) {
                for (const l of assoc.links) {
                  if (l.entityId !== parsed.id) {
                    connectedNodeIds.add(`entity:${l.entityId}`);
                  }
                }
              }
            }
          }

          const candidates: AlignmentCandidate[] = rects
            .filter(
              (r) =>
                r.id !== change.id &&
                r.nodeType !== "mcdGroup" &&
                !(
                  parsed.kind === "entity" &&
                  r.nodeType === "mcdAssociation" &&
                  connectedNodeIds.has(r.id)
                ),
            )
            .map((r) => ({
              id: r.id,
              x: r.x,
              y: r.y,
              width: r.width,
              height: r.height,
              connected: connectedNodeIds.has(r.id),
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

        const obstacles = selfRect
          ? buildObstaclesForDrag(change.id, selfRect.nodeType, rects)
          : [];
        const safePos = selfRect
          ? resolveNonOverlappingPosition(
              targetPos,
              selfRect.width,
              selfRect.height,
              obstacles,
              { x: selfRect.x, y: selfRect.y },
              28,
            )
          : targetPos;

        if (selfRect) {
          selfRect.x = safePos.x;
          selfRect.y = safePos.y;
        }

        moveNodePosition(parsed.kind, parsed.id, safePos, false);
      }

      setAlignmentGuides((prev) =>
        prev.length === 0 && nextGuides.length === 0 ? prev : nextGuides,
      );
    },
    [
      getNodeRects,
      buildObstaclesForDrag,
      moveNodePosition,
      edges,
      project.mcd.associations,
    ],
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
      setContextMenu(null);
      const parsed = parseNodeId(node.id);
      if (!parsed) return;

      if (linkMode.active && parsed.kind === "entity") {
        if (!linkMode.sourceEntityId) {
          setLinkMode({ active: true, sourceEntityId: parsed.id });
          setSelection(parsed);
          return;
        }
        connectCanvasNodes(
          `entity:${linkMode.sourceEntityId}`,
          `entity:${parsed.id}`,
        );
        setLinkMode({ active: false, sourceEntityId: null });
        return;
      }

      if (linkMode.active && parsed.kind === "association" && linkMode.sourceEntityId) {
        connectCanvasNodes(
          `entity:${linkMode.sourceEntityId}`,
          `association:${parsed.id}`,
        );
        setLinkMode({ active: false, sourceEntityId: null });
        return;
      }

      setSelection(parsed);
    },
    [setSelection, linkMode, connectCanvasNodes],
  );

  const handlePaneContextMenu = useCallback(
    (event: MouseEvent | React.MouseEvent) => {
      event.preventDefault();
      const flowPosition = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      setContextMenu({
        mode: "pane",
        screenX: event.clientX,
        screenY: event.clientY,
        flowPosition: {
          x: Math.round(flowPosition.x),
          y: Math.round(flowPosition.y),
        },
      });
    },
    [screenToFlowPosition],
  );

  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node) => {
      event.preventDefault();
      const parsed = parseNodeId(node.id);
      if (!parsed) return;
      setSelection(parsed);

      let label = "Élément";
      let canResetPosition = false;
      if (parsed.kind === "entity") {
        label =
          project.mcd.entities.find((e) => e.id === parsed.id)?.name ?? "Entité";
      } else if (parsed.kind === "association") {
        const assoc = project.mcd.associations.find((a) => a.id === parsed.id);
        label = assoc?.name ?? "Association";
        canResetPosition = Boolean(assoc?.manualPosition);
      } else if (parsed.kind === "inheritance") {
        label = "Héritage";
      } else if (parsed.kind === "constraint") {
        const cst = (project.mcd.constraints ?? []).find(
          (c) => c.id === parsed.id,
        );
        label = cst ? `Contrainte ${cst.operator}` : "Contrainte";
      } else if (parsed.kind === "group") {
        label =
          project.mcd.groups.find((g) => g.id === parsed.id)?.name ?? "Zone";
      }

      setContextMenu({
        mode: "node",
        screenX: event.clientX,
        screenY: event.clientY,
        selection: parsed,
        label,
        canDuplicate: parsed.kind !== "inheritance",
        canResetPosition,
      });
    },
    [project.mcd, setSelection],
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
      const obstacles = buildObstaclesForDrag(
        "__new__",
        nodeType,
        getNodeRects(),
      );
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
    project.mcd.inheritances.length === 0 &&
    project.mcd.groups.length === 0 &&
    (project.mcd.constraints?.length ?? 0) === 0;

  return (
    <div className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        connectionMode={ConnectionMode.Loose}
        onNodesChange={handleNodesChange}
        onNodeDragStart={() => {
          setContextMenu(null);
          recordHistorySnapshot();
        }}
        onNodeDragStop={() => setAlignmentGuides([])}
        onConnect={handleConnect}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={() => {
          setContextMenu(null);
          if (linkMode.active) {
            setLinkMode({ active: false, sourceEntityId: null });
          }
          setSelection(null);
        }}
        onPaneContextMenu={handlePaneContextMenu}
        onNodeContextMenu={handleNodeContextMenu}
        onMoveStart={() => setContextMenu(null)}
        className={resolvedTheme}
        onlyRenderVisibleElements
        fitView
        fitViewOptions={{ padding: 0.16 }}
        minZoom={0.15}
        maxZoom={2}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.25} />
        <AlignmentGuidesOverlay guides={alignmentGuides} />
        <Controls />
        <MiniMap
          pannable
          zoomable
          nodeColor={(node) => {
            if (node.type === "mcdGroup") return "transparent";
            if (node.type === "mcdEntity") return "var(--merise-entity)";
            if (node.type === "mcdAssociation")
              return "var(--merise-association)";
            if (node.type === "mcdInheritance")
              return "var(--merise-inheritance)";
            if (node.type === "mcdConstraint") return "var(--merise-error)";
            return "var(--minimap-node)";
          }}
        />

        <Panel position="top-left" className="!m-3">
          <McdToolbar
            edgeRoutingStyle={edgeRoutingStyle}
            linkModeActive={linkMode.active}
            onChangeEdgeRoutingStyle={setEdgeRoutingStyle}
            onToggleLinkMode={() =>
              setLinkMode((prev) =>
                prev.active
                  ? { active: false, sourceEntityId: null }
                  : {
                      active: true,
                      sourceEntityId:
                        selection?.kind === "entity" ? selection.id : null,
                    },
              )
            }
            onAddEntity={() =>
              addEntity(getViewportSpawnPosition(240, 150, "mcdEntity"))
            }
            onAddAssociation={() =>
              addAssociation(
                getViewportSpawnPosition(150, 44, "mcdAssociation"),
              )
            }
            onAddConstraint={(operator) =>
              addConstraint(
                getViewportSpawnPosition(64, 40, "mcdConstraint"),
                operator,
              )
            }
            onAddInheritance={() =>
              addInheritance(getViewportSpawnPosition(60, 44, "mcdInheritance"))
            }
            onAddGroup={() => {
              const raw = screenToFlowPosition({
                x: window.innerWidth * 0.34,
                y: window.innerHeight * 0.34,
              });
              addGroup({ x: Math.round(raw.x), y: Math.round(raw.y) });
            }}
            onAutoLayout={handleAutoLayout}
            onOpenSearch={() => setSearchOpen(true)}
            onUndo={undo}
            onRedo={redo}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
          />
        </Panel>

        {linkMode.active && (
          <Panel position="bottom-center" className="!mb-4">
            <div
              role="status"
              className="flex items-center gap-2 rounded-full border border-merise-association/50 bg-elevated/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-float backdrop-blur-md"
            >
              <span className="h-2 w-2 rounded-full bg-merise-association" />
              <span>
                {linkMode.sourceEntityId
                  ? tr(
                      `Cliquez sur la 2ᵉ entité à relier à « ${project.mcd.entities.find((e) => e.id === linkMode.sourceEntityId)?.name ?? ""} »`,
                      `Click the 2nd entity to link with "${project.mcd.entities.find((e) => e.id === linkMode.sourceEntityId)?.name ?? ""}"`,
                    )
                  : tr(
                      "Mode Relier : cliquez sur la 1ʳᵉ entité puis sur la 2ᵉ",
                      "Link mode: click the 1st entity, then the 2nd",
                    )}
              </span>
              <button
                type="button"
                onClick={() =>
                  setLinkMode({ active: false, sourceEntityId: null })
                }
                className="ml-1 rounded-md border border-border-subtle bg-subtle px-1.5 py-0.5 text-[10px] text-secondary hover:text-foreground"
              >
                {tr("Annuler", "Cancel")}
              </button>
            </div>
          </Panel>
        )}
      </ReactFlow>

      <ContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        onAddEntity={(pos) => addEntity(pos)}
        onAddAssociation={(pos) => addAssociation(pos)}
        onAddConstraint={(pos) => addConstraint(pos)}
        onAddInheritance={(pos) => addInheritance(pos)}
        onAddGroup={(pos) => addGroup(pos)}
        onDuplicate={duplicateSelection}
        onResetAssociationPosition={resetAssociationPosition}
        onDelete={deleteSelection}
      />

      {isEmpty && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
          <div className="pointer-events-auto max-w-sm rounded-xl border border-border bg-elevated/92 p-6 text-center shadow-float backdrop-blur-md">
            <p className="text-[11px] font-semibold tracking-wider text-accent uppercase">
              {tr("MCD vide", "Empty MCD")}
            </p>
            <h2 className="mt-2 text-base font-semibold text-foreground">
              {tr("Commencez votre schéma Merise", "Start your Merise schema")}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-secondary">
              {tr(
                "Ajoutez votre première entité via la barre d'outils en haut à gauche, ou faites clic droit sur le canvas.",
                "Add your first entity from the top-left toolbar, or right-click anywhere on the canvas.",
              )}
            </p>
            <button
              type="button"
              onClick={() => addEntity({ x: 260, y: 180 })}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              {tr("Créer une première entité", "Create first entity")}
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
