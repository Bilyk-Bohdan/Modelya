import { describe, expect, it } from "vitest";
import {
  computeDistributedBorderOffsets,
  type EdgeAnchorInput,
} from "@/core";

describe("Répartition des points d'ancrage sur les bords (edgeAnchors)", () => {
  it("garde un offset de 0 lorsqu'un seul trait utilise un côté", () => {
    const inputs: EdgeAnchorInput[] = [
      {
        id: "e1",
        sourceId: "entity:a",
        sourceSide: "right",
        sourceCenter: { x: 100, y: 100 },
        sourceSize: { width: 240, height: 160 },
        targetId: "assoc:1",
        targetSide: "left",
        targetCenter: { x: 400, y: 100 },
        targetSize: { width: 120, height: 32 },
      },
    ];

    const offsets = computeDistributedBorderOffsets(inputs);
    expect(offsets.get("e1")).toEqual({
      sourceBorderOffset: 0,
      targetBorderOffset: 0,
    });
  });

  it("répartit plusieurs traits sur le même côté dans l'ordre géométrique sans croisement", () => {
    // 2 associations partent du bord droit de entity:a : assoc_haut (y=40) et assoc_bas (y=240)
    const inputs: EdgeAnchorInput[] = [
      {
        id: "to_bottom",
        sourceId: "entity:a",
        sourceSide: "right",
        sourceCenter: { x: 100, y: 140 },
        sourceSize: { width: 240, height: 160 },
        targetId: "assoc:bas",
        targetSide: "left",
        targetCenter: { x: 420, y: 240 },
        targetSize: { width: 120, height: 32 },
      },
      {
        id: "to_top",
        sourceId: "entity:a",
        sourceSide: "right",
        sourceCenter: { x: 100, y: 140 },
        sourceSize: { width: 240, height: 160 },
        targetId: "assoc:haut",
        targetSide: "left",
        targetCenter: { x: 420, y: 40 },
        targetSize: { width: 120, height: 32 },
      },
    ];

    const offsets = computeDistributedBorderOffsets(inputs);
    const topOff = offsets.get("to_top")!.sourceBorderOffset;
    const bottomOff = offsets.get("to_bottom")!.sourceBorderOffset;

    // L'association du haut part plus haut (offset négatif) que celle du bas (offset positif)
    expect(topOff).toBeLessThan(0);
    expect(bottomOff).toBeGreaterThan(0);
    expect(topOff).toBe(-bottomOff);
  });

  it("sépare également les deux pattes d'une association réflexive sur le même côté", () => {
    const inputs: EdgeAnchorInput[] = [
      {
        id: "ref_1",
        sourceId: "entity:cat",
        sourceSide: "right",
        sourceCenter: { x: 100, y: 100 },
        sourceSize: { width: 240, height: 140 },
        targetId: "assoc:sous_cat",
        targetSide: "left",
        targetCenter: { x: 420, y: 100 },
        targetSize: { width: 140, height: 32 },
      },
      {
        id: "ref_2",
        sourceId: "entity:cat",
        sourceSide: "right",
        sourceCenter: { x: 100, y: 100 },
        sourceSize: { width: 240, height: 140 },
        targetId: "assoc:sous_cat",
        targetSide: "left",
        targetCenter: { x: 420, y: 100 },
        targetSize: { width: 140, height: 32 },
      },
    ];

    const offsets = computeDistributedBorderOffsets(inputs);
    expect(offsets.get("ref_1")!.sourceBorderOffset).not.toBe(
      offsets.get("ref_2")!.sourceBorderOffset,
    );
    expect(offsets.get("ref_1")!.targetBorderOffset).not.toBe(
      offsets.get("ref_2")!.targetBorderOffset,
    );
  });
});
