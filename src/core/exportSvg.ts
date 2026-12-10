import {
  computeDistributedBorderOffsets,
  type EdgeAnchorInput,
  type HandleSide,
} from "./edgeAnchors";
import { resolveSwatchColors } from "./palette";
import type {
  LogicalConstraintOperator,
  McdAssociation,
  McdAttribute,
  McdEntity,
  McdModel,
  MldColumn,
  MldModel,
  MldTable,
} from "./types";

export interface SvgExportOptions {
  theme?: "light" | "dark";
  title?: string;
  edgeRouting?: "orthogonal" | "straight";
}

interface Palette {
  canvas: string;
  card: string;
  border: string;
  borderSubtle: string;
  text: string;
  secondary: string;
  muted: string;
  entity: string;
  entitySoft: string;
  association: string;
  associationSoft: string;
  pk: string;
  fk: string;
  inheritance: string;
}

const LIGHT_PALETTE: Palette = {
  canvas: "#F4F5F7",
  card: "#FFFFFF",
  border: "#D5D8E0",
  borderSubtle: "#EAECEF",
  text: "#111318",
  secondary: "#525866",
  muted: "#7B8190",
  entity: "#4F46E5",
  entitySoft: "#EEF0FF",
  association: "#0284C7",
  associationSoft: "#E6F4FC",
  pk: "#D97706",
  fk: "#059669",
  inheritance: "#7C3AED",
};

