import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { accessOperations } from "./access";
import { applicationOperations } from "./applications";
import { checklistOperations } from "./checklists";
import { deletionOperations } from "./deletion";
import { entryListOperations } from "./entries";
import { programmeOperations } from "./programmes";
import { requirementPoolOperations } from "./requirement-pool";
import { scholarshipOperations } from "./scholarships";
import { searchOperations } from "./search";
import { sharingOperations } from "./sharing";
import type * as schema from "./schema";
import { upcomingOperations } from "./upcoming";

export type { Stage } from "./applications";
export type { CatalogEntry, Visibility } from "./entries";
export type { StageFilter } from "./upcoming";
export { MOVING_STAGES, OPEN_STAGES, toStageFilter } from "./upcoming";
export { STAGES } from "./schema";
export { InvalidInputError, NotAllowedError, NotFoundError } from "./errors";

// The core module: every rule lives here, and it is the only code that talks to
// the database, apart from Better Auth keeping its own tables (ADR 0005). Next.js
// routes and server actions are thin adapters over it.

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export type CoreConfig = {
  db: Db;
  /** The Admin's email, configured at deploy time (ADR 0004). */
  adminEmail: string;
};

export function createCore({ db, adminEmail }: CoreConfig) {
  return {
    ...accessOperations(db, adminEmail),
    ...programmeOperations(db),
    ...scholarshipOperations(db),
    ...entryListOperations(db),
    ...searchOperations(db),
    ...sharingOperations(db),
    ...deletionOperations(db),
    ...requirementPoolOperations(db),
    ...applicationOperations(db),
    ...checklistOperations(db),
    ...upcomingOperations(db),
  };
}

export type Core = ReturnType<typeof createCore>;
