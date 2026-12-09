import {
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
import type { ResolvedTheme } from "@/lib/theme";
import type { McdAssociationStyle } from "@/store/uiStore";

function buildDiagramSvg(params: {
  project: ModelyaProject;
  mld: MldModel;
  view: WorkspaceView;
  theme: ResolvedTheme;
  associationStyle: McdAssociationStyle;
}): { svg: string; suffix: "mcd" | "mld" } {
  const { project, mld, view, theme, associationStyle } = params;
  if (view === "mld") {
    return {
      svg: renderMldToSvg(mld, { theme, title: project.name }),
      suffix: "mld",
    };
  }
  return {
    svg: renderMcdToSvg(project.mcd, {
      theme,
      title: project.name,
      associationStyle,
    }),
    suffix: "mcd",
  };
}

export async function exportDiagramAsSvg(params: {
  project: ModelyaProject;
  mld: MldModel;
  view: WorkspaceView;
  theme: ResolvedTheme;
  associationStyle: McdAssociationStyle;
}): Promise<boolean> {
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

async function svgToPngBytes(svgMarkup: string, scale = 2): Promise<Uint8Array> {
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
        reject(new Error("Impossible de rasteriser le SVG en PNG."));
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Contexte Canvas 2D indisponible.");
    }
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!pngBlob) {
      throw new Error("Échec de la génération du fichier PNG.");
    }
    const buffer = await pngBlob.arrayBuffer();
    return new Uint8Array(buffer);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportDiagramAsPng(params: {
  project: ModelyaProject;
  mld: MldModel;
  view: WorkspaceView;
  theme: ResolvedTheme;
  associationStyle: McdAssociationStyle;
}): Promise<boolean> {
  const { svg, suffix } = buildDiagramSvg(params);
  const bytes = await svgToPngBytes(svg, 2);
  const baseName = normalizeIdentifier(params.project.name, true);
  return saveBinaryFile({
    bytes,
    defaultFileName: `${baseName}_${suffix}.png`,
    mimeType: "image/png",
    filterName: "Image PNG",
    extensions: ["png"],
  });
}

export function exportDiagramAsPdf(params: {
  project: ModelyaProject;
  mld: MldModel;
  view: WorkspaceView;
  theme: ResolvedTheme;
  associationStyle: McdAssociationStyle;
}): boolean {
  const { svg, suffix } = buildDiagramSvg(params);
  const printWindow = window.open("", "_blank", "noopener,noreferrer");
  if (!printWindow) {
    return false;
  }

  const html = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <title>${params.project.name} — ${suffix.toUpperCase()}</title>
    <style>
      @page { size: landscape; margin: 12mm; }
      html, body { margin: 0; padding: 0; background: ${params.theme === "dark" ? "#0C0D10" : "#FFFFFF"}; }
      body { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; font-family: Inter, -apple-system, sans-serif; }
      svg { max-width: 100%; max-height: 92vh; height: auto; width: auto; }
    </style>
  </head>
  <body>
    ${svg}
    <script>
      window.onload = function () {
        setTimeout(function () { window.print(); }, 150);
      };
    </script>
  </body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  return true;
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
