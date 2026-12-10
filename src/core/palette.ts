export type ColorTokenId =
  | "indigo"
  | "cyan"
  | "emerald"
  | "amber"
  | "rose"
  | "violet";

export interface PaletteSwatch {
  id: ColorTokenId;
  label: string;
  /** Primary accent hex (light / dark) */
  lightAccent: string;
  darkAccent: string;
  /** Subtle header/group background fill */
  lightSoft: string;
  darkSoft: string;
  /** Translucent border for groups */
  lightBorder: string;
  darkBorder: string;
}

export const MODELYA_PALETTE: readonly PaletteSwatch[] = [
  {
    id: "indigo",
    label: "Indigo",
    lightAccent: "#4F46E5",
    darkAccent: "#818CF8",
    lightSoft: "rgba(79, 70, 229, 0.09)",
    darkSoft: "rgba(129, 140, 248, 0.13)",
    lightBorder: "rgba(79, 70, 229, 0.28)",
    darkBorder: "rgba(129, 140, 248, 0.30)",
  },
  {
    id: "cyan",
    label: "Cyan",
    lightAccent: "#0284C7",
    darkAccent: "#38BDF8",
    lightSoft: "rgba(2, 132, 199, 0.09)",
    darkSoft: "rgba(56, 189, 248, 0.13)",
    lightBorder: "rgba(2, 132, 199, 0.28)",
    darkBorder: "rgba(56, 189, 248, 0.30)",
  },
  {
    id: "emerald",
    label: "Émeraude",
    lightAccent: "#059669",
    darkAccent: "#34D399",
    lightSoft: "rgba(5, 150, 105, 0.09)",
    darkSoft: "rgba(52, 211, 153, 0.13)",
    lightBorder: "rgba(5, 150, 105, 0.28)",
    darkBorder: "rgba(52, 211, 153, 0.30)",
  },
  {
    id: "amber",
    label: "Ambre",
    lightAccent: "#D97706",
    darkAccent: "#FBBF24",
    lightSoft: "rgba(217, 119, 6, 0.10)",
    darkSoft: "rgba(251, 191, 36, 0.13)",
    lightBorder: "rgba(217, 119, 6, 0.30)",
    darkBorder: "rgba(251, 191, 36, 0.30)",
  },
  {
    id: "rose",
    label: "Rose",
    lightAccent: "#E11D48",
    darkAccent: "#FB7185",
    lightSoft: "rgba(225, 29, 72, 0.09)",
    darkSoft: "rgba(251, 113, 133, 0.13)",
    lightBorder: "rgba(225, 29, 72, 0.28)",
    darkBorder: "rgba(251, 113, 133, 0.30)",
  },
  {
    id: "violet",
    label: "Violet",
    lightAccent: "#7C3AED",
    darkAccent: "#A78BFA",
    lightSoft: "rgba(124, 58, 237, 0.09)",
    darkSoft: "rgba(167, 139, 250, 0.13)",
    lightBorder: "rgba(124, 58, 237, 0.28)",
    darkBorder: "rgba(167, 139, 250, 0.30)",
  },
] as const;

export function getPaletteSwatch(
  colorId?: string,
): PaletteSwatch | undefined {
  if (!colorId) return undefined;
  return MODELYA_PALETTE.find((s) => s.id === colorId);
}

export function resolveSwatchColors(
  colorId: string | undefined,
  theme: "light" | "dark",
): { accent: string; soft: string; border: string } | null {
  const swatch = getPaletteSwatch(colorId);
  if (!swatch) return null;
  return theme === "dark"
    ? {
        accent: swatch.darkAccent,
        soft: swatch.darkSoft,
        border: swatch.darkBorder,
      }
    : {
        accent: swatch.lightAccent,
        soft: swatch.lightSoft,
        border: swatch.lightBorder,
      };
}
