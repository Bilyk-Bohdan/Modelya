import { describe, expect, it } from "vitest";
import { buildPdfFromJpeg } from "@/lib/pdfBuilder";

describe("pdfBuilder (génération directe de fichier .pdf sans popup)", () => {
  it("génère un document PDF 1.4 valide avec table xref cohérente et image DCTDecode", () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
    const pdfBytes = buildPdfFromJpeg({
      jpegBytes: fakeJpeg,
      pixelWidth: 2400,
      pixelHeight: 1600,
      backgroundHex: "#0C0D10",
    });

    const text = new TextDecoder("latin1").decode(pdfBytes);
    expect(text.startsWith("%PDF-1.4\n")).toBe(true);
    expect(text).toContain("/Filter /DCTDecode");
    expect(text).toContain("/Width 2400 /Height 1600");
    expect(text).toContain("/MediaBox [0 0 842 595]");
    expect(text).toContain("xref\n0 6\n");
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);

    // Vérifier que l'offset startxref pointe bien exactement sur "xref"
    const match = text.match(/startxref\n(\d+)\n%%EOF/);
    expect(match).not.toBeNull();
    const xrefPos = Number(match![1]);
    expect(text.slice(xrefPos, xrefPos + 4)).toBe("xref");
  });

  it("bascule automatiquement en A4 portrait lorsque la hauteur dépasse la largeur", () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const pdfBytes = buildPdfFromJpeg({
      jpegBytes: fakeJpeg,
      pixelWidth: 800,
      pixelHeight: 1400,
    });
    const text = new TextDecoder("latin1").decode(pdfBytes);
    expect(text).toContain("/MediaBox [0 0 595 842]");
  });
});
