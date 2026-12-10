import { useState } from "react";
import { KeyRound, Plus } from "lucide-react";
import {
  ATTRIBUTE_DATA_TYPES,
  type AttributeDataType,
  type McdAttribute,
} from "@/core";
import { useT } from "@/lib/i18n";

interface QuickAttributeFormProps {
  allowPrimaryKey: boolean;
  onAdd: (partial: Partial<McdAttribute>) => void;
  onClose: () => void;
}

export function QuickAttributeForm({
  allowPrimaryKey,
  onAdd,
  onClose,
}: QuickAttributeFormProps) {
  const { tr } = useT();
  const [name, setName] = useState("");
  const [type, setType] = useState<AttributeDataType>("VARCHAR");
  const [length, setLength] = useState<string>("100");
  const [scale, setScale] = useState<string>("2");
  const [isPrimaryKey, setIsPrimaryKey] = useState(false);
  const [isNullable, setIsNullable] = useState(false);
  const [isUnique, setIsUnique] = useState(false);
  const [isAutoIncrement, setIsAutoIncrement] = useState(false);

  const needsLength =
    type === "VARCHAR" || type === "CHAR" || type === "DECIMAL";
  const needsScale = type === "DECIMAL";
  const canAutoIncrement =
    allowPrimaryKey &&
    isPrimaryKey &&
    (type === "INT" || type === "BIGINT" || type === "SMALLINT");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    onAdd({
      name: trimmed,
      type,
      length: needsLength && length ? Number(length) : undefined,
      scale: needsScale && scale !== "" ? Number(scale) : undefined,
      isPrimaryKey: allowPrimaryKey ? isPrimaryKey : false,
      isNullable: isPrimaryKey ? false : isNullable,
      isUnique,
      isAutoIncrement: canAutoIncrement ? isAutoIncrement : false,
    });

    setName("");
    setIsPrimaryKey(false);
    setIsUnique(false);
    setIsAutoIncrement(false);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-1.5 w-72 space-y-2.5 rounded-xl border border-border bg-elevated p-3 shadow-float"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wide text-muted uppercase">
          {tr("Nouvel attribut", "New attribute")}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] text-muted hover:text-foreground"
        >
          {tr("Fermer", "Close")}
        </button>
      </div>

      <input
        type="text"
        autoFocus
        aria-label={tr("Nom du nouvel attribut", "New attribute name")}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={tr(
          "Nom de l'attribut (ex. email)",
          "Attribute name (e.g. email)",
        )}
        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-accent"
      />

      <div className="flex items-center gap-1.5">
        <select
          aria-label="Type du nouvel attribut"
          value={type}
          onChange={(e) => {
            const next = e.target.value as AttributeDataType;
            setType(next);
            if (next === "VARCHAR") setLength("100");
            else if (next === "CHAR") setLength("10");
            else if (next === "DECIMAL") {
              setLength("10");
              setScale("2");
            }
          }}
          className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2 py-1.5 font-mono text-xs text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          {ATTRIBUTE_DATA_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        {needsLength && (
          <input
            type="number"
            min={1}
            aria-label="Longueur du nouvel attribut"
            value={length}
            onChange={(e) => setLength(e.target.value)}
            placeholder="Long."
            className="w-16 rounded-lg border border-border bg-surface px-2 py-1.5 font-mono text-xs text-foreground"
          />
        )}

        {needsScale && (
          <input
            type="number"
            min={0}
            aria-label="Décimales du nouvel attribut"
            value={scale}
            onChange={(e) => setScale(e.target.value)}
            placeholder="Déc."
            className="w-14 rounded-lg border border-border bg-surface px-2 py-1.5 font-mono text-xs text-foreground"
          />
        )}
      </div>

      {/* Contraintes avec libellés complets */}
      <div className="flex flex-wrap gap-1.5">
        {allowPrimaryKey && (
          <button
            type="button"
            onClick={() => {
              const next = !isPrimaryKey;
              setIsPrimaryKey(next);
              if (next) setIsNullable(false);
            }}
            aria-pressed={isPrimaryKey}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              isPrimaryKey
                ? "border-merise-pk/50 text-merise-pk"
                : "border-border-subtle bg-subtle text-secondary hover:text-foreground"
            }`}
            style={
              isPrimaryKey
                ? { backgroundColor: "var(--merise-pk-soft)" }
                : undefined
            }
          >
            <KeyRound className="h-3 w-3" />
            {tr("Clé primaire", "Primary key")}
          </button>
        )}

        <button
          type="button"
          disabled={isPrimaryKey}
          onClick={() => setIsNullable((prev) => !prev)}
          aria-pressed={!isNullable}
          className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
            !isNullable
              ? "border-border bg-active text-foreground"
              : "border-border-subtle bg-subtle text-secondary hover:text-foreground"
          } disabled:opacity-60`}
        >
          {tr("Non nul", "Not null")}
        </button>

        <button
          type="button"
          onClick={() => setIsUnique((prev) => !prev)}
          aria-pressed={isUnique}
          className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
            isUnique
              ? "border-accent-border bg-accent-soft text-accent"
              : "border-border-subtle bg-subtle text-secondary hover:text-foreground"
          }`}
        >
          Unique
        </button>

        {canAutoIncrement && (
          <button
            type="button"
            onClick={() => setIsAutoIncrement((prev) => !prev)}
            aria-pressed={isAutoIncrement}
            className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              isAutoIncrement
                ? "border-accent-border bg-accent-soft text-accent"
                : "border-border-subtle bg-subtle text-secondary hover:text-foreground"
            }`}
          >
            {tr("Auto-incrément", "Auto-increment")}
          </button>
        )}
      </div>

      <button
        type="submit"
        disabled={!name.trim()}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Plus className="h-3.5 w-3.5" />
        {tr("Ajouter l'attribut", "Add attribute")}
      </button>
    </form>
  );
}
