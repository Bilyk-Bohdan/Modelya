import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  CircleDot,
  FilePlus2,
  GitBranch,
  KeyRound,
  Layers,
  Plus,
  PlusSquare,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  ATTRIBUTE_DATA_TYPES,
  MODELYA_PALETTE,
  type AttributeDataType,
  type Cardinality,
  type InheritanceConstraint,
  type InheritanceStrategy,
  type LogicalConstraintOperator,
  type McdAttribute,
  type MldModel,
  type MldTable,
  type Position,
  type ValidationDiagnostic,
  type WorkspaceView,
} from "@/core";
import { MldInspector } from "@/components/MldInspector";
import { translateDiagnostic, useT } from "@/lib/i18n";
import type { ResolvedTheme } from "@/lib/theme";
import {
  useProjectStore,
  type EditorSelection,
} from "@/store/projectStore";

const CARDINALITY_PRESETS: Array<{ label: string; value: Cardinality }> = [
  { label: "0,1", value: { min: "0", max: "1" } },
  { label: "1,1", value: { min: "1", max: "1" } },
  { label: "0,n", value: { min: "0", max: "n" } },
  { label: "1,n", value: { min: "1", max: "n" } },
];

const INHERITANCE_CONSTRAINTS: Array<{
  id: InheritanceConstraint;
  label: string;
}> = [
  { id: "none", label: "Δ" },
  { id: "X", label: "X" },
  { id: "T", label: "T" },
  { id: "XT", label: "XT" },
];

const LOGICAL_OPERATORS: Array<{
  id: LogicalConstraintOperator;
  short: string;
  label: string;
  help: string;
}> = [
  {
    id: "XOR",
    short: "XOR",
    label: "OU exclusif (XOR)",
    help: "Exactement une des associations liées doit être active (traduit en CHECK SQL si les clés étrangères sont dans la même table).",
  },
  {
    id: "OR",
    short: "OR",
    label: "OU inclusif (OR / Totalité)",
    help: "Au moins une des associations liées doit être active.",
  },
  {
    id: "AND",
    short: "AND",
    label: "ET simultané (AND)",
    help: "Toutes les associations liées doivent être actives ensemble (tout ou rien).",
  },
  {
    id: "EXCLUSION",
    short: "EXCL",
    label: "Exclusion mutuelle (au plus un)",
    help: "Au maximum une des associations liées peut être active simultanément.",
  },
  {
    id: "INCLUSION",
    short: "⇒",
    label: "Inclusion (source ⇒ cible)",
    help: "Participer à l'association source implique obligatoirement de participer aux associations cibles.",
  },
];

interface AttributeEditorRowProps {
  attr: McdAttribute;
  index: number;
  total: number;
  allowPrimaryKey: boolean;
  autoFocusName?: boolean;
  onChange: (patch: Partial<Omit<McdAttribute, "id">>) => void;
  onDelete: () => void;
  onMove: (direction: "up" | "down") => void;
}

