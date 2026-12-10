import {
  generateJmeriseSql,
  generateSql,
  normalizeIdentifier,
  renderMcdToSvg,
  renderMldToSvg,
  type MldModel,
  type ModelyaProject,
  type SqlDialect,
  type WorkspaceView,
} from "@/core";
import { saveBinaryFile, saveTextFile } from "@/lib/fileService";
import { buildPdfFromJpeg } from "@/lib/pdfBuilder";
import type { ResolvedTheme } from "@/lib/theme";
import type { EdgeRoutingStyle } from "@/store/uiStore";

interface DiagramExportParams {
  project: ModelyaProject;
  mld: MldModel;
  view: WorkspaceView;
  theme: ResolvedTheme;
  edgeRouting: EdgeRoutingStyle;
}

function buildDiagramSvg(
  params: DiagramExportParams,
): { svg: string; suffix: "mcd" | "mld" } {
  const { project, mld, view, theme, edgeRouting } = params;
  if (view === "mld") {
    return {
      svg: renderMldToSvg(mld, { theme, title: project.name, edgeRouting }),
      suffix: "mld",
    };
  }
  return {
    svg: renderMcdToSvg(project.mcd, {
      theme,
      title: project.name,
      edgeRouting,
    }),
    suffix: "mcd",
  };
}

export async function exportDiagramAsSvg(
  params: DiagramExportParams,
): Promise<boolean> {
  const { svg, suffix } = buildDiagramSvg(params);
  const baseName = normalizeIdentifier(params.project.name, true);
  return saveTextFile({
    content: svg,
    defaultFileName: `${baseName}_${suffix}.svg`,
    mimeType: "image/svg+xml;charset=utf-8",
    filterName: "Image vectorielle SVG",
    extensions: ["svg"],
  });
}

async function rasterizeSvg(
  svgMarkup: string,
  options: {
    scale: number;
    mimeType: "image/png" | "image/jpeg";
    quality?: number;
    backgroundHex?: string;
  },
): Promise<{ bytes: Uint8Array; pixelWidth: number; pixelHeight: number }> {
  const widthMatch = svgMarkup.match(/width="(\d+)"/);
  const heightMatch = svgMarkup.match(/height="(\d+)"/);
  const width = widthMatch ? Number(widthMatch[1]) : 1200;
  const height = heightMatch ? Number(heightMatch[1]) : 800;

  const svgBlob = new Blob([svgMarkup], {
    type: "image/svg+xml;charset=utf-8",
  });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Impossible de rasteriser le SVG."));
      image.src = url;
    });

    const pixelWidth = Math.round(width * options.scale);
    const pixelHeight = Math.round(height * options.scale);
    const canvas = document.createElement("canvas");
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Contexte Canvas 2D indisponible.");
    }
    if (options.backgroundHex) {
      ctx.fillStyle = options.backgroundHex;
      ctx.fillRect(0, 0, pixelWidth, pixelHeight);
    }
    ctx.scale(options.scale, options.scale);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, options.mimeType, options.quality),
    );
    if (!blob) {
      throw new Error("Échec de la génération de l'image.");
    }
    const buffer = await blob.arrayBuffer();
    return {
      bytes: new Uint8Array(buffer),
      pixelWidth,
      pixelHeight,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportDiagramAsPng(
  params: DiagramExportParams,
): Promise<boolean> {
  const { svg, suffix } = buildDiagramSvg(params);
  const { bytes } = await rasterizeSvg(svg, {
    scale: 2,
    mimeType: "image/png",
  });
  const baseName = normalizeIdentifier(params.project.name, true);
  return saveBinaryFile({
    bytes,
    defaultFileName: `${baseName}_${suffix}.png`,
    mimeType: "image/png",
    filterName: "Image PNG",
    extensions: ["png"],
  });
}

export async function exportDiagramAsPdf(
  params: DiagramExportParams,
): Promise<boolean> {
  const { svg, suffix } = buildDiagramSvg(params);
  const backgroundHex = params.theme === "dark" ? "#0C0D10" : "#FFFFFF";
  const { bytes: jpegBytes, pixelWidth, pixelHeight } = await rasterizeSvg(
    svg,
    {
      scale: 2,
      mimeType: "image/jpeg",
      quality: 0.96,
      backgroundHex,
    },
  );

  const pdfBytes = buildPdfFromJpeg({
    jpegBytes,
    pixelWidth,
    pixelHeight,
    backgroundHex,
  });

  const baseName = normalizeIdentifier(params.project.name, true);
  return saveBinaryFile({
    bytes: pdfBytes,
    defaultFileName: `${baseName}_${suffix}.pdf`,
    mimeType: "application/pdf",
    filterName: "Document PDF",
    extensions: ["pdf"],
  });
}

export async function exportProjectAsSql(params: {
  project: ModelyaProject;
  mld: MldModel;
  dialect: SqlDialect;
  quoteAllIdentifiers: boolean;
}): Promise<boolean> {
  const sql = generateSql(params.mld, params.dialect, {
    projectName: params.project.name,
    quoteAllIdentifiers: params.quoteAllIdentifiers,
  });
  const baseName = normalizeIdentifier(params.project.name, true);
  return saveTextFile({
    content: sql,
    defaultFileName: `${baseName}_${params.dialect}.sql`,
    mimeType: "text/sql;charset=utf-8",
    filterName: "Script SQL",
    extensions: ["sql"],
  });
}

export async function exportProjectForJmerise(params: {
  project: ModelyaProject;
  mld: MldModel;
}): Promise<boolean> {
  const sql = generateJmeriseSql(params.mld);
  const baseName = normalizeIdentifier(params.project.name, true);
  return saveTextFile({
    content: sql,
    defaultFileName: `${baseName}_jmerise.sql`,
    mimeType: "text/sql;charset=utf-8",
    filterName: "Script JMerise (MySQL)",
    extensions: ["sql"],
  });
}
