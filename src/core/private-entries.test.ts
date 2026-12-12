import { describe, expect } from "vitest";
import { createCore, NotAllowedError, NotFoundError, type Db } from "@/core";
import { member } from "@/core/schema";
import { addMember, programmeEntry, scholarshipEntry, test } from "@/core/testing/harness";

// A Private entry is seen by the Member who added it and nobody else (ADR 0006): someone
// else's reads as not found, exactly like an entry that doesn't exist.

const ADMIN_EMAIL = "admin@example.com";

function setup(db: Db) {
  return createCore({ db, adminEmail: ADMIN_EMAIL });
}

const robotics = { name: "MSc Robotics", university: "TU Delft", fundingIncluded: false };
const daad = { name: "DAAD Study Scholarship", provider: "DAAD" };

/** Ana, with a Private Programme and a Private Scholarship, and Bo, another Member. */
async function withPrivateEntries(db: Db) {
  const core = setup(db);
  const ana = await addMember(db, { name: "Ana" });
  const bo = await addMember(db, { name: "Bo" });
  const programmeId = await core.addProgramme(ana.id, robotics, "private");
  const scholarshipId = await core.addScholarship(ana.id, daad, "private");
  return { core, ana, bo, programmeId, scholarshipId };
}

describe("adding a Private entry", () => {
  test("a Programme or Scholarship is a Catalog entry unless added as Private", async ({ db }) => {
    const core = setup(db);
    const ana = await addMember(db, { name: "Ana" });

    const catalogProgramme = await core.addProgramme(ana.id, robotics);
    const privateProgramme = await core.addProgramme(ana.id, robotics, "private");
    const catalogScholarship = await core.addScholarship(ana.id, daad, "catalog");
    const privateScholarship = await core.addScholarship(ana.id, daad, "private");

    expect(await core.getProgramme(ana.id, catalogProgramme)).toMatchObject({ isPrivate: false });
    expect(await core.getProgramme(ana.id, privateProgramme)).toMatchObject({
      ...robotics,
      isPrivate: true,
      addedBy: { id: ana.id, name: "Ana" },
    });
    expect(await core.getScholarship(ana.id, catalogScholarship)).toMatchObject({
      isPrivate: false,
    });
    expect(await core.getScholarship(ana.id, privateScholarship)).toMatchObject({
      ...daad,
      isPrivate: true,
    });
  });

  test("another Member can't open it", async ({ db }) => {
    const { core, bo, programmeId, scholarshipId } = await withPrivateEntries(db);

    expect(await core.getProgramme(bo.id, programmeId)).toBeNull();
    expect(await core.getScholarship(bo.id, scholarshipId)).toBeNull();
  });
});

describe("another Member acting on a Private entry", () => {
  test("can't edit it, delete it or start an Application to it", async ({ db }) => {
    const { core, ana, bo, programmeId, scholarshipId } = await withPrivateEntries(db);

    await expect(
      core.editProgramme(bo.id, programmeId, { ...robotics, name: "Renamed" }),
    ).rejects.toThrow(new NotFoundError("That Programme no longer exists."));
    await expect(
      core.editScholarship(bo.id, scholarshipId, { ...daad, name: "Renamed" }),
    ).rejects.toThrow(new NotFoundError("That Scholarship no longer exists."));
    await expect(core.deleteCatalogEntry(bo.id, programmeEntry(programmeId))).rejects.toThrow(
      new NotFoundError("That Programme no longer exists."),
    );
    await expect(core.deleteCatalogEntry(bo.id, scholarshipEntry(scholarshipId))).rejects.toThrow(
      new NotFoundError("That Scholarship no longer exists."),
    );
    await expect(core.startApplication(bo.id, programmeEntry(programmeId))).rejects.toThrow(
      NotFoundError,
    );
    await expect(core.startApplication(bo.id, scholarshipEntry(scholarshipId))).rejects.toThrow(
      NotFoundError,
    );

    expect(await core.getProgramme(ana.id, programmeId)).toMatchObject({ name: robotics.name });
    expect(await core.getScholarship(ana.id, scholarshipId)).toMatchObject({ name: daad.name });
  });

  test("can't add, edit or remove its Deadlines and Requirements", async ({ db }) => {
    const { core, ana, bo, programmeId, scholarshipId } = await withPrivateEntries(db);
    const final = { label: "Final", date: "2027-03-01" };
    const deadline = await core.addDeadline(ana.id, scholarshipEntry(scholarshipId), final);
    const requirement = await core.addRequirement(ana.id, programmeEntry(programmeId), {
      label: "CV",
    });

    await expect(core.addDeadline(bo.id, programmeEntry(programmeId), final)).rejects.toThrow(
      new NotFoundError("That Programme no longer exists."),
    );
    await expect(
      core.addRequirement(bo.id, scholarshipEntry(scholarshipId), { label: "CV" }),
    ).rejects.toThrow(new NotFoundError("That Scholarship no longer exists."));
    await expect(
      core.editDeadline(bo.id, deadline, { label: "Moved", date: "2027-04-01" }),
    ).rejects.toThrow(new NotFoundError("That Deadline no longer exists."));
    await expect(core.editRequirement(bo.id, requirement, { label: "Passport" })).rejects.toThrow(
      new NotFoundError("That Requirement no longer exists."),
    );
    await core.removeDeadline(bo.id, deadline);
    await core.removeRequirement(bo.id, requirement);

    expect(await core.getScholarship(ana.id, scholarshipId)).toMatchObject({
      deadlines: [{ id: deadline, ...final }],
    });
    expect(await core.getProgramme(ana.id, programmeId)).toMatchObject({
      requirements: [{ id: requirement, label: "CV", note: null }],
    });
  });

  test("the Admin has no special access", async ({ db }) => {
    const core = setup(db);
    const ana = await addMember(db, { name: "Ana" });
    const [admin] = await db
      .insert(member)
      .values({ id: "admin", name: "Admin", email: ADMIN_EMAIL })
      .returning();
    const programmeId = await core.addProgramme(ana.id, robotics, "private");
    expect(await core.isAdmin(admin.id)).toBe(true);

    expect(await core.getProgramme(admin.id, programmeId)).toBeNull();
    expect((await core.searchCatalog(admin.id, "", "2027-01-01")).programmes).toEqual([]);
    await expect(
      core.editProgramme(admin.id, programmeId, { ...robotics, name: "Renamed" }),
    ).rejects.toThrow(NotFoundError);
    await expect(core.deleteCatalogEntry(admin.id, programmeEntry(programmeId))).rejects.toThrow(
      NotFoundError,
    );
  });
});

