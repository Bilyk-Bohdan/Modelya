export function isTauri(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in window
  );
}

export function isMacOs(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /mac/i.test(navigator.platform ?? "") ||
    /macintosh|mac os x/i.test(navigator.userAgent ?? "")
  );
}

/**
 * True when running inside the native macOS desktop Tauri app,
 * where File / Export actions live in the macOS top system menu bar.
 */
export function isTauriMacOs(): boolean {
  return isTauri() && isMacOs();
}
