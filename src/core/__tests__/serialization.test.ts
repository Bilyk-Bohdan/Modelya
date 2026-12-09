import { describe, expect, it } from "vitest";
import {
  createEcommerceExampleProject,
  createEmptyProject,
  deserializeProject,
  MODELYA_SCHEMA_VERSION,
  serializeProject,
} from "@/core";

describe("Format .modelya (sérialisation / désérialisation)", () => {
  it("sérialise et recharge fidèlement un projet complet", () => {
    const original = createEcommerceExampleProject();
    const json = serializeProject(original);
    const result = deserializeProject(json);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.project.schemaVersion).toBe(MODELYA_SCHEMA_VERSION);
      expect(result.project.id).toBe(original.id);
      expect(result.project.mcd.entities).toHaveLength(
        original.mcd.entities.length,
      );
      expect(result.project.mcd.associations).toHaveLength(
        original.mcd.associations.length,
      );
      expect(result.project.mcd.inheritances).toHaveLength(
        original.mcd.inheritances.length,
      );
    }
  });

  it("rejette un JSON invalide", () => {
    const result = deserializeProject("{ invalid json");
    expect(result.ok).toBe(false);
  });

  it("rejette une version de schéma non supportée", () => {
    const proj = createEmptyProject();
    const raw = JSON.stringify({ ...proj, schemaVersion: 99 });
    const result = deserializeProject(raw);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("99");
    }
  });

  it("applique les options MLD par défaut lorsqu'elles sont absentes", () => {
    const minimal = JSON.stringify({
      schemaVersion: 1,
      id: "p1",
      name: "Minimal",
      mcd: { entities: [], associations: [] },
    });
    const result = deserializeProject(minimal);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.project.mldOptions.defaultInheritanceStrategy).toBe("joined");
      expect(result.project.mldOptions.snakeCaseIdentifiers).toBe(true);
      expect(result.project.mcd.inheritances).toEqual([]);
      expect(result.project.mcd.groups).toEqual([]);
    }
  });
});