function AttributeEditorRow({
  attr,
  index,
  total,
  allowPrimaryKey,
  autoFocusName = false,
  onChange,
  onDelete,
  onMove,
}: AttributeEditorRowProps) {
  const { tr } = useT();
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!autoFocusName || !nameInputRef.current) return;
    nameInputRef.current.focus();
    nameInputRef.current.select();
    nameInputRef.current.scrollIntoView?.({
      behavior: "smooth",
      block: "nearest",
    });
  }, [autoFocusName]);
  const needsLength =
    attr.type === "VARCHAR" || attr.type === "CHAR" || attr.type === "DECIMAL";
  const needsScale = attr.type === "DECIMAL";
  const canAutoIncrement =
    attr.isPrimaryKey &&
    (attr.type === "INT" || attr.type === "BIGINT" || attr.type === "SMALLINT");

  return (
    <div className="space-y-1.5 rounded-lg border border-border-subtle bg-subtle p-2">
      <div className="flex items-center gap-1">
        <input
          ref={nameInputRef}
          type="text"
          aria-label={`Nom de l'attribut ${attr.name}`}
          value={attr.name}
          onChange={(e) => onChange({ name: e.target.value })}
          placeholder="nom_attribut"
          className="min-w-0 flex-1 rounded-md border border-border bg-elevated px-2 py-1 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        />

        <button
          type="button"
          onClick={() => onMove("up")}
          disabled={index === 0}
          aria-label="Monter l'attribut"
          className="rounded p-1 text-muted hover:bg-hover hover:text-foreground disabled:opacity-30"
        >
          <ArrowUp className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => onMove("down")}
          disabled={index === total - 1}
          aria-label="Descendre l'attribut"
          className="rounded p-1 text-muted hover:bg-hover hover:text-foreground disabled:opacity-30"
        >
          <ArrowDown className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={onDelete}
          aria-label={`Supprimer l'attribut ${attr.name}`}
          className="rounded p-1 text-muted hover:bg-hover hover:text-merise-error"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <select
          aria-label={`Type de ${attr.name}`}
          value={attr.type}
          onChange={(e) => {
            const nextType = e.target.value as AttributeDataType;
            onChange({
              type: nextType,
              length:
                nextType === "VARCHAR"
                  ? (attr.length ?? 255)
                  : nextType === "CHAR"
                    ? (attr.length ?? 10)
                    : nextType === "DECIMAL"
                      ? (attr.length ?? 10)
                      : undefined,
              scale: nextType === "DECIMAL" ? (attr.scale ?? 2) : undefined,
            });
          }}
          className="min-w-0 flex-1 rounded-md border border-border bg-elevated px-1.5 py-1 font-mono text-[11px] text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          {ATTRIBUTE_DATA_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        {needsLength && (
          <input
            type="number"
            min={1}
            aria-label="Longueur"
            value={attr.length ?? ""}
            onChange={(e) =>
              onChange({
                length: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            placeholder="Len"
            className="w-14 rounded-md border border-border bg-elevated px-1.5 py-1 font-mono text-[11px] text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          />
        )}

        {needsScale && (
          <input
            type="number"
            min={0}
            aria-label="Décimales"
            value={attr.scale ?? ""}
            onChange={(e) =>
              onChange({
                scale: e.target.value !== "" ? Number(e.target.value) : undefined,
              })
            }
            placeholder="Dec"
            className="w-12 rounded-md border border-border bg-elevated px-1.5 py-1 font-mono text-[11px] text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {allowPrimaryKey && (
          <button
            type="button"
            onClick={() => onChange({ isPrimaryKey: !attr.isPrimaryKey })}
            aria-pressed={attr.isPrimaryKey}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
              attr.isPrimaryKey
                ? "border border-merise-pk/45 text-merise-pk"
                : "border border-border-subtle bg-surface text-secondary hover:text-foreground"
            }`}
            style={
              attr.isPrimaryKey
                ? { backgroundColor: "var(--merise-pk-soft)" }
                : undefined
            }
          >
            <KeyRound className="h-2.5 w-2.5" />
            {tr("Clé primaire", "Primary key")}
          </button>
        )}

        <button
          type="button"
          disabled={attr.isPrimaryKey}
          onClick={() => onChange({ isNullable: !attr.isNullable })}
          aria-pressed={!attr.isNullable}
          className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
            !attr.isNullable
              ? "border border-border bg-active text-foreground"
              : "border border-border-subtle bg-surface text-secondary hover:text-foreground"
          } disabled:opacity-60`}
        >
          {tr("Non nul", "Not null")}
        </button>

        <button
          type="button"
          onClick={() => onChange({ isUnique: !attr.isUnique })}
          aria-pressed={Boolean(attr.isUnique)}
          className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
            attr.isUnique
              ? "border border-accent-border bg-accent-soft text-accent"
              : "border border-border-subtle bg-surface text-secondary hover:text-foreground"
          }`}
        >
          Unique
        </button>

        {canAutoIncrement && (
          <button
            type="button"
            onClick={() =>
              onChange({ isAutoIncrement: !attr.isAutoIncrement })
            }
            aria-pressed={Boolean(attr.isAutoIncrement)}
            className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
              attr.isAutoIncrement
                ? "border border-accent-border bg-accent-soft text-accent"
                : "border border-border-subtle bg-surface text-secondary hover:text-foreground"
            }`}
          >
            {tr("Auto-incrément", "Auto-increment")}
          </button>
        )}
      </div>

      <input
        type="text"
        aria-label={tr("Valeur par défaut", "Default value")}
        value={attr.defaultValue ?? ""}
        onChange={(e) =>
          onChange({ defaultValue: e.target.value || undefined })
        }
        placeholder={tr(
          "Valeur par défaut (optionnel)…",
          "Default value (optional)…",
        )}
        className="w-full rounded-md border border-border-subtle bg-surface px-2 py-1 font-mono text-[10.5px] text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
      />
    </div>
  );
}

interface InspectorProps {
  activeView: WorkspaceView;
  activeViewLabel: string;
  resolvedTheme: ResolvedTheme;
  mld: MldModel;
  diagnostics: ValidationDiagnostic[];
  onFocusNode: (selection: EditorSelection, position: Position) => void;
  onFocusMldTable: (table: MldTable) => void;
}

