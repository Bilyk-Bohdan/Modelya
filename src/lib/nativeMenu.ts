import { isTauri } from "./platform";

export type NativeMenuAction =
  | "app-settings"
  | "app-check-updates"
  | "file-new"
  | "file-open"
  | "file-save"
  | "file-save-as"
  | "export-svg"
  | "export-png"
  | "export-pdf"
  | "export-sql"
  | "export-jmerise"
  | "edit-undo"
  | "edit-redo"
  | "view-mcd"
  | "view-mld"
  | "view-sql"
  | "view-toggle-inspector";

/**
 * Subscribes to native macOS top menu bar actions emitted by the Tauri backend.
 */
export async function initNativeMenuListener(
  onAction: (action: NativeMenuAction) => void,
): Promise<() => void> {
  if (!isTauri()) {
    return () => {};
  }

  try {
    const { listen } = await import("@tauri-apps/api/event");
    return await listen<NativeMenuAction>("modelya://menu-action", (event) => {
      onAction(event.payload);
    });
  } catch {
    return () => {};
  }
}
