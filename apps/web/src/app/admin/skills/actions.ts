"use server";

import { CATEGORIES, type Category } from "@passport/core";
import { addSkill as add, updateSkill as update } from "@passport/ledger";
import { fill } from "@/i18n/format";
import { getDict } from "@/i18n/server";
import { currentStaff } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { ActionResult } from "../actions";

export type SkillForm = { name: string; category: string; description: string; active: boolean };

// server actions are public endpoints, so each one checks the role itself
export async function addSkill(f: SkillForm): Promise<ActionResult> {
  const d = await getDict();
  const me = await currentStaff("admin");
  if (!me) return { ok: false, message: d.admin.actions.onlyAdmins };
  if (!Object.hasOwn(CATEGORIES, f.category)) return { ok: false, message: d.admin.actions.invalid };
  const r = await add(getDb(), { ...f, category: f.category as Category, active: !!f.active }, me.email);
  return r.ok ? { ok: true, message: fill(d.admin.skills.added, { id: r.value }) } : { ok: false, message: r.error };
}

export async function updateSkill(skillId: string, f: SkillForm): Promise<ActionResult> {
  const d = await getDict();
  const me = await currentStaff("admin");
  if (!me) return { ok: false, message: d.admin.actions.onlyAdmins };
  if (!Object.hasOwn(CATEGORIES, f.category)) return { ok: false, message: d.admin.actions.invalid };
  const r = await update(getDb(), String(skillId), { ...f, category: f.category as Category, active: !!f.active }, me.email);
  return r.ok ? { ok: true, message: d.admin.skills.saved } : { ok: false, message: r.error };
}
