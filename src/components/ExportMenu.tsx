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
import { useT } from "@/lib/i18n";

interface ExportMenuProps {
  onExportSvg: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
  onExportSql: () => void;
  onExportJmerise: () => void;
  onSaveAs: () => void;
}

export function ExportMenu({
  onExportSvg,
  onExportPng,
  onExportPdf,
  onExportSql,
  onExportJmerise,
  onSaveAs,
}: ExportMenuProps) {
  const { tr } = useT();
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
        <span className="hidden sm:inline">{tr("Exporter", "Export")}</span>
        <ChevronDown className="h-3 w-3 text-muted" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={tr("Options d'export", "Export options")}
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
              <div className="font-medium">
                {tr("Image vectorielle (.svg)", "Vector image (.svg)")}
              </div>
              <div className="text-[10px] text-muted">
                {tr("Schéma complet net", "Crisp full diagram")}
              </div>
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
              <div className="font-medium">
                {tr("Image haute résolution (.png)", "High-res image (.png)")}
              </div>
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
              <div className="font-medium">
                {tr("Document PDF (.pdf)", "PDF Document (.pdf)")}
              </div>
              <div className="text-[10px] text-muted">
                {tr("Téléchargement direct A4", "Direct A4 download")}
              </div>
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
              <div className="font-medium">
                {tr("Script SQL (.sql)", "SQL Script (.sql)")}
              </div>
              <div className="text-[10px] text-muted">
                {tr("Dialecte actif", "Active dialect")}
              </div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => run(onExportJmerise)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground hover:bg-hover"
          >
            <FileCode2 className="h-3.5 w-3.5 text-merise-pk" />
            <div>
              <div className="font-medium">
                {tr("Export pour JMerise (.sql)", "Export for JMerise (.sql)")}
              </div>
              <div className="text-[10px] text-muted">
                {tr("Import MySQL JMerise", "JMerise MySQL import")}
              </div>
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
              <div className="font-medium">
                {tr("Enregistrer sous .modelya", "Save as .modelya")}
              </div>
              <div className="text-[10px] text-muted">
                {tr("Format ouvert JSON", "Open JSON format")}
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
