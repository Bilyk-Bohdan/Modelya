import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkForUpdates,
  compareSemver,
  isUserFacingReleaseAsset,
  pickAssetForPlatform,
  type ReleaseAsset,
} from "@/lib/updater";

const SAMPLE_ASSETS: ReleaseAsset[] = [
  {
    name: "Modelya_3.0.1_x64-setup.exe",
    downloadUrl: "https://example.com/setup.exe",
    size: 4_500_000,
  },
  {
    name: "Modelya_3.0.1_windows-x64-portable.zip",
    downloadUrl: "https://example.com/windows-x64-portable.zip",
    size: 4_700_000,
  },
  {
    name: "Modelya_aarch64.app.tar.gz",
    downloadUrl: "https://example.com/aarch64.app.tar.gz",
    size: 4_700_000,
  },
];

describe("updater (semver, sélection d'installateur et GitHub Releases)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("compare correctement les versions semver avec ou sans préfixe v", () => {
    expect(compareSemver("v2.0.0", "1.0.0")).toBe(1);
    expect(compareSemver("1.10.0", "1.2.9")).toBe(1);
    expect(compareSemver("1.0.0", "v1.0.0")).toBe(0);
    expect(compareSemver("1.0.0", "1.0.1")).toBe(-1);
  });

  it("sélectionne le bon installateur selon la plateforme", () => {
    expect(pickAssetForPlatform(SAMPLE_ASSETS, "macos-arm64")).toBeNull();
    expect(pickAssetForPlatform(SAMPLE_ASSETS, "macos-x64")).toBeNull();
    expect(pickAssetForPlatform(SAMPLE_ASSETS, "windows-x64")?.name).toBe(
      "Modelya_3.0.1_x64-setup.exe",
    );
    expect(pickAssetForPlatform(SAMPLE_ASSETS, "other")).toBeNull();
  });

  it("détecte une nouvelle version disponible via l'API GitHub Releases", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          tag_name: "v3.0.1",
          name: "Modelya v3.0.1",
          body: "- Connecteurs logiques XOR/OR/AND",
          html_url: "https://github.com/Bilyk-Bohdan/Modelya/releases/tag/v3.0.1",
          assets: SAMPLE_ASSETS.map((a) => ({
            name: a.name,
            browser_download_url: a.downloadUrl,
            size: a.size,
          })),
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await checkForUpdates({
      currentVersion: "1.0.0",
      platformHint: "macos-arm64",
    });

    expect(result.status).toBe("available");
    if (result.status === "available") {
      expect(result.latestVersion).toBe("3.0.1");
      expect(result.platformHint).toBe("macos-arm64");
      expect(result.recommendedAsset).toBeNull();
    }
  });

  it("retourne up-to-date lorsque la version locale est déjà à jour", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          tag_name: "v1.0.0",
          html_url: "https://github.com/Bilyk-Bohdan/Modelya/releases/tag/v1.0.0",
          assets: [],
        }),
        { status: 200 },
      ),
    );

    const result = await checkForUpdates({ currentVersion: "1.0.0" });
    expect(result.status).toBe("up-to-date");
  });

  it("ne conserve que .exe et l'archive portable Windows et exclut .msi et les archives macOS", () => {
    expect(isUserFacingReleaseAsset("Modelya_3.0.1_x64-setup.exe")).toBe(true);
    expect(
      isUserFacingReleaseAsset("Modelya_3.0.1_windows-x64-portable.zip"),
    ).toBe(true);
    expect(isUserFacingReleaseAsset("Modelya_3.0.1_x64_en-US.msi")).toBe(false);
    expect(isUserFacingReleaseAsset("Modelya_3.0.1_aarch64.dmg")).toBe(false);
    expect(
      isUserFacingReleaseAsset("Modelya_3.0.1_macos-aarch64-portable.zip"),
    ).toBe(false);
    expect(isUserFacingReleaseAsset("Modelya_aarch64.app.tar.gz")).toBe(false);
  });

  it("gère proprement le mode hors ligne sans lever d'exception", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("offline"));

    const result = await checkForUpdates({ currentVersion: "1.0.0" });
    expect(result.status).toBe("error");
  });
});
