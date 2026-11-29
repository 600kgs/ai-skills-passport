import { CATEGORIES, type Category } from "@passport/core";
import { auditLog, type Db, eq, skills, sql } from "@passport/db";
import { fail, type LedgerResult, ok, withLedgerLock } from "./lock.ts";

export type SkillInput = { name: string; category: Category; description: string; active: boolean };

export function listSkills(db: Db, opts: { activeOnly?: boolean } = {}) {
  return db.select().from(skills).where(opts.activeOnly ? eq(skills.active, true) : undefined).orderBy(skills.skillId);
}

function check(input: SkillInput) {
  const s = { name: input.name.trim(), category: input.category, description: input.description.trim(), active: !!input.active };
  if (!Object.hasOwn(CATEGORIES, s.category)) return { error: `unknown category "${s.category}"` };
  if (!s.name || !s.description) return { error: "name and description are required" };
  return { values: s };
}

// a new skill gets the next SKL number; adding can never overwrite a skill that is already there
export async function addSkill(db: Db, input: SkillInput, by: string): Promise<LedgerResult<string>> {
  const c = check(input);
  if (!c.values) return fail(c.error!);
  return withLedgerLock(db, async (tx) => {
    const [max] = (await tx.execute<{ n: number }>(sql`select coalesce(max(substring(skill_id from '^SKL-(\\d+)$')::int), 0) as n from skills`)).rows;
    const skillId = `SKL-${String(Number(max?.n ?? 0) + 1).padStart(3, "0")}`;
    await tx.insert(skills).values({ skillId, ...c.values });
    await tx.insert(auditLog).values({ actor: by, action: "skill_added", subject: skillId, details: c.values });
    return ok(skillId);
  });
}

export async function updateSkill(db: Db, skillId: string, input: SkillInput, by: string): Promise<LedgerResult<void>> {
  const c = check(input);
  if (!c.values) return fail(c.error!);
  return withLedgerLock(db, async (tx) => {
    const [row] = await tx.update(skills).set({ ...c.values, updatedAt: new Date() }).where(eq(skills.skillId, skillId)).returning({ id: skills.skillId });
    if (!row) return fail(`skill ${skillId} doesn't exist`);
    await tx.insert(auditLog).values({ actor: by, action: "skill_updated", subject: skillId, details: c.values });
    return ok(undefined);
  });
}