export function Inspector({
  activeView,
  activeViewLabel,
  resolvedTheme,
  mld,
  diagnostics,
  onFocusNode,
  onFocusMldTable,
}: InspectorProps) {
  const { locale, tr } = useT();
  const {
    project,
    selection,
    setSelection,
    setProjectName,
    loadExampleProject,
    loadEmptyProject,
    updateEntity,
    deleteEntity,
    addAttribute,
    updateAttribute,
    deleteAttribute,
    moveAttribute,
    updateAssociation,
    deleteAssociation,
    addAssociationLink,
    updateAssociationLink,
    deleteAssociationLink,
    resetAssociationPosition,
    updateInheritance,
    toggleInheritanceChild,
    deleteInheritance,
    updateConstraint,
    toggleConstraintAssociation,
    deleteConstraint,
    updateGroup,
    resizeGroup,
    deleteGroup,
  } = useProjectStore();

  const [linkTargetEntityId, setLinkTargetEntityId] = useState("");
  const [focusLastAttrTarget, setFocusLastAttrTarget] = useState<{
    ownerKey: string;
    expectedCount: number;
  } | null>(null);

  const handleAddAttribute = (
    ownerKind: "entity" | "association",
    ownerId: string,
    currentCount: number,
  ) => {
    addAttribute(ownerKind, ownerId);
    setFocusLastAttrTarget({
      ownerKey: `${ownerKind}:${ownerId}`,
      expectedCount: currentCount + 1,
    });
  };

  const selectedEntity =
    selection?.kind === "entity"
      ? project.mcd.entities.find((e) => e.id === selection.id)
      : undefined;

  const selectedAssociation =
    selection?.kind === "association"
      ? project.mcd.associations.find((a) => a.id === selection.id)
      : undefined;

  const selectedInheritance =
    selection?.kind === "inheritance"
      ? project.mcd.inheritances.find((i) => i.id === selection.id)
      : undefined;

  const selectedConstraint =
    selection?.kind === "constraint"
      ? (project.mcd.constraints ?? []).find((c) => c.id === selection.id)
      : undefined;

  const selectedGroup =
    selection?.kind === "group"
      ? project.mcd.groups.find((g) => g.id === selection.id)
      : undefined;

  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const warningCount = diagnostics.filter(
    (d) => d.severity === "warning",
  ).length;

  const handleDiagnosticClick = (diag: ValidationDiagnostic) => {
    if (!diag.targetId) return;
    if (diag.targetKind === "entity") {
      const entity = project.mcd.entities.find((e) => e.id === diag.targetId);
      if (entity) {
        onFocusNode({ kind: "entity", id: entity.id }, entity.position);
      }
    } else if (diag.targetKind === "association") {
      const assoc = project.mcd.associations.find(
        (a) => a.id === diag.targetId,
      );
      if (assoc) {
        onFocusNode({ kind: "association", id: assoc.id }, assoc.position);
      }
    } else if (diag.targetKind === "inheritance") {
      const inh = project.mcd.inheritances.find((i) => i.id === diag.targetId);
      if (inh) {
        onFocusNode({ kind: "inheritance", id: inh.id }, inh.position);
      }
    } else if (diag.targetKind === "constraint") {
      const cst = (project.mcd.constraints ?? []).find(
        (c) => c.id === diag.targetId,
      );
      if (cst) {
        onFocusNode({ kind: "constraint", id: cst.id }, cst.position);
      }
    }
  };

  return (
    <aside
      aria-label={tr("Inspecteur", "Inspector")}
      className="flex w-80 shrink-0 flex-col border-l border-border-subtle bg-surface"
    >
      {/* Contenu scrollable */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {activeView === "mld" ? (
          <MldInspector
            mld={mld}
            onJumpToMcdSource={onFocusNode}
            onFocusMldTable={onFocusMldTable}
          />
        ) : /* === ÉDITION D'ENTITÉ === */
        selectedEntity ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-foreground"
              >
                <ArrowLeft className="h-3 w-3" />
                {tr("Projet", "Project")}
              </button>
              <button
                type="button"
                onClick={() => deleteEntity(selectedEntity.id)}
                aria-label={tr("Supprimer l'entité", "Delete entity")}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-merise-error hover:bg-hover"
              >
                <Trash2 className="h-3 w-3" />
                {tr("Supprimer", "Delete")}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <PlusSquare className="h-4 w-4 text-merise-entity" />
              <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">
                {tr("Entité", "Entity")}
              </h2>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-secondary">
                  {tr("Nom de l'entité", "Entity name")}
                </span>
                <input
                  type="text"
                  aria-label={tr("Nom de l'entité", "Entity name")}
                  value={selectedEntity.name}
                  onChange={(e) =>
                    updateEntity(selectedEntity.id, { name: e.target.value })
                  }
                  className="w-full rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-secondary">
                  {tr("Commentaire", "Comment")}
                </span>
                <input
                  type="text"
                  aria-label={tr("Commentaire de l'entité", "Entity comment")}
                  value={selectedEntity.comment ?? ""}
                  onChange={(e) =>
                    updateEntity(selectedEntity.id, {
                      comment: e.target.value || undefined,
                    })
                  }
                  placeholder={tr(
                    "Description SQL optionnelle…",
                    "Optional SQL description…",
                  )}
                  className="w-full rounded-lg border border-border-subtle bg-subtle px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
                />
              </label>

              <div className="space-y-1">
                <span className="text-[11px] font-medium text-secondary">
                  {tr("Couleur d'en-tête", "Header color")}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    title="Par défaut"
                    aria-label="Couleur par défaut"
                    onClick={() =>
                      updateEntity(selectedEntity.id, { color: undefined })
                    }
                    className={`h-5 w-5 rounded-full border border-border-strong bg-subtle transition-transform hover:scale-110 ${
                      !selectedEntity.color
                        ? "ring-2 ring-foreground ring-offset-1 ring-offset-surface"
                        : ""
                    }`}
                  />
                  {MODELYA_PALETTE.map((token) => {
                    const hex =
                      resolvedTheme === "dark"
                        ? token.darkAccent
                        : token.lightAccent;
                    const active = selectedEntity.color === token.id;
                    return (
                      <button
                        key={token.id}
                        type="button"
                        title={token.label}
                        aria-label={`Couleur ${token.label}`}
                        onClick={() =>
                          updateEntity(selectedEntity.id, { color: token.id })
                        }
                        className={`h-5 w-5 rounded-full transition-transform hover:scale-110 ${
                          active
                            ? "ring-2 ring-foreground ring-offset-1 ring-offset-surface"
                            : ""
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Attributs */}
            <div className="space-y-2">
              <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between bg-surface/95 px-1 py-1 backdrop-blur-sm">
                <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  {tr("Attributs", "Attributes")} ({selectedEntity.attributes.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    handleAddAttribute(
                      "entity",
                      selectedEntity.id,
                      selectedEntity.attributes.length,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-1 text-[11px] font-medium text-foreground hover:bg-hover"
                >
                  <Plus className="h-3 w-3 text-accent" />
                  {tr("Attribut", "Attribute")}
                </button>
              </div>

              <div className="space-y-2">
                {selectedEntity.attributes.map((attr, idx) => (
                  <AttributeEditorRow
                    key={attr.id}
                    attr={attr}
                    index={idx}
                    total={selectedEntity.attributes.length}
                    allowPrimaryKey
                    autoFocusName={
                      focusLastAttrTarget?.ownerKey ===
                        `entity:${selectedEntity.id}` &&
                      focusLastAttrTarget.expectedCount ===
                        selectedEntity.attributes.length &&
                      idx === selectedEntity.attributes.length - 1
                    }
                    onChange={(patch) =>
                      updateAttribute("entity", selectedEntity.id, attr.id, patch)
                    }
                    onDelete={() =>
                      deleteAttribute("entity", selectedEntity.id, attr.id)
                    }
                    onMove={(dir) =>
                      moveAttribute("entity", selectedEntity.id, attr.id, dir)
                    }
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  handleAddAttribute(
                    "entity",
                    selectedEntity.id,
                    selectedEntity.attributes.length,
                  )
                }
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-subtle/60 px-3 py-2 text-xs font-medium text-secondary transition-colors hover:border-accent-border hover:bg-hover hover:text-foreground"
              >
                <Plus className="h-3.5 w-3.5 text-accent" />
                {tr("Ajouter un attribut", "Add attribute")}
              </button>
            </div>
          </div>
        ) : /* === ÉDITION D'ASSOCIATION === */
        selectedAssociation ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-foreground"
              >
                <ArrowLeft className="h-3 w-3" />
                Projet
              </button>
              <button
                type="button"
                onClick={() => deleteAssociation(selectedAssociation.id)}
                aria-label="Supprimer l'association"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-merise-error hover:bg-hover"
              >
                <Trash2 className="h-3 w-3" />
                Supprimer
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CircleDot className="h-4 w-4 text-merise-association" />
                <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">
                  Association
                </h2>
              </div>
              {selectedAssociation.manualPosition && (
                <button
                  type="button"
                  onClick={() =>
                    resetAssociationPosition(selectedAssociation.id)
                  }
                  title="Réactiver le suivi automatique au milieu des entités"
                  className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-subtle px-2 py-0.5 text-[10px] font-medium text-secondary hover:border-border hover:text-foreground"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  Recentrer
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-secondary">
                  Nom de l&apos;association
                </span>
                <input
                  type="text"
                  aria-label="Nom de l'association"
                  value={selectedAssociation.name}
                  onChange={(e) =>
                    updateAssociation(selectedAssociation.id, {
                      name: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-secondary">
                  Commentaire
                </span>
                <input
                  type="text"
                  value={selectedAssociation.comment ?? ""}
                  onChange={(e) =>
                    updateAssociation(selectedAssociation.id, {
                      comment: e.target.value || undefined,
                    })
                  }
                  placeholder="Description optionnelle…"
                  className="w-full rounded-lg border border-border-subtle bg-subtle px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
                />
              </label>
            </div>

            {/* Pattes & Cardinalités */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                Pattes &amp; Cardinalités ({selectedAssociation.links.length})
              </h3>

              <div className="space-y-2">
                {selectedAssociation.links.map((link) => (
                  <div
                    key={link.id}
                    className="space-y-2 rounded-lg border border-border-subtle bg-subtle p-2.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Entité reliée"
                        value={link.entityId}
                        onChange={(e) =>
                          updateAssociationLink(
                            selectedAssociation.id,
                            link.id,
                            { entityId: e.target.value },
                          )
                        }
                        className="min-w-0 flex-1 rounded-md border border-border bg-elevated px-2 py-1 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        {project.mcd.entities.map((ent) => (
                          <option key={ent.id} value={ent.id}>
                            {ent.name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          deleteAssociationLink(selectedAssociation.id, link.id)
                        }
                        aria-label="Supprimer cette patte"
                        className="rounded p-1 text-muted hover:bg-hover hover:text-merise-error"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>

                    {/* Préréglages cardinalités + champs personnalisés */}
                    <div className="flex items-center gap-1">
                      {CARDINALITY_PRESETS.map((preset) => {
                        const isMatch =
                          link.cardinality.min === preset.value.min &&
                          link.cardinality.max === preset.value.max;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() =>
                              updateAssociationLink(
                                selectedAssociation.id,
                                link.id,
                                { cardinality: { ...preset.value } },
                              )
                            }
                            className={`flex-1 rounded px-1.5 py-1 font-mono text-[10px] font-semibold transition-colors ${
                              isMatch
                                ? "border border-accent-border bg-accent-soft text-accent"
                                : "border border-border-subtle bg-surface text-secondary hover:text-foreground"
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px]">
                      <input
                        type="text"
                        aria-label="Cardinalité minimale"
                        value={link.cardinality.min}
                        onChange={(e) =>
                          updateAssociationLink(
                            selectedAssociation.id,
                            link.id,
                            {
                              cardinality: {
                                ...link.cardinality,
                                min: e.target.value,
                              },
                            },
                          )
                        }
                        className="w-10 rounded border border-border bg-elevated px-1.5 py-0.5 text-center font-mono text-[11px] text-foreground"
                      />
                      <span className="text-muted">,</span>
                      <input
                        type="text"
                        aria-label="Cardinalité maximale"
                        value={link.cardinality.max}
                        onChange={(e) =>
                          updateAssociationLink(
                            selectedAssociation.id,
                            link.id,
                            {
                              cardinality: {
                                ...link.cardinality,
                                max: e.target.value,
                              },
                            },
                          )
                        }
                        className="w-10 rounded border border-border bg-elevated px-1.5 py-0.5 text-center font-mono text-[11px] text-foreground"
                      />
                      <input
                        type="text"
                        aria-label="Rôle"
                        value={link.role ?? ""}
                        onChange={(e) =>
                          updateAssociationLink(
                            selectedAssociation.id,
                            link.id,
                            { role: e.target.value || undefined },
                          )
                        }
                        placeholder="Rôle (optionnel)"
                        className="min-w-0 flex-1 rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-[11px] text-foreground placeholder:text-muted"
                      />
                    </div>

                    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-secondary">
                      <input
                        type="checkbox"
                        checked={Boolean(link.isRelativeIdentifier)}
                        onChange={(e) =>
                          updateAssociationLink(
                            selectedAssociation.id,
                            link.id,
                            {
                              isRelativeIdentifier: e.target.checked,
                              ...(e.target.checked
                                ? { cardinality: { min: "1", max: "1" } }
                                : {}),
                            },
                          )
                        }
                        className="accent-accent"
                      />
                      <span>Identifiant relatif (entité faible)</span>
                    </label>
                  </div>
                ))}
              </div>

              {/* Ajouter une patte */}
              {project.mcd.entities.length > 0 && (
                <div className="flex items-center gap-1.5 pt-1">
                  <select
                    aria-label="Entité à relier"
                    value={linkTargetEntityId || project.mcd.entities[0].id}
                    onChange={(e) => setLinkTargetEntityId(e.target.value)}
                    className="min-w-0 flex-1 rounded-md border border-border bg-elevated px-2 py-1 text-xs text-foreground"
                  >
                    {project.mcd.entities.map((ent) => (
                      <option key={ent.id} value={ent.id}>
                        {ent.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId =
                        linkTargetEntityId || project.mcd.entities[0]?.id;
                      if (targetId) {
                        addAssociationLink(selectedAssociation.id, targetId);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-1 text-xs font-medium text-foreground hover:bg-hover"
                  >
                    <Plus className="h-3 w-3 text-accent" />
                    Relier
                  </button>
                </div>
              )}
            </div>

            {/* Propriétés portées par l'association */}
            <div className="space-y-2">
              <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between bg-surface/95 px-1 py-1 backdrop-blur-sm">
                <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  {tr("Attributs portés", "Carried attributes")} (
                  {selectedAssociation.attributes.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    handleAddAttribute(
                      "association",
                      selectedAssociation.id,
                      selectedAssociation.attributes.length,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-elevated px-2 py-1 text-[11px] font-medium text-foreground hover:bg-hover"
                >
                  <Plus className="h-3 w-3 text-accent" />
                  {tr("Attribut", "Attribute")}
                </button>
              </div>

              {selectedAssociation.attributes.length === 0 ? (
                <p className="text-[11px] text-muted">
                  {tr(
                    "Utile pour les associations N-N ou n-aires (ex. quantité, date).",
                    "Useful for N-N or n-ary associations (e.g. quantity, date).",
                  )}
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedAssociation.attributes.map((attr, idx) => (
                    <AttributeEditorRow
                      key={attr.id}
                      attr={attr}
                      index={idx}
                      total={selectedAssociation.attributes.length}
                      allowPrimaryKey={false}
                      autoFocusName={
                        focusLastAttrTarget?.ownerKey ===
                          `association:${selectedAssociation.id}` &&
                        focusLastAttrTarget.expectedCount ===
                          selectedAssociation.attributes.length &&
                        idx === selectedAssociation.attributes.length - 1
                      }
                      onChange={(patch) =>
                        updateAttribute(
                          "association",
                          selectedAssociation.id,
                          attr.id,
                          patch,
                        )
                      }
                      onDelete={() =>
                        deleteAttribute(
                          "association",
                          selectedAssociation.id,
                          attr.id,
                        )
                      }
                      onMove={(dir) =>
                        moveAttribute(
                          "association",
                          selectedAssociation.id,
                          attr.id,
                          dir,
                        )
                      }
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  handleAddAttribute(
                    "association",
                    selectedAssociation.id,
                    selectedAssociation.attributes.length,
                  )
                }
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-subtle/60 px-3 py-2 text-xs font-medium text-secondary transition-colors hover:border-accent-border hover:bg-hover hover:text-foreground"
              >
                <Plus className="h-3.5 w-3.5 text-accent" />
                {tr("Ajouter un attribut", "Add attribute")}
              </button>
            </div>
          </div>
        ) : /* === ÉDITION D'HÉRITAGE === */
        selectedInheritance ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-foreground"
              >
                <ArrowLeft className="h-3 w-3" />
                Projet
              </button>
              <button
                type="button"
                onClick={() => deleteInheritance(selectedInheritance.id)}
                aria-label="Supprimer l'héritage"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-merise-error hover:bg-hover"
              >
                <Trash2 className="h-3 w-3" />
                Supprimer
              </button>
            </div>

            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-merise-inheritance" />
              <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">
                Héritage / Spécialisation
              </h2>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-secondary">
                Entité parente (mère)
              </span>
              <select
                aria-label="Entité parente"
                value={selectedInheritance.parentEntityId}
                onChange={(e) =>
                  updateInheritance(selectedInheritance.id, {
                    parentEntityId: e.target.value,
                    childEntityIds: selectedInheritance.childEntityIds.filter(
                      (c) => c !== e.target.value,
                    ),
                  })
                }
                className="w-full rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent"
              >
                <option value="">— Choisir une entité —</option>
                {project.mcd.entities.map((ent) => (
                  <option key={ent.id} value={ent.id}>
                    {ent.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <span className="text-[11px] font-medium text-secondary">
                Contrainte Merise
              </span>
              <div className="grid grid-cols-4 gap-1">
                {INHERITANCE_CONSTRAINTS.map((c) => {
                  const active = selectedInheritance.constraint === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        updateInheritance(selectedInheritance.id, {
                          constraint: c.id,
                        })
                      }
                      aria-pressed={active}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "border border-merise-inheritance/50 text-merise-inheritance"
                          : "border border-border-subtle bg-subtle text-secondary hover:text-foreground"
                      }`}
                      style={
                        active
                          ? { backgroundColor: "var(--merise-inheritance-soft)" }
                          : undefined
                      }
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-secondary">
                Stratégie MLD (surcharge)
              </span>
              <select
                aria-label="Stratégie MLD de l'héritage"
                value={selectedInheritance.strategy ?? ""}
                onChange={(e) =>
                  updateInheritance(selectedInheritance.id, {
                    strategy: (e.target.value || undefined) as
                      | InheritanceStrategy
                      | undefined,
                  })
                }
                className="w-full rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs text-foreground"
              >
                <option value="">Défaut du projet</option>
                <option value="joined">Table par classe (Joined)</option>
                <option value="single_table">Table unique (Single Table)</option>
                <option value="table_per_class">
                  Table par classe concrète
                </option>
              </select>
            </label>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-secondary">
                Entités filles ({selectedInheritance.childEntityIds.length})
              </span>
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border-subtle bg-subtle p-2">
                {project.mcd.entities
                  .filter((e) => e.id !== selectedInheritance.parentEntityId)
                  .map((ent) => {
                    const checked = selectedInheritance.childEntityIds.includes(
                      ent.id,
                    );
                    return (
                      <label
                        key={ent.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-foreground hover:bg-hover"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleInheritanceChild(
                              selectedInheritance.id,
                              ent.id,
                            )
                          }
                          className="accent-accent"
                        />
                        <span className="truncate">{ent.name}</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          </div>
        ) : /* === ÉDITION DE CONTRAINTE LOGIQUE === */
        selectedConstraint ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-foreground"
              >
                <ArrowLeft className="h-3 w-3" />
                Projet
              </button>
              <button
                type="button"
                onClick={() => deleteConstraint(selectedConstraint.id)}
                aria-label="Supprimer la contrainte logique"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-merise-error hover:bg-hover"
              >
                <Trash2 className="h-3 w-3" />
                Supprimer
              </button>
            </div>

            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-merise-error" />
              <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">
                {tr("Contrainte logique", "Logical constraint")}
              </h2>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-secondary">
                {tr("Opérateur logique", "Logical operator")}
              </span>
              <div className="grid grid-cols-5 gap-1">
                {LOGICAL_OPERATORS.map((op) => {
                  const active = selectedConstraint.operator === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      title={op.label}
                      aria-pressed={active}
                      onClick={() =>
                        updateConstraint(selectedConstraint.id, {
                          operator: op.id,
                        })
                      }
                      className={`rounded-md py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                        active
                          ? "border border-merise-error/50 bg-merise-error/12 text-merise-error"
                          : "border border-border-subtle bg-subtle text-secondary hover:text-foreground"
                      }`}
                    >
                      {op.short}
                    </button>
                  );
                })}
              </div>
              <p className="rounded-lg border border-border-subtle bg-subtle px-2.5 py-2 text-[11px] leading-relaxed text-secondary">
                {
                  LOGICAL_OPERATORS.find(
                    (o) => o.id === selectedConstraint.operator,
                  )?.help
                }
              </p>
            </div>

            {selectedConstraint.operator === "INCLUSION" &&
              selectedConstraint.associationIds.length > 0 && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-secondary">
                    Association source (implique les autres)
                  </span>
                  <select
                    aria-label="Association source de l'inclusion"
                    value={selectedConstraint.sourceAssociationId ?? ""}
                    onChange={(e) =>
                      updateConstraint(selectedConstraint.id, {
                        sourceAssociationId: e.target.value || undefined,
                      })
                    }
                    className="w-full rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs text-foreground"
                  >
                    <option value="">— Choisir la source —</option>
                    {selectedConstraint.associationIds.map((assocId) => {
                      const assoc = project.mcd.associations.find(
                        (a) => a.id === assocId,
                      );
                      return (
                        <option key={assocId} value={assocId}>
                          {assoc?.name ?? assocId}
                        </option>
                      );
                    })}
                  </select>
                </label>
              )}

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-secondary">
                Associations liées ({selectedConstraint.associationIds.length})
              </span>
              <div className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-border-subtle bg-subtle p-2">
                {project.mcd.associations.length === 0 ? (
                  <p className="text-xs italic text-muted">
                    Aucune association dans le MCD.
                  </p>
                ) : (
                  project.mcd.associations.map((assoc) => {
                    const checked = selectedConstraint.associationIds.includes(
                      assoc.id,
                    );
                    return (
                      <label
                        key={assoc.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-foreground hover:bg-hover"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleConstraintAssociation(
                              selectedConstraint.id,
                              assoc.id,
                            )
                          }
                          className="accent-accent"
                        />
                        <span className="truncate">{assoc.name}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-secondary">
                Commentaire
              </span>
              <input
                type="text"
                aria-label="Commentaire de la contrainte"
                value={selectedConstraint.comment ?? ""}
                onChange={(e) =>
                  updateConstraint(selectedConstraint.id, {
                    comment: e.target.value || undefined,
                  })
                }
                placeholder="Ex. Un paiement est soit par carte soit par virement…"
                className="w-full rounded-lg border border-border-subtle bg-subtle px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
              />
            </label>
          </div>
        ) : /* === ÉDITION DE ZONE VISUELLE === */
        selectedGroup ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-foreground"
              >
                <ArrowLeft className="h-3 w-3" />
                Projet
              </button>
              <button
                type="button"
                onClick={() => deleteGroup(selectedGroup.id)}
                aria-label="Supprimer la zone"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-merise-error hover:bg-hover"
              >
                <Trash2 className="h-3 w-3" />
                Supprimer
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-accent" />
              <h2 className="text-xs font-semibold tracking-wider text-muted uppercase">
                {tr("Zone visuelle", "Visual group")}
              </h2>
            </div>

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-secondary">
                  {tr("Nom de la zone", "Group name")}
                </span>
                <input
                  type="text"
                  aria-label={tr("Nom de la zone", "Group name")}
                  value={selectedGroup.name}
                  onChange={(e) =>
                    updateGroup(selectedGroup.id, { name: e.target.value })
                  }
                  className="w-full rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                />
              </label>

              <div className="space-y-1">
                <span className="text-[11px] font-medium text-secondary">
                  Couleur
                </span>
                <div className="flex items-center gap-1.5">
                  {MODELYA_PALETTE.map((token) => {
                    const hex =
                      resolvedTheme === "dark"
                        ? token.darkAccent
                        : token.lightAccent;
                    const active = (selectedGroup.color ?? "indigo") === token.id;
                    return (
                      <button
                        key={token.id}
                        type="button"
                        title={token.label}
                        aria-label={`Couleur ${token.label}`}
                        onClick={() =>
                          updateGroup(selectedGroup.id, { color: token.id })
                        }
                        className={`h-5 w-5 rounded-full transition-transform hover:scale-110 ${
                          active
                            ? "ring-2 ring-foreground ring-offset-1 ring-offset-surface"
                            : ""
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-secondary">
                    Largeur (px)
                  </span>
                  <input
                    type="number"
                    min={180}
                    step={20}
                    value={selectedGroup.width}
                    onChange={(e) =>
                      resizeGroup(
                        selectedGroup.id,
                        selectedGroup.position,
                        Number(e.target.value) || 200,
                        selectedGroup.height,
                        true,
                      )
                    }
                    className="w-full rounded-lg border border-border bg-elevated px-2 py-1 font-mono text-xs text-foreground"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-secondary">
                    Hauteur (px)
                  </span>
                  <input
                    type="number"
                    min={120}
                    step={20}
                    value={selectedGroup.height}
                    onChange={(e) =>
                      resizeGroup(
                        selectedGroup.id,
                        selectedGroup.position,
                        selectedGroup.width,
                        Number(e.target.value) || 140,
                        true,
                      )
                    }
                    className="w-full rounded-lg border border-border bg-elevated px-2 py-1 font-mono text-xs text-foreground"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-secondary">
                  Commentaire
                </span>
                <input
                  type="text"
                  value={selectedGroup.comment ?? ""}
                  onChange={(e) =>
                    updateGroup(selectedGroup.id, {
                      comment: e.target.value || undefined,
                    })
                  }
                  placeholder="Domaine fonctionnel…"
                  className="w-full rounded-lg border border-border-subtle bg-subtle px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
                />
              </label>

              <p className="text-[11px] leading-relaxed text-muted">
                Déplacez la zone pour déplacer toutes les entités qu&apos;elle
                encadre. Supprimer une zone conserve ses entités.
              </p>
            </div>
          </div>
        ) : (
          /* === VUE PROJET & VALIDATION MERISE === */
          <div className="flex h-full flex-col">
            <h2 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
              {tr("Inspecteur", "Inspector")}
            </h2>

            <div className="mt-3 rounded-lg border border-border-subtle bg-subtle p-3">
              <label className="block space-y-1">
                <span className="text-[10px] font-medium text-muted uppercase">
                  {tr("Nom du projet", "Project name")}
                </span>
                <input
                  type="text"
                  aria-label={tr("Nom du projet", "Project name")}
                  value={project.name}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full rounded-md border border-border bg-elevated px-2 py-1 text-xs font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                />
              </label>

              <dl className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">{tr("Entités", "Entities")}</dt>
                  <dd className="font-medium text-foreground">
                    {project.mcd.entities.length}
                  </dd>
                </div>
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">{tr("Assocs", "Assocs")}</dt>
                  <dd className="font-medium text-foreground">
                    {project.mcd.associations.length}
                  </dd>
                </div>
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">
                    {tr("Héritages", "Inheritances")}
                  </dt>
                  <dd className="font-medium text-foreground">
                    {project.mcd.inheritances.length}
                  </dd>
                </div>
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">{tr("Logiques", "Logic")}</dt>
                  <dd className="font-medium text-foreground">
                    {project.mcd.constraints?.length ?? 0}
                  </dd>
                </div>
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">{tr("Zones", "Groups")}</dt>
                  <dd className="font-medium text-foreground">
                    {project.mcd.groups.length}
                  </dd>
                </div>
                <div className="flex justify-between rounded bg-surface px-2 py-1">
                  <dt className="text-muted">
                    {tr("Tables MLD", "MLD Tables")}
                  </dt>
                  <dd className="font-medium text-accent">
                    {mld.tables.length}
                  </dd>
                </div>
              </dl>

              <div className="mt-2.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={loadExampleProject}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-border bg-elevated px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-hover"
                >
                  <Sparkles className="h-3 w-3 text-accent" />
                  {tr("Exemple", "Example")}
                </button>
                <button
                  type="button"
                  onClick={loadEmptyProject}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-border bg-elevated px-2 py-1 text-[11px] font-medium text-secondary transition-colors hover:bg-hover hover:text-foreground"
                >
                  <FilePlus2 className="h-3 w-3" />
                  {tr("Vide", "Blank")}
                </button>
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              {tr(
                "Double-cliquez sur un nom pour le renommer inline, faites clic droit pour le menu contextuel, ou pressez ⌘D pour dupliquer.",
                "Double-click any name to rename inline, right-click for the context menu, or press ⌘D to duplicate.",
              )}
            </p>

            {/* Validation Merise en direct */}
            <div className="mt-4 flex min-h-0 flex-1 flex-col">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  {tr("Validation Merise", "Merise Validation")}
                </h3>
                {errorCount === 0 && warningCount === 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-merise-fk">
                    <CheckCircle2 className="h-3 w-3" />
                    OK
                  </span>
                ) : (
                  <span className="text-[11px] text-muted">
                    {errorCount} err · {warningCount} {tr("avert", "warn")}
                  </span>
                )}
              </div>

              <div className="mt-2 space-y-1.5">
                {diagnostics.length === 0 ? (
                  <p className="text-xs leading-relaxed text-secondary">
                    {tr(
                      "Aucun problème détecté sur le modèle conceptuel.",
                      "No issues detected in the conceptual model.",
                    )}
                  </p>
                ) : (
                  diagnostics.map((diag) => (
                    <button
                      key={diag.id}
                      type="button"
                      onClick={() => handleDiagnosticClick(diag)}
                      className="flex w-full items-start gap-2 rounded-lg border border-border-subtle bg-subtle p-2 text-left text-[11px] leading-snug transition-colors hover:border-border hover:bg-hover"
                    >
                      {diag.severity === "error" ? (
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-merise-error" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-merise-warning" />
                      )}
                      <span className="text-secondary">
                        {translateDiagnostic(diag, locale)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pied d'inspecteur */}
      <div className="flex shrink-0 items-center justify-between border-t border-border-subtle px-4 py-2.5 text-[11px] text-muted">
        <span>
          {tr("Vue :", "View:")}{" "}
          <strong className="font-medium text-foreground">
            {activeViewLabel}
          </strong>
        </span>
        <span>
          {resolvedTheme === "dark"
            ? tr("Sombre", "Dark")
            : tr("Clair", "Light")}
        </span>
      </div>
    </aside>
  );
}
