const encoder = new TextEncoder();

function hexToRgbNormalized(hex: string): [string, string, string] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "F");
  const r = Number.parseInt(full.slice(0, 2), 16) / 255;
  const g = Number.parseInt(full.slice(2, 4), 16) / 255;
  const b = Number.parseInt(full.slice(4, 6), 16) / 255;
  return [
    (Number.isFinite(r) ? r : 1).toFixed(4),
    (Number.isFinite(g) ? g : 1).toFixed(4),
    (Number.isFinite(b) ? b : 1).toFixed(4),
  ];
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Builds a valid single-page PDF 1.4 document embedding a high-resolution JPEG image
 * centered on an A4 page (landscape or portrait depending on aspect ratio).
 * Pure client-side generator — requires zero popups or browser print permissions.
 */
export function buildPdfFromJpeg(params: {
  jpegBytes: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  backgroundHex?: string;
}): Uint8Array {
  const { jpegBytes, pixelWidth, pixelHeight, backgroundHex = "#FFFFFF" } = params;

  const isLandscape = pixelWidth >= pixelHeight;
  // A4 dimensions in PDF points (1 pt = 1/72 in)
  const pageWidth = isLandscape ? 842 : 595;
  const pageHeight = isLandscape ? 595 : 842;
  const margin = 28;

  const availW = pageWidth - margin * 2;
  const availH = pageHeight - margin * 2;
  const scale = Math.min(
    availW / Math.max(1, pixelWidth),
    availH / Math.max(1, pixelHeight),
  );
  const drawW = +(pixelWidth * scale).toFixed(2);
  const drawH = +(pixelHeight * scale).toFixed(2);
  const offsetX = +((pageWidth - drawW) / 2).toFixed(2);
  const offsetY = +((pageHeight - drawH) / 2).toFixed(2);

  const [bgR, bgG, bgB] = hexToRgbNormalized(backgroundHex);

  const contentStreamStr = [
    "q",
    `${bgR} ${bgG} ${bgB} rg 0 0 ${pageWidth} ${pageHeight} re f`,
    `${drawW} 0 0 ${drawH} ${offsetX} ${offsetY} cm`,
    "/Im0 Do",
    "Q",
  ].join("\n");
  const contentStreamBytes = encoder.encode(contentStreamStr);

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushStr = (s: string) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    cursor += bytes.byteLength;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    cursor += bytes.byteLength;
  };

  // Header + binary marker
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Obj 1: Catalog
  offsets.push(cursor);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Obj 2: Pages
  offsets.push(cursor);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // Obj 3: Page
  offsets.push(cursor);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  // Obj 4: JPEG Image XObject
  offsets.push(cursor);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${Math.max(1, Math.round(pixelWidth))} /Height ${Math.max(1, Math.round(pixelHeight))} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  // Obj 5: Content Stream
  offsets.push(cursor);
  pushStr(
    `5 0 obj\n<< /Length ${contentStreamBytes.byteLength} >>\nstream\n`,
  );
  pushBytes(contentStreamBytes);
  pushStr("\nendstream\nendobj\n");

  // Cross-reference table
  const xrefOffset = cursor;
  pushStr(`xref\n0 ${offsets.length + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (const off of offsets) {
    pushStr(`${String(off).padStart(10, "0")} 00000 n \n`);
  }

  // Trailer
  pushStr(
    `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  return concatBytes(chunks);
}
