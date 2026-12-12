import { and, eq } from "drizzle-orm";
import { entryListsOf, visibleTo, type Visibility } from "./entries";
import { found, isId, optional, required, webAddress } from "./fields";
import type { Db } from "./index";
import { member, scholarship } from "./schema";

export type ScholarshipInput = {
  name: string;
  provider: string;
  link?: string | null;
  /** What it covers, e.g. tuition and a monthly stipend. */
  coverage?: string | null;
  notes?: string | null;
};

export function scholarshipOperations(db: Db) {
  return {
    /**
     * Adds a Scholarship to the Catalog, or as the Member's Private entry, recording the Member who
     * added it. Returns its id.
     */
    async addScholarship(
      memberId: string,
      input: ScholarshipInput,
      visibility: Visibility = "catalog",
    ): Promise<number> {
      const [row] = await db
        .insert(scholarship)
        .values({
          ...scholarshipFields(input),
          isPrivate: visibility === "private",
          addedBy: memberId,
        })
        .returning({ id: scholarship.id });
      return row.id;
    },

    /**
     * Replaces a Scholarship's fields. Any Member may edit a Catalog entry; only the Member who
     * added a Private entry can see it, and so edit it.
     */
    async editScholarship(memberId: string, id: number, input: ScholarshipInput): Promise<void> {
      const rows = await db
        .update(scholarship)
        .set({ ...scholarshipFields(input), updatedAt: new Date() })
        .where(and(eq(scholarship.id, id), visibleTo(scholarship, memberId)))
        .returning({ id: scholarship.id });
      found(rows, "Scholarship");
    },

    /**
     * A Scholarship with its Deadlines and Requirements, or null if there is none with this id that
     * the Member can see.
     */
    async getScholarship(memberId: string, id: number) {
      if (!isId(id)) {
        return null;
      }
      const [row] = await db
        .select({
          id: scholarship.id,
          name: scholarship.name,
          provider: scholarship.provider,
          link: scholarship.link,
          coverage: scholarship.coverage,
          notes: scholarship.notes,
          isPrivate: scholarship.isPrivate,
          addedBy: { id: member.id, name: member.name },
        })
        .from(scholarship)
        .innerJoin(member, eq(member.id, scholarship.addedBy))
        .where(and(eq(scholarship.id, id), visibleTo(scholarship, memberId)));
      if (!row) {
        return null;
      }
      return { ...row, ...(await entryListsOf(db, { kind: "scholarship", id })) };
    },
  };
}

function scholarshipFields(input: ScholarshipInput) {
  return {
    name: required(input.name, "A Scholarship needs a name."),
    provider: required(input.provider, "A Scholarship needs a provider."),
    link: webAddress(optional(input.link)),
    coverage: optional(input.coverage),
    notes: optional(input.notes),
  };
}
