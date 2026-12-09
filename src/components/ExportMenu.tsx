import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Code2,
  Download,
  FileCode2,
  FileImage,
  FileText,
  Printer,
} from "lucide-react";

interface ExportMenuProps {
  onExportSvg: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
  onExportSql: () => void;
  onSaveAs: () => void;
}

export function ExportMenu({
  onExportSvg,
  onExportPng,
  onExportPdf,
  onExportSql,
  onSaveAs,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEscape);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  const run = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-subtle px-2.5 text-xs font-medium text-foreground transition-colors hover:border-border hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Download className="h-3.5 w-3.5 text-accent" />
        <span className="hidden sm:inline">Exporter</span>
        <ChevronDown className="h-3 w-3 text-muted" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Options d'export"
          className="absolute right-0 z-50 mt-1.5 w-52 overflow-hidden rounded-xl border border-border bg-elevated p-1 shadow-float"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportSvg)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground hover:bg-hover"
          >
            <FileText className="h-3.5 w-3.5 text-merise-association" />
            <div>
              <div className="font-medium">Image vectorielle (.svg)</div>
              <div className="text-[10px] text-muted">Schéma complet net</div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportPng)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground hover:bg-hover"
          >
            <FileImage className="h-3.5 w-3.5 text-merise-entity" />
            <div>
              <div className="font-medium">Image haute résolution (.png)</div>
              <div className="text-[10px] text-muted">Retina 2x</div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportPdf)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground hover:bg-hover"
          >
            <Printer className="h-3.5 w-3.5 text-merise-inheritance" />
            <div>
              <div className="font-medium">Document PDF</div>
              <div className="text-[10px] text-muted">Impression vectorielle</div>
            </div>
          </button>

          <div className="my-1 h-px bg-border-subtle" />

          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportSql)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground hover:bg-hover"
          >
            <Code2 className="h-3.5 w-3.5 text-merise-fk" />
            <div>
              <div className="font-medium">Script SQL (.sql)</div>
              <div className="text-[10px] text-muted">Dialecte actif</div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => run(onSaveAs)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground hover:bg-hover"
          >
            <FileCode2 className="h-3.5 w-3.5 text-secondary" />
            <div>
              <div className="font-medium">Enregistrer sous .modelya</div>
              <div className="text-[10px] text-muted">Format ouvert JSON</div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
