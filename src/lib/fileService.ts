import {
  deserializeProject,
  normalizeIdentifier,
  serializeProject,
  type ModelyaProject,
} from "@/core";
import { isTauri } from "@/lib/platform";

function triggerWebDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function extractFileName(filePath: string): string {
  const parts = filePath.split(/[/\\]/);
  return parts[parts.length - 1] || filePath;
}

export async function saveTextFile(params: {
  content: string;
  defaultFileName: string;
  mimeType: string;
  filterName: string;
  extensions: string[];
}): Promise<boolean> {
  const { content, defaultFileName, mimeType, filterName, extensions } = params;

  if (isTauri()) {
    const [{ save }, { writeTextFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const targetPath = await save({
      defaultPath: defaultFileName,
      filters: [{ name: filterName, extensions }],
    });
    if (!targetPath) return false;
    await writeTextFile(targetPath, content);
    return true;
  }

  triggerWebDownload(new Blob([content], { type: mimeType }), defaultFileName);
  return true;
}

export async function saveBinaryFile(params: {
  bytes: Uint8Array;
  defaultFileName: string;
  mimeType: string;
  filterName: string;
  extensions: string[];
}): Promise<boolean> {
  const { bytes, defaultFileName, mimeType, filterName, extensions } = params;

  if (isTauri()) {
    const [{ save }, { writeFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const targetPath = await save({
      defaultPath: defaultFileName,
      filters: [{ name: filterName, extensions }],
    });
    if (!targetPath) return false;
    await writeFile(targetPath, bytes);
    return true;
  }

  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  triggerWebDownload(new Blob([copy], { type: mimeType }), defaultFileName);
  return true;
}

export async function saveModelyaProject(
  project: ModelyaProject,
  existingPath: string | null = null,
  forceSaveAs = false,
): Promise<{ saved: boolean; filePath: string | null }> {
  const content = serializeProject(project);
  const defaultFileName = `${normalizeIdentifier(project.name, true)}.modelya`;

  if (isTauri()) {
    const [{ save }, { writeTextFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);

    let targetPath = existingPath;
    if (!targetPath || forceSaveAs) {
      const picked = await save({
        defaultPath: existingPath ?? defaultFileName,
        filters: [{ name: "Projet Modelya", extensions: ["modelya"] }],
      });
      if (!picked) {
        return { saved: false, filePath: existingPath };
      }
      targetPath = picked.endsWith(".modelya") ? picked : `${picked}.modelya`;
    }

    await writeTextFile(targetPath, content);
    return { saved: true, filePath: targetPath };
  }

  triggerWebDownload(
    new Blob([content], { type: "application/vnd.modelya+json;charset=utf-8" }),
    defaultFileName,
  );
  return { saved: true, filePath: existingPath };
}

export type OpenModelyaResult =
  | { ok: true; project: ModelyaProject; filePath: string | null; fileName: string }
  | { ok: false; error: string }
  | null;

export async function openModelyaFile(): Promise<OpenModelyaResult> {
  if (isTauri()) {
    const [{ open }, { readTextFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const selected = await open({
      multiple: false,
      filters: [{ name: "Projet Modelya", extensions: ["modelya", "json"] }],
    });
    if (!selected || Array.isArray(selected)) {
      return null;
    }
    const raw = await readTextFile(selected);
    const parsed = deserializeProject(raw);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    return {
      ok: true,
      project: parsed.project,
      filePath: selected,
      fileName: extractFileName(selected),
    };
  }

  // Web fallback: file picker input
  const file = await new Promise<File | null>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".modelya,.json,application/json";
    input.onchange = () => {
      resolve(input.files?.[0] ?? null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });

  if (!file) return null;

  const raw = await file.text();
  const parsed = deserializeProject(raw);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }
  return {
    ok: true,
    project: parsed.project,
    filePath: null,
    fileName: file.name,
  };
}

interface TauriOpenedFilePayload {
  path: string;
  content: string;
}

function parseOpenedPayload(
  payload: TauriOpenedFilePayload,
): OpenModelyaResult {
  const parsed = deserializeProject(payload.content);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }
  return {
    ok: true,
    project: parsed.project,
    filePath: payload.path,
    fileName: extractFileName(payload.path),
  };
}

/**
 * Loads a `.modelya` file passed at app launch (Finder / Explorer double-click)
 * and subscribes to live macOS file-open events while Modelya is already running.
 */
export async function initTauriFileOpenListener(
  onFileOpened: (result: NonNullable<OpenModelyaResult>) => void,
): Promise<() => void> {
  if (!isTauri()) {
    return () => {};
  }

  try {
    const [{ invoke }, { listen }] = await Promise.all([
      import("@tauri-apps/api/core"),
      import("@tauri-apps/api/event"),
    ]);

    const initial = await invoke<TauriOpenedFilePayload | null>(
      "take_initial_open_file",
    );
    if (initial) {
      const parsed = parseOpenedPayload(initial);
      if (parsed) onFileOpened(parsed);
    }

    const unlisten = await listen<TauriOpenedFilePayload>(
      "modelya://open-file",
      (event) => {
        const parsed = parseOpenedPayload(event.payload);
        if (parsed) onFileOpened(parsed);
      },
    );

    return unlisten;
  } catch {
    return () => {};
  }
}
