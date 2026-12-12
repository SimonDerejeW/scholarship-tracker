"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  InvalidInputError,
  NotAllowedError,
  NotFoundError,
  type CatalogEntry,
  type Visibility,
} from "@/core";
import { core } from "./core";
import { requireMember } from "./session";
import { today } from "./today";

/** What a Catalog form shows after submitting: a rule broken, with what was typed so it isn't lost. */
export type FormState = { error?: string; values?: Record<string, string> };

export async function addProgramme(_state: FormState, formData: FormData): Promise<FormState> {
  const member = await requireMember();
  let id = 0;
  const state = await mutate(formData, async () => {
    id = await core.addProgramme(member.id, programmeInput(formData), visibility(formData));
  });
  if (state.error) {
    return state;
  }
  redirect(`/catalog/programmes/${id}`);
}

export async function editProgramme(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const member = await requireMember();
  const state = await mutate(formData, () =>
    core.editProgramme(member.id, id, programmeInput(formData)),
  );
  if (state.error) {
    return state;
  }
  redirect(`/catalog/programmes/${id}`);
}

export async function addScholarship(_state: FormState, formData: FormData): Promise<FormState> {
  const member = await requireMember();
  let id = 0;
  const state = await mutate(formData, async () => {
    id = await core.addScholarship(member.id, scholarshipInput(formData), visibility(formData));
  });
  if (state.error) {
    return state;
  }
  redirect(`/catalog/scholarships/${id}`);
}

export async function editScholarship(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const member = await requireMember();
  const state = await mutate(formData, () =>
    core.editScholarship(member.id, id, scholarshipInput(formData)),
  );
  if (state.error) {
    return state;
  }
  redirect(`/catalog/scholarships/${id}`);
}

/** An existing entry shown as a possible duplicate of what is being added or shared. */
export type CatalogMatch = { id: number; name: string; detail: string; isPrivate: boolean };

/** How many possible duplicates are shown at most. */
const MATCHES_SHOWN = 5;

/**
 * Programmes or Scholarships the Member can see (the Catalog and their own Private entries)
 * matching a name being typed, or the name of an entry about to be shared, leaving that one out.
 */
export async function findInCatalog(
  kind: CatalogEntry["kind"],
  query: string,
  exceptId?: number,
): Promise<CatalogMatch[]> {
  const member = await requireMember();
  if (query.trim().length < 2) {
    return [];
  }
  const found = await core.searchCatalog(member.id, query, await today());
  const matches =
    kind === "programme"
      ? found.programmes.map(({ id, name, university, isPrivate }) => ({
          id,
          name,
          detail: university,
          isPrivate,
        }))
      : found.scholarships.map(({ id, name, provider, isPrivate }) => ({
          id,
          name,
          detail: provider,
          isPrivate,
        }));
  return matches.filter(({ id }) => id !== exceptId).slice(0, MATCHES_SHOWN);
}

/** Makes one of the Member's Private entries a Catalog entry, for good. */
export async function shareToCatalog(entry: CatalogEntry, _state: FormState): Promise<FormState> {
  const member = await requireMember();
  try {
    await core.shareToCatalog(member.id, entry);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return { error: error.message };
    }
    throw error;
  }
  revalidatePath("/", "layout");
  return {};
}

/**
 * Deletes a Programme or Scholarship and returns to the Catalog. A refusal (not the adder, or
 * someone has an Application to it) comes back as a message to show.
 */
export async function deleteCatalogEntry(
  entry: CatalogEntry,
  _state: FormState,
): Promise<FormState> {
  const member = await requireMember();
  try {
    await core.deleteCatalogEntry(member.id, entry);
  } catch (error) {
    if (error instanceof NotAllowedError || error instanceof NotFoundError) {
      return { error: error.message };
    }
    throw error;
  }
  revalidatePath("/", "layout");
  redirect("/catalog");
}

export async function addDeadline(
  entry: CatalogEntry,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const member = await requireMember();
  return mutate(formData, () => core.addDeadline(member.id, entry, deadlineInput(formData)));
}

export async function editDeadline(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const member = await requireMember();
  return mutate(formData, () => core.editDeadline(member.id, id, deadlineInput(formData)));
}

export async function removeDeadline(id: number): Promise<void> {
  const member = await requireMember();
  await core.removeDeadline(member.id, id);
  revalidatePath("/catalog", "layout");
}

export async function addRequirement(
  entry: CatalogEntry,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const member = await requireMember();
  return mutate(formData, () =>
    core.addRequirement(member.id, entry, requirementInput(formData)),
  );
}

export async function editRequirement(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const member = await requireMember();
  return mutate(formData, () =>
    core.editRequirement(member.id, id, requirementInput(formData)),
  );
}

export async function removeRequirement(id: number): Promise<void> {
  const member = await requireMember();
  await core.removeRequirement(member.id, id);
  revalidatePath("/catalog", "layout");
}

async function mutate(formData: FormData, operation: () => Promise<unknown>): Promise<FormState> {
  try {
    await operation();
  } catch (error) {
    if (error instanceof InvalidInputError || error instanceof NotFoundError) {
      return { error: error.message, values: textFields(formData) };
    }
    throw error;
  }
  revalidatePath("/catalog", "layout");
  return {};
}

function programmeInput(formData: FormData) {
  return {
    name: text(formData, "name"),
    university: text(formData, "university"),
    country: text(formData, "country"),
    link: text(formData, "link"),
    fundingIncluded: formData.get("fundingIncluded") === "on",
    notes: text(formData, "notes"),
  };
}

function scholarshipInput(formData: FormData) {
  return {
    name: text(formData, "name"),
    provider: text(formData, "provider"),
    link: text(formData, "link"),
    coverage: text(formData, "coverage"),
    notes: text(formData, "notes"),
  };
}

/** Who sees an entry being added; the Catalog unless Private was picked. */
function visibility(formData: FormData): Visibility {
  return formData.get("visibility") === "private" ? "private" : "catalog";
}

function deadlineInput(formData: FormData) {
  return { label: text(formData, "label"), date: text(formData, "date") };
}

function requirementInput(formData: FormData) {
  return { label: text(formData, "label"), note: text(formData, "note") };
}

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function textFields(formData: FormData) {
  const values: Record<string, string> = {};
  formData.forEach((value, name) => {
    if (typeof value === "string" && !name.startsWith("$ACTION")) {
      values[name] = value;
    }
  });
  return values;
}
