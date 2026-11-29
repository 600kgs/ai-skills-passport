import { readFileSync } from "node:fs";
import { auditLog, type Db, skillAwards, skills, sql, students } from "@passport/db";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { resetLedgerDb, setupLedgerDb } from "../test/db.ts";
import { addSkill, listSkills, updateSkill } from "./skills.ts";

let db: Db;
let pool: pg.Pool;
beforeAll(async () => ({ db, pool } = await setupLedgerDb()));
afterAll(() => pool.end());
beforeEach(() => resetLedgerDb(db));

const by = "a@btu.edu.ge";
const skill = { name: "AI Literacy", category: "AI Skill" as const, description: "basics", active: true };

async function award(recordId: string, skillName: string, updatedAt: string) {
  await db.insert(students).values({ studentId: "BTU-T-0001", firstName: "Nino", lastName: "M", email: "n@btu.edu.ge", program: "CS", educationLevel: "Bachelor", status: "Active" })
    .onConflictDoNothing();
  await db.insert(skillAwards).values({
    recordId, studentId: "BTU-T-0001", skillId: "SKL-001", skillName, category: "AI Skill", description: "d",
    dateEarned: "2026-10-01", verification: "CONFIRMED", source: "web", rowHash: recordId, updatedAt: new Date(updatedAt),
  });
}

describe("skill catalog", () => {
  it("migration seeds one skill per skill_id from awards, with the newest texts", async () => {
    await award("REC-0001", "Old name", "2026-10-01T00:00:00Z");
    await award("REC-0002", "New name", "2026-11-01T00:00:00Z");
    const migration = readFileSync(new URL("../../db/migrations/0007_skills.sql", import.meta.url), "utf8");
    const seed = migration.slice(migration.indexOf("-- seed"));
    await db.execute(sql.raw(seed));
    expect(await db.select({ id: skills.skillId, name: skills.name }).from(skills)).toEqual([{ id: "SKL-001", name: "New name" }]);
  });

  it("addSkill gives the next SKL number and logs it", async () => {
    await db.insert(skills).values({ ...skill, skillId: "SKL-012" });
    expect(await addSkill(db, { ...skill, name: "Prompting" }, by)).toEqual({ ok: true, value: "SKL-013" });
    expect((await db.select().from(auditLog))[0]).toMatchObject({ actor: by, action: "skill_added", subject: "SKL-013" });
  });

  it("addSkill starts at SKL-001 on an empty catalog", async () => {
    expect(await addSkill(db, skill, by)).toEqual({ ok: true, value: "SKL-001" });
  });

  it("addSkill never changes a skill that is already there", async () => {
    await addSkill(db, skill, by);
    await addSkill(db, { ...skill, name: "Something else" }, by);
    expect((await listSkills(db)).map((s) => [s.skillId, s.name])).toEqual([["SKL-001", "AI Literacy"], ["SKL-002", "Something else"]]);
  });

  it("addSkill refuses an unknown category and an empty name", async () => {
    expect((await addSkill(db, { ...skill, category: "Cooking" as never }, by)).ok).toBe(false);
    expect((await addSkill(db, { ...skill, name: "  " }, by)).ok).toBe(false);
    expect(await listSkills(db)).toEqual([]);
  });

  it("updateSkill changes texts and never touches awards", async () => {
    await award("REC-0001", "AI Literacy", "2026-10-01T00:00:00Z");
    await addSkill(db, skill, by);
    expect(await updateSkill(db, "SKL-001", { ...skill, name: "AI Literacy 2" }, by)).toEqual({ ok: true, value: undefined });
    expect((await listSkills(db))[0]?.name).toBe("AI Literacy 2");
    expect((await db.select().from(skillAwards))[0]?.skillName).toBe("AI Literacy");
  });

  it("updateSkill refuses a skill that doesn't exist", async () => {
    expect((await updateSkill(db, "SKL-404", skill, by)).ok).toBe(false);
    expect(await listSkills(db)).toEqual([]);
  });

  it("listSkills can leave out inactive skills", async () => {
    await addSkill(db, skill, by);
    await addSkill(db, { ...skill, active: false }, by);
    expect((await listSkills(db)).length).toBe(2);
    expect((await listSkills(db, { activeOnly: true })).map((s) => s.skillId)).toEqual(["SKL-001"]);
  });
});
