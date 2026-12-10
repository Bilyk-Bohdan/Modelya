import { useCallback } from "react";
import type { ValidationDiagnostic } from "@/core";
import { useUiStore, type Locale } from "@/store/uiStore";

export type { Locale };

export function useT() {
  const locale = useUiStore((s) => s.locale);
  const tr = useCallback(
    (fr: string, en: string): string => (locale === "en" ? en : fr),
    [locale],
  );
  return { locale, tr };
}

/**
 * Translates Merise validation diagnostic messages when English locale is active.
 * In French, returns the original diagnostic message untouched.
 */
export function translateDiagnostic(
  diag: ValidationDiagnostic,
  locale: Locale,
): string {
  if (locale === "fr") return diag.message;

  switch (diag.code) {
    case "INHERITANCE_UNKNOWN_PARENT":
      return "Inheritance references an unknown parent entity.";
    case "INHERITANCE_NO_CHILDREN":
      return "An inheritance relation has no child entities.";
    case "INHERITANCE_SELF":
      return "An entity cannot inherit from itself.";
    case "INHERITANCE_UNKNOWN_CHILD":
      return "Inheritance references an unknown child entity.";
    case "INHERITANCE_CYCLE":
      return "Inheritance cycle detected in the entity hierarchy.";
    case "EMPTY_ENTITY_NAME":
      return "An entity must have a name.";
    case "DUPLICATE_ENTITY_NAME":
      return diag.message.replace(
        "Nom d'entité en doublon :",
        "Duplicate entity name:",
      );
    case "ENTITY_MISSING_PK":
      return diag.message
        .replace("L'entité «", "Entity \"")
        .replace("» ne possède aucun identifiant (clé primaire).", "\" has no primary key.");
    case "EMPTY_ATTRIBUTE_NAME":
      return "An attribute is missing a name.";
    case "DUPLICATE_ATTRIBUTE_NAME":
      return diag.message
        .replace("Attribut en doublon «", "Duplicate attribute \"")
        .replace("» dans l'entité «", "\" in entity \"")
        .replace("» dans l'association «", "\" in association \"")
        .replace("».", "\".");
    case "EMPTY_ASSOCIATION_NAME":
      return "An association must have a name.";
    case "DUPLICATE_ASSOCIATION_NAME":
      return diag.message.replace(
        "Nom d'association en doublon :",
        "Duplicate association name:",
      );
    case "ASSOCIATION_TOO_FEW_LINKS":
      return diag.message
        .replace("L'association «", "Association \"")
        .replace("» doit relier au moins 2 pattes d'entité.", "\" must link at least 2 entities.");
    case "ASSOCIATION_UNKNOWN_ENTITY":
      return "An association references an unknown entity.";
    case "INVALID_CARDINALITY":
      return diag.message
        .replace("Cardinalité invalide", "Invalid cardinality")
        .replace("sur l'association «", "on association \"")
        .replace("».", "\".");
    case "RELATIVE_ID_NON_BINARY":
      return "A relative identifier requires a binary association.";
    case "RELATIVE_ID_INVALID_CARDINALITY":
      return "A relative identifier must have a maximum cardinality of 1 (e.g. 1,1).";
    case "ASSOCIATION_PROPERTIES_ON_FUNCTIONAL":
      return "A functional (1-N / 1-1) association carries attributes: they will migrate to the table holding the foreign key.";
    case "RELATIVE_ID_CYCLE":
      return "Relative identifier cycle detected.";
    case "CONSTRAINT_TOO_FEW_ASSOCIATIONS":
      return "A logical constraint must link at least 2 distinct associations.";
    case "CONSTRAINT_UNKNOWN_ASSOCIATION":
      return "A logical constraint references an unknown association.";
    case "CONSTRAINT_NO_COMMON_ENTITY":
      return "This logical constraint links associations that do not share a common entity.";
    case "CONSTRAINT_INCLUSION_INVALID_SOURCE":
      return "The source association of an inclusion (⇒) constraint must be one of its linked associations.";
    default:
      return diag.message;
  }
}