const DARK_PALETTE: Palette = {
  canvas: "#0C0D10",
  card: "#1B1D22",
  border: "#2E313B",
  borderSubtle: "#252830",
  text: "#F3F4F6",
  secondary: "#A1A6B3",
  muted: "#6E7485",
  entity: "#818CF8",
  entitySoft: "#23253B",
  association: "#38BDF8",
  associationSoft: "#192A36",
  pk: "#FBBF24",
  fk: "#34D399",
  inheritance: "#A78BFA",
};

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatType(item: Pick<McdAttribute | MldColumn, "type" | "length" | "scale">): string {
  if (item.type === "DECIMAL" && (item.length || item.scale)) {
    return `DECIMAL(${item.length ?? 10},${item.scale ?? 2})`;
  }
  if ((item.type === "VARCHAR" || item.type === "CHAR") && item.length) {
    return `${item.type}(${item.length})`;
  }
  return item.type;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function getEntityBox(entity: McdEntity): Box {
  const w = 236;
  const rows = Math.max(1, entity.attributes.length);
  const h = 36 + rows * 24 + 10;
  return { x: entity.position.x, y: entity.position.y, w, h };
}

function getAssocBox(assoc: McdAssociation): Box {
  const hasAttrs = assoc.attributes.length > 0;
  const w = hasAttrs
    ? 180
    : Math.max(104, assoc.name.length * 7.5 + 36);
  const h = hasAttrs ? 32 + assoc.attributes.length * 22 + 8 : 30;
  return { x: assoc.position.x, y: assoc.position.y, w, h };
}

function getMldTableBox(table: MldTable): Box {
  const w = 256;
  const rows = Math.max(1, table.columns.length);
  const h = 36 + rows * 24 + 12;
  return { x: table.position.x, y: table.position.y, w, h };
}

function pickConnectionPoints(
  a: Box,
  b: Box,
): { ax: number; ay: number; bx: number; by: number; dirA: "L" | "R" | "T" | "B"; dirB: "L" | "R" | "T" | "B" } {
  const acx = a.x + a.w / 2;
  const acy = a.y + a.h / 2;
  const bcx = b.x + b.w / 2;
  const bcy = b.y + b.h / 2;
  const dx = bcx - acx;
  const dy = bcy - acy;

  if (Math.abs(dx) >= Math.abs(dy)) {
    if (dx >= 0) {
      return { ax: a.x + a.w, ay: acy, bx: b.x, by: bcy, dirA: "R", dirB: "L" };
    }
    return { ax: a.x, ay: acy, bx: b.x + b.w, by: bcy, dirA: "L", dirB: "R" };
  }
  if (dy >= 0) {
    return { ax: acx, ay: a.y + a.h, bx: bcx, by: b.y, dirA: "B", dirB: "T" };
  }
  return { ax: acx, ay: a.y, bx: bcx, by: b.y + b.h, dirA: "T", dirB: "B" };
}

function buildEdgePath(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  dirA: "L" | "R" | "T" | "B",
  routing: "orthogonal" | "straight",
): { d: string; midX: number; midY: number } {
  if (routing === "straight") {
    return {
      d: `M ${ax} ${ay} L ${bx} ${by}`,
      midX: (ax + bx) / 2,
      midY: (ay + by) / 2,
    };
  }
  if (dirA === "L" || dirA === "R") {
    const mx = (ax + bx) / 2;
    return {
      d: `M ${ax} ${ay} L ${mx} ${ay} L ${mx} ${by} L ${bx} ${by}`,
      midX: mx,
      midY: (ay + by) / 2,
    };
  }
  const my = (ay + by) / 2;
  return {
    d: `M ${ax} ${ay} L ${ax} ${my} L ${bx} ${my} L ${bx} ${by}`,
    midX: (ax + bx) / 2,
    midY: my,
  };
}

function offsetFromDir(
  x: number,
  y: number,
  dir: "L" | "R" | "T" | "B",
  dist: number,
): { x: number; y: number } {
  if (dir === "L") return { x: x - dist, y };
  if (dir === "R") return { x: x + dist, y };
  if (dir === "T") return { x, y: y - dist };
  return { x, y: y + dist };
}

function renderPill(
  x: number,
  y: number,
  text: string,
  pal: Palette,
  opts?: { textColor?: string; borderColor?: string; underline?: boolean; fontSize?: number; mono?: boolean },
): string {
  const fontSize = opts?.fontSize ?? 11;
  const width = Math.max(36, text.length * (fontSize * 0.65) + 16);
  const height = fontSize + 10;
  const rx = x - width / 2;
  const ry = y - height / 2;
  const fontFamily = opts?.mono
    ? "ui-monospace, SFMono-Regular, Menlo, monospace"
    : "Inter, -apple-system, BlinkMacSystemFont, sans-serif";
  const deco = opts?.underline ? ' text-decoration="underline"' : "";

  return [
    `<rect x="${rx}" y="${ry}" width="${width}" height="${height}" rx="6" fill="${pal.card}" stroke="${opts?.borderColor ?? pal.border}" stroke-width="1" />`,
    `<text x="${x}" y="${y + fontSize * 0.35}" text-anchor="middle" font-family="${fontFamily}" font-size="${fontSize}" font-weight="600" fill="${opts?.textColor ?? pal.text}"${deco}>${esc(text)}</text>`,
  ].join("");
}

/**
 * Generates a complete, self-contained vector SVG of the entire MCD model
 * (unaffected by viewport culling, supporting arbitrary entity counts).
 */
export function renderMcdToSvg(
  mcd: McdModel,
  options: SvgExportOptions = {},
): string {
  const pal = options.theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
  const routing = options.edgeRouting ?? "orthogonal";

  const entityBoxes = new Map<string, Box>();
  for (const e of mcd.entities) {
    entityBoxes.set(e.id, getEntityBox(e));
  }

  const assocBoxes = new Map<string, Box>();
  for (const a of mcd.associations) {
    assocBoxes.set(a.id, getAssocBox(a));
  }

  const inhBoxes = new Map<string, Box>();
  for (const inh of mcd.inheritances) {
    inhBoxes.set(inh.id, { x: inh.position.x, y: inh.position.y, w: 54, h: 40 });
  }

  const constraintBoxes = new Map<string, Box>();
  for (const c of mcd.constraints ?? []) {
    constraintBoxes.set(c.id, { x: c.position.x, y: c.position.y, w: 64, h: 36 });
  }

  const groupBoxes: Box[] = mcd.groups.map((g) => ({
    x: g.position.x,
    y: g.position.y,
    w: g.width,
    h: g.height,
  }));

  const allBoxes = [
    ...groupBoxes,
    ...entityBoxes.values(),
    ...assocBoxes.values(),
    ...inhBoxes.values(),
    ...constraintBoxes.values(),
  ];

  const PAD = 64;
  const minX = allBoxes.length > 0 ? Math.min(...allBoxes.map((b) => b.x)) - PAD : 0;
  const minY = allBoxes.length > 0 ? Math.min(...allBoxes.map((b) => b.y)) - PAD : 0;
  const maxX =
    allBoxes.length > 0 ? Math.max(...allBoxes.map((b) => b.x + b.w)) + PAD : 640;
  const maxY =
    allBoxes.length > 0 ? Math.max(...allBoxes.map((b) => b.y + b.h)) + PAD : 360;
  const width = Math.max(400, Math.round(maxX - minX));
  const height = Math.max(240, Math.round(maxY - minY));

  const groupSvg: string[] = [];
  const edgeSvg: string[] = [];
  const labelSvg: string[] = [];
  const nodeSvg: string[] = [];

  const themeMode = options.theme === "dark" ? "dark" : "light";

  // 0. Groups (background)
  for (const grp of mcd.groups) {
    const swatch = resolveSwatchColors(grp.color ?? "indigo", themeMode);
    const fill = swatch?.soft ?? pal.entitySoft;
    const stroke = swatch?.border ?? pal.border;
    const textCol = swatch?.accent ?? pal.secondary;
    groupSvg.push(
      [
        `<g>`,
        `<rect x="${grp.position.x}" y="${grp.position.y}" width="${grp.width}" height="${grp.height}" rx="16" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="6 4" />`,
        `<text x="${grp.position.x + 14}" y="${grp.position.y + 22}" font-family="Inter, sans-serif" font-size="11.5" font-weight="600" fill="${textCol}">${esc(grp.name)}</text>`,
        `</g>`,
      ].join(""),
    );
  }

  // 1. Association edges & labels with distributed border anchor points
  const dirToSide = (dir: "L" | "R" | "T" | "B"): HandleSide =>
    dir === "L" ? "left" : dir === "R" ? "right" : dir === "T" ? "top" : "bottom";

  const svgAnchorInputs: EdgeAnchorInput[] = [];
  const preparedLinks: Array<{
    id: string;
    pts: ReturnType<typeof pickConnectionPoints>;
    link: McdAssociation["links"][number];
  }> = [];

  for (const assoc of mcd.associations) {
    const aBox = assocBoxes.get(assoc.id);
    if (!aBox) continue;

    for (const link of assoc.links) {
      const eBox = entityBoxes.get(link.entityId);
      if (!eBox) continue;
      const pts = pickConnectionPoints(eBox, aBox);
      const id = `${assoc.id}:${link.id}`;
      svgAnchorInputs.push({
        id,
        sourceId: `entity:${link.entityId}`,
        sourceSide: dirToSide(pts.dirA),
        sourceCenter: { x: eBox.x + eBox.w / 2, y: eBox.y + eBox.h / 2 },
        sourceSize: { width: eBox.w, height: eBox.h },
        targetId: `assoc:${assoc.id}`,
        targetSide: dirToSide(pts.dirB),
        targetCenter: { x: aBox.x + aBox.w / 2, y: aBox.y + aBox.h / 2 },
        targetSize: { width: aBox.w, height: aBox.h },
      });
      preparedLinks.push({ id, pts, link });
    }
  }

  const svgOffsets = computeDistributedBorderOffsets(svgAnchorInputs);

  for (const { id, pts, link } of preparedLinks) {
    const off = svgOffsets.get(id) ?? {
      sourceBorderOffset: 0,
      targetBorderOffset: 0,
    };
    const ax =
      pts.dirA === "T" || pts.dirA === "B"
        ? pts.ax + off.sourceBorderOffset
        : pts.ax;
    const ay =
      pts.dirA === "L" || pts.dirA === "R"
        ? pts.ay + off.sourceBorderOffset
        : pts.ay;
    const bx =
      pts.dirB === "T" || pts.dirB === "B"
        ? pts.bx + off.targetBorderOffset
        : pts.bx;
    const by =
      pts.dirB === "L" || pts.dirB === "R"
        ? pts.by + off.targetBorderOffset
        : pts.by;

    const { d } = buildEdgePath(ax, ay, bx, by, pts.dirA, routing);
    edgeSvg.push(
      `<path d="${d}" fill="none" stroke="${link.isRelativeIdentifier ? pal.pk : pal.muted}" stroke-width="1.5" />`,
    );
    const p = offsetFromDir(ax, ay, pts.dirA, 26);
    const card = `${link.cardinality.min},${link.cardinality.max}`;
    labelSvg.push(
      renderPill(p.x, p.y, link.isRelativeIdentifier ? `(${card})` : card, pal, {
        mono: true,
        fontSize: 10,
        textColor: link.isRelativeIdentifier ? pal.pk : pal.text,
        borderColor: link.isRelativeIdentifier ? pal.pk : pal.border,
        underline: link.isRelativeIdentifier,
      }),
    );
  }

  // 2. Inheritance edges
  for (const inh of mcd.inheritances) {
    const iBox = inhBoxes.get(inh.id);
    const pBox = entityBoxes.get(inh.parentEntityId);
    if (iBox && pBox) {
      const { d } = buildEdgePath(
        pBox.x + pBox.w / 2,
        pBox.y + pBox.h,
        iBox.x + iBox.w / 2,
        iBox.y,
        "B",
        routing,
      );
      edgeSvg.push(
        `<path d="${d}" fill="none" stroke="${pal.inheritance}" stroke-width="1.6" />`,
      );
    }
    if (iBox) {
      for (const childId of inh.childEntityIds) {
        const cBox = entityBoxes.get(childId);
        if (!cBox) continue;
        const { d } = buildEdgePath(
          iBox.x + iBox.w / 2,
          iBox.y + iBox.h,
          cBox.x + cBox.w / 2,
          cBox.y,
          "B",
          routing,
        );
        edgeSvg.push(
          `<path d="${d}" fill="none" stroke="${pal.inheritance}" stroke-width="1.5" stroke-dasharray="5 4" />`,
        );
      }
    }
  }

  // 2.5 Logical constraint edges (dashed)
  const constraintColor = themeMode === "dark" ? "#FB7185" : "#E11D48";
  for (const c of mcd.constraints ?? []) {
    const cBox = constraintBoxes.get(c.id);
    if (!cBox) continue;
    for (const assocId of c.associationIds) {
      const aBox = assocBoxes.get(assocId);
      if (!aBox) continue;
      const pts = pickConnectionPoints(cBox, aBox);
      const { d } = buildEdgePath(pts.ax, pts.ay, pts.bx, pts.by, pts.dirA, routing);
      edgeSvg.push(
        `<path d="${d}" fill="none" stroke="${constraintColor}" stroke-width="1.4" stroke-dasharray="4 4" />`,
      );
    }
  }

  // 3. Entity nodes
  for (const entity of mcd.entities) {
    const b = entityBoxes.get(entity.id)!;
    const entitySwatch = resolveSwatchColors(entity.color, themeMode);
    const headerFill = entitySwatch?.soft ?? pal.entitySoft;
    const headerDot = entitySwatch?.accent ?? pal.entity;
    const rowsSvg = entity.attributes
      .map((attr, idx) => {
        const y = b.y + 52 + idx * 24;
        const deco = attr.isPrimaryKey ? ' text-decoration="underline"' : "";
        const weight = attr.isPrimaryKey ? "600" : "400";
        const pkMark = attr.isPrimaryKey
          ? `<circle cx="${b.x + 14}" cy="${y - 4}" r="3" fill="${pal.pk}" />`
          : "";
        return [
          pkMark,
          `<text x="${b.x + 24}" y="${y}" font-family="Inter, sans-serif" font-size="11" font-weight="${weight}" fill="${pal.text}"${deco}>${esc(attr.name)}</text>`,
          `<text x="${b.x + b.w - 12}" y="${y}" text-anchor="end" font-family="ui-monospace, monospace" font-size="10" fill="${pal.muted}">${esc(formatType(attr))}</text>`,
        ].join("");
      })
      .join("");

    nodeSvg.push(
      [
        `<g>`,
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="12" fill="${pal.card}" stroke="${pal.border}" stroke-width="1.2" />`,
        `<path d="M ${b.x} ${b.y + 12} Q ${b.x} ${b.y} ${b.x + 12} ${b.y} L ${b.x + b.w - 12} ${b.y} Q ${b.x + b.w} ${b.y} ${b.x + b.w} ${b.y + 12} L ${b.x + b.w} ${b.y + 34} L ${b.x} ${b.y + 34} Z" fill="${headerFill}" />`,
        `<line x1="${b.x}" y1="${b.y + 34}" x2="${b.x + b.w}" y2="${b.y + 34}" stroke="${pal.borderSubtle}" stroke-width="1" />`,
        `<circle cx="${b.x + 14}" cy="${b.y + 17}" r="3.5" fill="${headerDot}" />`,
        `<text x="${b.x + 24}" y="${b.y + 21}" font-family="Inter, sans-serif" font-size="12" font-weight="600" fill="${pal.text}">${esc(entity.name)}</text>`,
        rowsSvg,
        `</g>`,
      ].join(""),
    );
  }

  // 4. Association nodes (non-direct)
  for (const assoc of mcd.associations) {
    const b = assocBoxes.get(assoc.id);
    if (!b) continue;
    const hasAttrs = assoc.attributes.length > 0;
    const rx = hasAttrs ? 12 : b.h / 2;
    const attrsSvg = assoc.attributes
      .map((attr, idx) => {
        const y = b.y + 48 + idx * 22;
        return [
          `<text x="${b.x + 12}" y="${y}" font-family="Inter, sans-serif" font-size="11" fill="${pal.text}">${esc(attr.name)}</text>`,
          `<text x="${b.x + b.w - 12}" y="${y}" text-anchor="end" font-family="ui-monospace, monospace" font-size="10" fill="${pal.muted}">${esc(attr.type)}</text>`,
        ].join("");
      })
      .join("");

    nodeSvg.push(
      [
        `<g>`,
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${rx}" fill="${pal.card}" stroke="${pal.border}" stroke-width="1.2" />`,
        hasAttrs
          ? `<line x1="${b.x}" y1="${b.y + 30}" x2="${b.x + b.w}" y2="${b.y + 30}" stroke="${pal.borderSubtle}" stroke-width="1" />`
          : "",
        `<circle cx="${b.x + 14}" cy="${b.y + 15}" r="3" fill="${pal.association}" />`,
        `<text x="${b.x + b.w / 2 + 4}" y="${b.y + 19}" text-anchor="middle" font-family="Inter, sans-serif" font-size="11.5" font-weight="600" fill="${pal.text}">${esc(assoc.name)}</text>`,
        attrsSvg,
        `</g>`,
      ].join(""),
    );
  }

  // 5. Inheritance nodes
  for (const inh of mcd.inheritances) {
    const b = inhBoxes.get(inh.id)!;
    const label = inh.constraint === "none" ? "Δ" : inh.constraint;
    nodeSvg.push(
      [
        `<g>`,
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10" fill="${pal.card}" stroke="${pal.inheritance}" stroke-width="1.3" />`,
        `<text x="${b.x + b.w / 2}" y="${b.y + 24}" text-anchor="middle" font-family="Inter, sans-serif" font-size="12" font-weight="700" fill="${pal.inheritance}">${esc(label)}</text>`,
        `</g>`,
      ].join(""),
    );
  }

  // 6. Logical constraint nodes
  const opLabels: Record<LogicalConstraintOperator, string> = {
    XOR: "XOR",
    OR: "OR",
    AND: "AND",
    EXCLUSION: "EXCL",
    INCLUSION: "⇒",
  };
  for (const c of mcd.constraints ?? []) {
    const b = constraintBoxes.get(c.id)!;
    nodeSvg.push(
      [
        `<g>`,
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="18" fill="${pal.card}" stroke="${constraintColor}" stroke-width="1.4" />`,
        `<text x="${b.x + b.w / 2}" y="${b.y + 22}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="${constraintColor}">${esc(opLabels[c.operator])}</text>`,
        `</g>`,
      ].join(""),
    );
  }

  const titleMarkup = options.title
    ? `<title>${esc(options.title)} — MCD (Modelya)</title>`
    : "";

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}">`,
    titleMarkup,
    `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${pal.canvas}" />`,
    `<g id="groups">${groupSvg.join("")}</g>`,
    `<g id="edges">${edgeSvg.join("")}</g>`,
    `<g id="labels">${labelSvg.join("")}</g>`,
    `<g id="nodes">${nodeSvg.join("")}</g>`,
    `</svg>`,
  ].join("\n");
}

