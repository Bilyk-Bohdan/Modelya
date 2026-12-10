import packageJson from "../../package.json";
import { isTauri } from "./platform";

export const GITHUB_REPO = "Bilyk-Bohdan/Modelya";
export const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;
export const GITHUB_RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases`;
export const CURRENT_APP_VERSION: string = packageJson.version;

export interface ReleaseAsset {
  name: string;
  downloadUrl: string;
  size: number;
}

export type PlatformHint = "macos-arm64" | "macos-x64" | "windows-x64" | "other";

export type UpdateCheckResult =
  | {
      status: "available";
      currentVersion: string;
      latestVersion: string;
      releaseName: string;
      releaseNotes: string;
      releaseUrl: string;
      publishedAt?: string;
      recommendedAsset: ReleaseAsset | null;
      allAssets: ReleaseAsset[];
    }
  | {
      status: "up-to-date";
      currentVersion: string;
      latestVersion: string;
      releaseUrl: string;
    }
  | {
      status: "error";
      currentVersion: string;
      error: string;
    };

function parseSemverTuple(raw: string): [number, number, number] {
  const cleaned = raw.trim().replace(/^v/i, "").split("-")[0] ?? "0.0.0";
  const parts = cleaned.split(".").map((segment) => {
    const n = Number.parseInt(segment, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

/**
 * Compares two semantic version strings (e.g. "v3.0.0" vs "2.0.0").
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const ta = parseSemverTuple(a);
  const tb = parseSemverTuple(b);
  for (let i = 0; i < 3; i += 1) {
    if (ta[i] > tb[i]) return 1;
    if (ta[i] < tb[i]) return -1;
  }
  return 0;
}

export function detectPlatformHint(): PlatformHint {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent.toLowerCase();
  const platform = (navigator.platform ?? "").toLowerCase();

  if (ua.includes("win") || platform.includes("win")) {
    return "windows-x64";
  }
  if (ua.includes("mac") || platform.includes("mac")) {
    return "macos-arm64";
  }
  return "other";
}

export async function getPlatformHint(): Promise<PlatformHint> {
  if (isTauri()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const raw = await invoke<string>("platform_hint");
      if (
        raw === "macos-arm64" ||
        raw === "macos-x64" ||
        raw === "windows-x64" ||
        raw === "other"
      ) {
        return raw;
      }
    } catch {
      // Fallback to browser user-agent detection
    }
  }
  return detectPlatformHint();
}

export async function openExternalUrl(url: string): Promise<void> {
  const trimmed = url.trim();
  if (!trimmed.startsWith("https://")) return;

  if (isTauri()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("open_external_url", { url: trimmed });
      return;
    } catch {
      // Fallback below
    }
  }

  if (typeof window !== "undefined") {
    window.open(trimmed, "_blank", "noopener,noreferrer");
  }
}

export function isUserFacingReleaseAsset(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith(".dmg") ||
    lower.endsWith(".exe") ||
    lower.endsWith(".msi") ||
    lower.endsWith("-portable.zip")
  );
}

export function pickAssetForPlatform(
  assets: ReleaseAsset[],
  hint: PlatformHint,
): ReleaseAsset | null {
  if (assets.length === 0) return null;

  if (hint === "macos-arm64") {
    return (
      assets.find((a) => /aarch64.*\.dmg$/i.test(a.name)) ??
      assets.find((a) => /arm64.*\.dmg$/i.test(a.name)) ??
      assets.find((a) => /macos-aarch64-portable\.zip$/i.test(a.name)) ??
      assets.find((a) => /\.dmg$/i.test(a.name)) ??
      null
    );
  }

  if (hint === "macos-x64") {
    return (
      assets.find((a) => /x64.*\.dmg$/i.test(a.name)) ??
      assets.find((a) => /intel.*\.dmg$/i.test(a.name)) ??
      assets.find((a) => /macos-x64-portable\.zip$/i.test(a.name)) ??
      assets.find((a) => /\.dmg$/i.test(a.name)) ??
      null
    );
  }

  if (hint === "windows-x64") {
    return (
      assets.find((a) => /setup\.exe$/i.test(a.name)) ??
      assets.find((a) => /windows-x64-portable\.zip$/i.test(a.name)) ??
      assets.find((a) => /\.exe$/i.test(a.name)) ??
      assets.find((a) => /\.msi$/i.test(a.name)) ??
      null
    );
  }

  return null;
}

export async function getCurrentAppVersion(): Promise<string> {
  if (isTauri()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const version = await invoke<string>("app_version");
      if (version) return version;
    } catch {
      // Fallback to bundled package.json version
    }
  }
  return CURRENT_APP_VERSION;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  assets?: Array<{
    name?: string;
    browser_download_url?: string;
    size?: number;
  }>;
}

async function fetchLatestReleaseJson(
  signal?: AbortSignal,
): Promise<GitHubReleaseResponse> {
  // In Tauri desktop, bypass WKWebView/WebView2 CORS restrictions via native Rust HTTP
  if (isTauri()) {
    const { invoke } = await import("@tauri-apps/api/core");
    const rawJson = await invoke<string>("fetch_latest_release");
    return JSON.parse(rawJson) as GitHubReleaseResponse;
  }

  const response = await fetch(GITHUB_LATEST_RELEASE_API, {
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return (await response.json()) as GitHubReleaseResponse;
}

export async function checkForUpdates(options?: {
  currentVersion?: string;
  platformHint?: PlatformHint;
  signal?: AbortSignal;
}): Promise<UpdateCheckResult> {
  const currentVersion =
    options?.currentVersion ?? (await getCurrentAppVersion());

  try {
    const data = await fetchLatestReleaseJson(options?.signal);
    const latestVersion = (data.tag_name ?? "").replace(/^v/i, "").trim();
    if (!latestVersion) {
      return {
        status: "error",
        currentVersion,
        error: "Réponse de version invalide depuis GitHub.",
      };
    }

    const releaseUrl = data.html_url ?? GITHUB_RELEASES_PAGE_URL;
    if (compareSemver(latestVersion, currentVersion) <= 0) {
      return {
        status: "up-to-date",
        currentVersion,
        latestVersion,
        releaseUrl,
      };
    }

    const rawAssets: ReleaseAsset[] = (data.assets ?? [])
      .filter(
        (a): a is { name: string; browser_download_url: string; size?: number } =>
          typeof a.name === "string" &&
          typeof a.browser_download_url === "string",
      )
      .map((a) => ({
        name: a.name,
        downloadUrl: a.browser_download_url,
        size: a.size ?? 0,
      }));

    const filteredAssets = rawAssets.filter((a) =>
      isUserFacingReleaseAsset(a.name),
    );
    const allAssets = filteredAssets.length > 0 ? filteredAssets : rawAssets;

    const hint = options?.platformHint ?? (await getPlatformHint());
    const recommendedAsset = pickAssetForPlatform(allAssets, hint);

    return {
      status: "available",
      currentVersion,
      latestVersion,
      releaseName: data.name?.trim() || `Modelya v${latestVersion}`,
      releaseNotes: data.body?.trim() || "",
      releaseUrl,
      publishedAt: data.published_at,
      recommendedAsset,
      allAssets,
    };
  } catch (err) {
    const detail =
      err instanceof Error && err.message.startsWith("HTTP ")
        ? `Impossible de contacter GitHub (${err.message}).`
        : "Vérification impossible (hors ligne ou réseau indisponible).";
    return {
      status: "error",
      currentVersion,
      error: detail,
    };
  }
}
