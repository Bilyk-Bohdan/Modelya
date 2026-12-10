import type { MldColumn, MldModel, MldTable } from "./types";

/**
 * Formats a single MLD column using standard French Merise relational notation:
 * - Foreign key columns are prefixed with `#` (e.g. `#id_client`)
 */
export function formatMldColumnToken(col: MldColumn): string {
  return col.isForeignKey ? `#${col.name}` : col.name;
}

/**
 * Formats a single MLD table in standard relational notation:
 *   clients (id_client, nom, email)
 *   commandes (id_commande, date_commande, #id_client)
 */
export function formatMldTableRelationalLine(table: MldTable): string {
  const cols = table.columns.map(formatMldColumnToken).join(", ");
  return `${table.name} (${cols})`;
}

/**
 * Formats an entire MLD model as plain-text relational lines (one per table).
 */
export function formatMldRelationalText(mld: MldModel): string {
  return mld.tables.map(formatMldTableRelationalLine).join("\n");
}