/**
 * Generates a complete, self-contained vector SVG of the entire MLD relational diagram.
 */
export function renderMldToSvg(
  mld: MldModel,
  options: SvgExportOptions = {},
): string {
  const pal = options.theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
  const routing = options.edgeRouting ?? "orthogonal";
  const tableBoxes = new Map<string, Box>();
  for (const table of mld.tables) {
    tableBoxes.set(table.id, getMldTableBox(table));
  }

  const allBoxes = Array.from(tableBoxes.values());
  const PAD = 64;
  const minX = allBoxes.length > 0 ? Math.min(...allBoxes.map((b) => b.x)) - PAD : 0;
  const minY = allBoxes.length > 0 ? Math.min(...allBoxes.map((b) => b.y)) - PAD : 0;
  const maxX =
    allBoxes.length > 0 ? Math.max(...allBoxes.map((b) => b.x + b.w)) + PAD : 640;
  const maxY =
    allBoxes.length > 0 ? Math.max(...allBoxes.map((b) => b.y + b.h)) + PAD : 360;
  const width = Math.max(400, Math.round(maxX - minX));
  const height = Math.max(240, Math.round(maxY - minY));

  const edgeSvg: string[] = [];
  const labelSvg: string[] = [];
  const nodeSvg: string[] = [];

  for (const table of mld.tables) {
    const srcBox = tableBoxes.get(table.id);
    if (!srcBox) continue;

    for (const fk of table.foreignKeys) {
      const tgtBox = tableBoxes.get(fk.targetTableId);
      if (!tgtBox) continue;

      if (fk.targetTableId === table.id) {
        const rx = srcBox.x + srcBox.w + 36;
        const ty = srcBox.y - 28;
        const sy = srcBox.y + srcBox.h / 2;
        const tx = srcBox.x + srcBox.w / 2;
        edgeSvg.push(
          `<path d="M ${srcBox.x + srcBox.w} ${sy} L ${rx} ${sy} L ${rx} ${ty} L ${tx} ${ty} L ${tx} ${srcBox.y}" fill="none" stroke="${pal.fk}" stroke-width="1.5" marker-end="url(#fk-arrow)" />`,
        );
        labelSvg.push(
          renderPill(rx, (sy + ty) / 2, fk.columns.join(", "), pal, {
            mono: true,
            fontSize: 10,
          }),
        );
        continue;
      }

      const pts = pickConnectionPoints(srcBox, tgtBox);
      const { d, midX, midY } = buildEdgePath(
        pts.ax,
        pts.ay,
        pts.bx,
        pts.by,
        pts.dirA,
        routing,
      );
      edgeSvg.push(
        `<path d="${d}" fill="none" stroke="${pal.fk}" stroke-width="1.5" marker-end="url(#fk-arrow)" />`,
      );
      labelSvg.push(
        renderPill(midX, midY, fk.columns.join(", "), pal, {
          mono: true,
          fontSize: 10,
        }),
      );
    }
  }

  for (const table of mld.tables) {
    const b = tableBoxes.get(table.id)!;
    const isJoin = table.sourceKind === "association";
    const headerFill = isJoin ? pal.associationSoft : pal.entitySoft;
    const headerDot = isJoin ? pal.association : pal.entity;

    const colsSvg = table.columns
      .map((col, idx) => {
        const y = b.y + 52 + idx * 24;
        const badge = col.isPrimaryKey && col.isForeignKey
          ? "PF"
          : col.isPrimaryKey
            ? "PK"
            : col.isForeignKey
              ? "FK"
              : "";
        const badgeColor = col.isPrimaryKey ? pal.pk : pal.fk;
        const nameColor = col.isForeignKey && !col.isPrimaryKey ? pal.fk : pal.text;
        const deco = col.isPrimaryKey ? ' text-decoration="underline"' : "";
        return [
          badge
            ? `<text x="${b.x + 12}" y="${y}" font-family="ui-monospace, monospace" font-size="9" font-weight="700" fill="${badgeColor}">${badge}</text>`
            : "",
          `<text x="${b.x + 32}" y="${y}" font-family="ui-monospace, monospace" font-size="11" font-weight="${col.isPrimaryKey ? "600" : "400"}" fill="${nameColor}"${deco}>${esc(col.name)}</text>`,
          `<text x="${b.x + b.w - 12}" y="${y}" text-anchor="end" font-family="ui-monospace, monospace" font-size="10" fill="${pal.muted}">${esc(formatType(col))}</text>`,
        ].join("");
      })
      .join("");

    nodeSvg.push(
      [
        `<g>`,
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="12" fill="${pal.card}" stroke="${pal.border}" stroke-width="1.2" />`,
        `<path d="M ${b.x} ${b.y + 12} Q ${b.x} ${b.y} ${b.x + 12} ${b.y} L ${b.x + b.w - 12} ${b.y} Q ${b.x + b.w} ${b.y} ${b.x + b.w} ${b.y + 12} L ${b.x + b.w} ${b.y + 34} L ${b.x} ${b.y + 34} Z" fill="${headerFill}" />`,
        `<line x1="${b.x}" y1="${b.y + 34}" x2="${b.x + b.w}" y2="${b.y + 34}" stroke="${pal.borderSubtle}" stroke-width="1" />`,
        `<circle cx="${b.x + 14}" cy="${b.y + 17}" r="3.5" fill="${headerDot}" />`,
        `<text x="${b.x + 24}" y="${b.y + 21}" font-family="ui-monospace, monospace" font-size="12" font-weight="600" fill="${pal.text}">${esc(table.name)}</text>`,
        colsSvg,
        `</g>`,
      ].join(""),
    );
  }

  const titleMarkup = options.title
    ? `<title>${esc(options.title)} — MLD (Modelya)</title>`
    : "";

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}">`,
    titleMarkup,
    `<defs><marker id="fk-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${pal.fk}" /></marker></defs>`,
    `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${pal.canvas}" />`,
    `<g id="edges">${edgeSvg.join("")}</g>`,
    `<g id="labels">${labelSvg.join("")}</g>`,
    `<g id="nodes">${nodeSvg.join("")}</g>`,
    `</svg>`,
  ].join("\n");
}
