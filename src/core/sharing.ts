import { and, eq } from "drizzle-orm";
import { KINDS, visibleTo, type CatalogEntry } from "./entries";
import { found, isId } from "./fields";
import type { Db } from "./index";

// Sharing is one-way (ADR 0006): a Private entry can become a Catalog entry, never the reverse,
// since others may by then be tracking or editing it.

export function sharingOperations(db: Db) {
  return {
    /**
     * Makes one of this Member's Private entries a Catalog entry for good: every Member can then
     * see and edit it, and it still names this Member as its adder. It is never merged with a
     * similar Catalog entry. Sharing a Catalog entry changes nothing.
     */
    async shareToCatalog(memberId: string, entry: CatalogEntry): Promise<void> {
      const { table, name } = KINDS[entry.kind];
      const rows = isId(entry.id)
        ? await db
            .update(table)
            .set({ isPrivate: false })
            .where(and(eq(table.id, entry.id), visibleTo(table, memberId)))
            .returning({ id: table.id })
        : [];
      found(rows, name);
    },
  };
}
