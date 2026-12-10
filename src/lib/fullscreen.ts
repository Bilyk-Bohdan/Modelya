import { isTauri } from "./platform";

export async function getFullscreenState(): Promise<boolean> {
  if (isTauri()) {
    try {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      return await getCurrentWindow().isFullscreen();
    } catch {
      return false;
    }
  }
  if (typeof document === "undefined") return false;
  return Boolean(document.fullscreenElement);
}

export async function setFullscreenState(enabled: boolean): Promise<boolean> {
  if (isTauri()) {
    try {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      await getCurrentWindow().setFullscreen(enabled);
      return enabled;
    } catch {
      return false;
    }
  }

  if (typeof document === "undefined") return false;
  try {
    if (enabled) {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      }
      return true;
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen?.();
    }
    return false;
  } catch {
    return Boolean(document.fullscreenElement);
  }
}
