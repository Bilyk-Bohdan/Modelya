import {
  ArrowRight,
  FilePlus2,
  FolderOpen,
  Infinity as InfinityIcon,
  Sparkles,
} from "lucide-react";
import { PROJECT_TEMPLATES, type ProjectTemplateMeta } from "@/core";

interface WelcomeScreenProps {
  hasOpenTabs: boolean;
  onNewBlank: () => void;
  onOpenFile: () => void;
  onSelectTemplate: (template: ProjectTemplateMeta) => void;
  onResume: () => void;
}

export function WelcomeScreen({
  hasOpenTabs,
  onNewBlank,
  onOpenFile,
  onSelectTemplate,
  onResume,
}: WelcomeScreenProps) {
  return (
    <section
      aria-label="Écran d'accueil Modelya"
      className="flex h-full w-full items-center justify-center overflow-y-auto bg-canvas p-6"
    >
      <div className="w-full max-w-3xl space-y-6">
        {/* En-tête */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-lg font-bold text-accent-foreground shadow-float">
              M
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                  Modelya
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-accent-border bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                  <InfinityIcon className="h-3 w-3" />
                  Sans limite d&apos;entités
                </span>
              </div>
              <p className="mt-0.5 text-xs text-secondary">
                Éditeur Merise open-source — MCD, MLD synchronisé en temps réel
                et export SQL multi-dialectes.
              </p>
            </div>
          </div>

          {hasOpenTabs && (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-hover"
            >
              Reprendre l&apos;espace de travail
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Actions rapides */}
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onNewBlank}
            className="flex items-center gap-3.5 rounded-xl border border-border bg-elevated p-4 text-left shadow-surface transition-colors hover:border-accent-border hover:bg-hover"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <FilePlus2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Nouveau schéma vide
              </p>
              <p className="mt-0.5 text-xs text-secondary">
                Démarrer un MCD vierge au format ouvert .modelya
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenFile}
            className="flex items-center gap-3.5 rounded-xl border border-border bg-elevated p-4 text-left shadow-surface transition-colors hover:border-accent-border hover:bg-hover"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-foreground">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Ouvrir un fichier .modelya
              </p>
              <p className="mt-0.5 text-xs text-secondary">
                Charger un projet existant (JSON lisible et Git-friendly)
              </p>
            </div>
          </button>
        </div>

        {/* Modèles d'exemple */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted uppercase">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Modèles d&apos;exemple prêts à l&apos;emploi
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {PROJECT_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => onSelectTemplate(template)}
                className="flex flex-col justify-between rounded-xl border border-border bg-elevated p-4 text-left shadow-surface transition-colors hover:border-accent-border hover:bg-hover"
              >
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {template.name}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    {template.description}
                  </p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1">
                  {template.highlights.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-border-subtle bg-subtle px-1.5 py-0.5 text-[10px] font-medium text-secondary"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
