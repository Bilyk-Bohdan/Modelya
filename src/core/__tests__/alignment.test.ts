import { describe, expect, it } from "vitest";
import { computeMagneticAlignment } from "@/core";

describe("alignment (aimantation au maintien de Cmd/Ctrl)", () => {
  it("aligne horizontalement le centre d'un nœud relié pour rendre le trait droit", () => {
    const result = computeMagneticAlignment({
      draggedId: "entity:b",
      desired: { x: 420, y: 128 },
      width: 220,
      height: 120,
      candidates: [
        {
          id: "entity:a",
          x: 40,
          y: 100,
          width: 220,
          height: 120,
          connected: true,
        },
      ],
    });

    // Le centre Y de entity:a est 160 -> entity:b (height 120) s'aimante à y = 100
    expect(result.position).toEqual({ x: 420, y: 100 });
    expect(result.guides).toHaveLength(1);
    expect(result.guides[0].orientation).toBe("horizontal");
    expect(result.guides[0].position).toBe(160);
  });

  it("donne priorité au voisin relié face à un nœud non relié plus proche", () => {
    const result = computeMagneticAlignment({
      draggedId: "entity:drag",
      desired: { x: 135, y: 350 },
      width: 200,
      height: 100,
      candidates: [
        {
          id: "entity:other",
          x: 130,
          y: 40,
          width: 200,
          height: 100,
          connected: false,
        },
        {
          id: "entity:connected",
          x: 100,
          y: 40,
          width: 200,
          height: 100,
          connected: true,
        },
      ],
    });

    expect(result.position.x).toBe(100);
    expect(result.guides[0].orientation).toBe("vertical");
  });

  it("ne modifie pas la position si aucun voisin n'est dans le rayon d'aimantation", () => {
    const result = computeMagneticAlignment({
      draggedId: "entity:b",
      desired: { x: 600, y: 500 },
      width: 200,
      height: 100,
      candidates: [
        {
          id: "entity:a",
          x: 40,
          y: 40,
          width: 200,
          height: 100,
          connected: true,
        },
      ],
    });

    expect(result.position).toEqual({ x: 600, y: 500 });
    expect(result.guides).toHaveLength(0);
  });
});
