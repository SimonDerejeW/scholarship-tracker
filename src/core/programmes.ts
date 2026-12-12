import { and, eq } from "drizzle-orm";
import { entryListsOf, visibleTo, type Visibility } from "./entries";
import { found, isId, optional, required, webAddress } from "./fields";
import type { Db } from "./index";
import { member, programme } from "./schema";

export type ProgrammeInput = {
  name: string;
  university: string;
  country?: string | null;
  link?: string | null;
  fundingIncluded: boolean;
  notes?: string | null;
};

export function programmeOperations(db: Db) {
  return {
    /**
     * Adds a Programme to the Catalog, or as the Member's Private entry, recording the Member who
     * added it. Returns its id.
     */
    async addProgramme(
      memberId: string,
      input: ProgrammeInput,
      visibility: Visibility = "catalog",
    ): Promise<number> {
      const [row] = await db
        .insert(programme)
        .values({
          ...programmeFields(input),
          isPrivate: visibility === "private",
          addedBy: memberId,
        })
        .returning({ id: programme.id });
      return row.id;
    },

    /**
     * Replaces a Programme's fields. Any Member may edit a Catalog entry; only the Member who
     * added a Private entry can see it, and so edit it.
     */
    async editProgramme(memberId: string, id: number, input: ProgrammeInput): Promise<void> {
      const rows = await db
        .update(programme)
        .set({ ...programmeFields(input), updatedAt: new Date() })
        .where(and(eq(programme.id, id), visibleTo(programme, memberId)))
        .returning({ id: programme.id });
      found(rows, "Programme");
    },

    /**
     * A Programme with its Deadlines and Requirements, or null if there is none with this id that
     * the Member can see.
     */
    async getProgramme(memberId: string, id: number) {
      if (!isId(id)) {
        return null;
      }
      const [row] = await db
        .select({
          id: programme.id,
          name: programme.name,
          university: programme.university,
          country: programme.country,
          link: programme.link,
          fundingIncluded: programme.fundingIncluded,
          notes: programme.notes,
          isPrivate: programme.isPrivate,
          addedBy: { id: member.id, name: member.name },
        })
        .from(programme)
        .innerJoin(member, eq(member.id, programme.addedBy))
        .where(and(eq(programme.id, id), visibleTo(programme, memberId)));
      if (!row) {
        return null;
      }
      return { ...row, ...(await entryListsOf(db, { kind: "programme", id })) };
    },
  };
}

function programmeFields(input: ProgrammeInput) {
  return {
    name: required(input.name, "A Programme needs a name."),
    university: required(input.university, "A Programme needs a university."),
    country: optional(input.country),
    link: webAddress(optional(input.link)),
    fundingIncluded: input.fundingIncluded,
    notes: optional(input.notes),
  };
}