describe("Private entries in the Catalog boards and search", () => {
  const today = "2027-01-01";

  test("sit among the adder's Catalog entries by Deadline, tagged Private", async ({ db }) => {
    const { core, ana, programmeId, scholarshipId } = await withPrivateEntries(db);
    const shared = await core.addProgramme(ana.id, { ...robotics, name: "MSc Embedded Systems" });
    await core.addDeadline(ana.id, programmeEntry(shared), { label: "Final", date: "2027-04-01" });
    await core.addDeadline(ana.id, programmeEntry(programmeId), {
      label: "Final",
      date: "2027-02-01",
    });

    const { programmes, scholarships } = await core.searchCatalog(ana.id, "", today);

    expect(programmes.map(({ id, isPrivate }) => ({ id, isPrivate }))).toEqual([
      { id: programmeId, isPrivate: true },
      { id: shared, isPrivate: false },
    ]);
    expect(scholarships).toMatchObject([{ id: scholarshipId, isPrivate: true }]);
  });

  test("another Member never finds them, by browsing or by search", async ({ db }) => {
    const { core, bo } = await withPrivateEntries(db);
    const shared = await core.addProgramme(bo.id, { ...robotics, university: "KTH" });

    expect(await core.searchCatalog(bo.id, "", today)).toMatchObject({
      programmes: [{ id: shared }],
      scholarships: [],
    });
    expect(await core.searchCatalog(bo.id, "robotics", today)).toMatchObject({
      programmes: [{ id: shared }],
      scholarships: [],
    });
    expect((await core.searchCatalog(bo.id, "daad", today)).scholarships).toEqual([]);
  });

  test("another Member's link picker never offers Applications to them", async ({ db }) => {
    const { core, ana, bo, programmeId } = await withPrivateEntries(db);
    await core.startApplication(ana.id, programmeEntry(programmeId));
    const shared = await core.addProgramme(bo.id, { ...robotics, university: "KTH" });
    const theirs = await core.startApplication(bo.id, programmeEntry(shared));

    expect(await core.programmeApplications(bo.id)).toMatchObject([{ id: theirs }]);
  });
});

describe("the Requirement pool", () => {
  test("offers the Member's own Private entries' Requirements, and nobody else's", async ({
    db,
  }) => {
    const { core, ana, bo, programmeId, scholarshipId } = await withPrivateEntries(db);
    await core.addRequirement(ana.id, programmeEntry(programmeId), {
      label: "Portfolio",
      note: "Ana's secret",
    });
    await core.addRequirement(ana.id, scholarshipEntry(scholarshipId), { label: "Essay" });
    const anaFresh = await core.addProgramme(ana.id, { ...robotics, university: "EPFL" });
    const boFresh = await core.addProgramme(bo.id, { ...robotics, university: "KTH" });

    const pooled = async (memberId: string, id: number) =>
      (await core.suggestRequirements(memberId, programmeEntry(id))).map(({ label }) => label);

    expect((await pooled(ana.id, anaFresh)).slice(0, 2)).toEqual(["Essay", "Portfolio"]);
    expect(await pooled(bo.id, boFresh)).not.toContain("Portfolio");
    expect(await pooled(bo.id, boFresh)).not.toContain("Essay");
  });

  test("isn't offered for another Member's Private entry", async ({ db }) => {
    const { core, bo, programmeId } = await withPrivateEntries(db);

    await expect(core.suggestRequirements(bo.id, programmeEntry(programmeId))).rejects.toThrow(
      NotFoundError,
    );
  });
});

