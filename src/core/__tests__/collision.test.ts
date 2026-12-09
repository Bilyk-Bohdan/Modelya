import { describe, expect, it } from "vitest";
import {
  findFreeSpawnPosition,
  rectsOverlap,
  resolveNonOverlappingPosition,
  type NodeRect,
} from "@/core";

describe("Anti-chevauchement des tables/entités (collision)", () => {
  const obstacle: NodeRect = {
    id: "table_a",
    x: 200,
    y: 200,
    width: 240,
    height: 160,
  };

  it("laisse la position intacte lorsqu'il n'y a aucune collision", () => {
    const pos = resolveNonOverlappingPosition(
      { x: 600, y: 200 },
      240,
      160,
      [obstacle],
      { x: 600, y: 200 },
      20,
    );
    expect(pos).toEqual({ x: 600, y: 200 });
  });

  it("repousse proprement un bloc déplacé sur un autre bloc sans chevauchement", () => {
    const pos = resolveNonOverlappingPosition(
      { x: 250, y: 210 },
      240,
      160,
      [obstacle],
      { x: 0, y: 0 },
      20,
    );
    expect(
      rectsOverlap({ ...pos, width: 240, height: 160 }, obstacle, 20),
    ).toBe(false);
  });

  it("trouve automatiquement une position libre lors de la création d'un nouveau bloc", () => {
    const spawn = findFreeSpawnPosition(
      { x: 210, y: 210 },
      240,
      160,
      [obstacle],
      24,
    );
    expect(
      rectsOverlap({ ...spawn, width: 240, height: 160 }, obstacle, 24),
    ).toBe(false);
  });

  it("respecte la marge étendue par obstacle (association vs entité et zones de cardinalités)", () => {
    const entityObstacle: NodeRect = {
      id: "entity:client",
      x: 200,
      y: 200,
      width: 240,
      height: 160,
      padding: 60,
    };
    const cardinalityObstacle: NodeRect = {
      id: "card:edge_1",
      x: 452,
      y: 267,
      width: 44,
      height: 26,
      padding: 10,
    };

    const pos = resolveNonOverlappingPosition(
      { x: 455, y: 260 },
      140,
      40,
      [entityObstacle, cardinalityObstacle],
      { x: 600, y: 260 },
      24,
    );

    expect(
      rectsOverlap({ ...pos, width: 140, height: 40 }, entityObstacle, 60),
    ).toBe(false);
    expect(
      rectsOverlap({ ...pos, width: 140, height: 40 }, cardinalityObstacle, 10),
    ).toBe(false);
  });

  it("maintient une distance minimale directionnelle entre deux entités reliées par un verbe direct", () => {
    const linkedEntity: NodeRect = {
      id: "entity:ligne",
      x: 100,
      y: 200,
      width: 240,
      height: 160,
      paddingX: 230,
      paddingY: 144,
    };

    // Tentative de placer Produit trop près horizontalement (160px de gap < 230px requis)
    const pos = resolveNonOverlappingPosition(
      { x: 500, y: 200 },
      240,
      160,
      [linkedEntity],
      { x: 600, y: 200 },
      28,
    );

    const horizontalGap = pos.x - (linkedEntity.x + linkedEntity.width);
    expect(horizontalGap).toBeGreaterThanOrEqual(230);
  });
});