describe("tracking a Private entry", () => {
  test("works as for a Catalog entry: Application, Checklist, link and Upcoming", async ({
    db,
  }) => {
    const { core, ana, programmeId, scholarshipId } = await withPrivateEntries(db);
    await core.addDeadline(ana.id, programmeEntry(programmeId), {
      label: "Final",
      date: "2027-02-01",
    });
    const cv = await core.addRequirement(ana.id, programmeEntry(programmeId), { label: "CV" });
    const robotics = await core.startApplication(ana.id, programmeEntry(programmeId));
    const funding = await core.startApplication(ana.id, scholarshipEntry(scholarshipId));

    await core.tickRequirement(ana.id, robotics, cv, true);
    await core.linkApplication(ana.id, funding, robotics);

    expect(await core.getChecklist(ana.id, robotics)).toMatchObject({
      requirements: [{ id: cv, label: "CV", ticked: true }],
      progress: { done: 1, total: 1 },
    });
    expect(await core.programmeApplications(ana.id)).toMatchObject([
      { id: robotics, entry: { kind: "programme", id: programmeId } },
    ]);
    expect(await core.getApplication(ana.id, funding)).toMatchObject({
      entry: { kind: "scholarship", id: scholarshipId, name: "DAAD Study Scholarship" },
      funds: { id: robotics },
    });
    expect(await core.upcoming(ana.id, "2027-01-01", "open")).toMatchObject([
      {
        id: robotics,
        nextDeadline: { label: "Final", date: "2027-02-01", daysLeft: 31 },
        progress: { done: 1, total: 1 },
      },
      { id: funding, fundsApplicationId: robotics },
    ]);
  });
});

describe("deleting a Private entry", () => {
  test("follows the Catalog rule: refused while the Member has an Application to it", async ({
    db,
  }) => {
    const { core, ana, programmeId } = await withPrivateEntries(db);
    const application = await core.startApplication(ana.id, programmeEntry(programmeId));

    await expect(core.deleteCatalogEntry(ana.id, programmeEntry(programmeId))).rejects.toThrow(
      new NotAllowedError("This Programme can't be deleted while anyone has an Application to it."),
    );

    await core.deleteApplication(ana.id, application);
    await core.deleteCatalogEntry(ana.id, programmeEntry(programmeId));
    expect(await core.getProgramme(ana.id, programmeId)).toBeNull();
  });
});

describe("sharing a Private entry to the Catalog", () => {
  test("every Member can then see and edit it, and the sharer is still its adder", async ({
    db,
  }) => {
    const { core, ana, bo, programmeId, scholarshipId } = await withPrivateEntries(db);
    await core.addRequirement(ana.id, programmeEntry(programmeId), { label: "Portfolio" });

    await core.shareToCatalog(ana.id, programmeEntry(programmeId));
    await core.shareToCatalog(ana.id, scholarshipEntry(scholarshipId));

    expect(await core.getProgramme(bo.id, programmeId)).toMatchObject({
      isPrivate: false,
      addedBy: { id: ana.id, name: "Ana" },
      requirements: [{ label: "Portfolio" }],
    });
    expect(await core.searchCatalog(bo.id, "", "2027-01-01")).toMatchObject({
      programmes: [{ id: programmeId, isPrivate: false }],
      scholarships: [{ id: scholarshipId, isPrivate: false }],
    });
    await core.editScholarship(bo.id, scholarshipId, { ...daad, name: "DAAD EPOS" });
    expect(await core.getScholarship(ana.id, scholarshipId)).toMatchObject({
      name: "DAAD EPOS",
      addedBy: { id: ana.id },
    });
  });

  test("only the Member who added it can share it", async ({ db }) => {
    const { core, ana, bo, programmeId } = await withPrivateEntries(db);

    await expect(core.shareToCatalog(bo.id, programmeEntry(programmeId))).rejects.toThrow(
      new NotFoundError("That Programme no longer exists."),
    );
    expect(await core.getProgramme(ana.id, programmeId)).toMatchObject({ isPrivate: true });
  });

  test("a Catalog entry stays one: sharing or editing never makes it private", async ({ db }) => {
    const { core, ana, bo, programmeId } = await withPrivateEntries(db);
    await core.shareToCatalog(ana.id, programmeEntry(programmeId));

    await core.shareToCatalog(ana.id, programmeEntry(programmeId));
    await core.editProgramme(ana.id, programmeId, robotics);

    expect(await core.getProgramme(bo.id, programmeId)).toMatchObject({ isPrivate: false });
  });
});
