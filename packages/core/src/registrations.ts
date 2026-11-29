// a workshop's registration list, as exported from its google form (xlsx or csv).
// a column belongs to a field when one side of its title, split at "/" and without brackets, is the field's name:
// "პროგრამა / Program" counts, "Which program told you?" or "გუნდის სახელი / Team name" doesn't.
// names are never read from the form: they always come from the email (staff can correct them before the first issue)
import { isBtuAccount } from "./access.ts";
import { normHeader } from "./records.ts";

export const REGISTRATION_FIELDS = {
  email: ["email address", "email", "ელ-ფოსტა", "ელფოსტა"],
  studentId: ["student id", "სტუდენტის id"],
  program: ["program", "პროგრამა"],
  educationLevel: ["education level", "საფეხური"],
} as const;
type Field = keyof typeof REGISTRATION_FIELDS;

export type RegistrationRow = {
  line: number; email: string; studentId: string; firstName: string; lastName: string;
  program: string; educationLevel: string; errors: string[];
};

const sides = (title: string) => normHeader(title).split("/").map((s) => s.replace(/\(.*?\)/g, "").trim());

// each field takes the first column with one of its names as a side of the title
function columnsOf(header: string[]): Partial<Record<Field, number>> {
  const titles = header.map(sides);
  const cols: Partial<Record<Field, number>> = {};
  for (const [field, names] of Object.entries(REGISTRATION_FIELDS) as [Field, readonly string[]][]) {
    const i = titles.findIndex((t) => t.some((s) => (names as readonly string[]).includes(s)));
    if (i >= 0) cols[field] = i;
  }
  return cols;
}

const cap = (w: string) => w.split("-").map((p) => (p ? p[0]!.toUpperCase() + p.slice(1).toLowerCase() : p)).join("-");

// btu addresses are first.last, sometimes with a number (nika.loliashvili.1). a guess: double first names come out
// glued ("otaritomas"), so staff check it before the first version is issued
export function nameFromEmail(email: string): { firstName: string; lastName: string } {
  const parts = email.trim().split("@")[0]!.split(".").filter((p) => p && !/^\d+$/.test(p));
  return { firstName: cap(parts[0] ?? ""), lastName: parts.slice(1).map(cap).join(" ") };
}

export function parseRegistrations(grid: string[][]): { rows: RegistrationRow[]; error?: string } {
  const headerIdx = grid.findIndex((r) => columnsOf(r).email !== undefined);
  if (headerIdx < 0) return { rows: [], error: "The file has no email column. Export the form's responses with \"Collect email addresses\" turned on." };
  const cols = columnsOf(grid[headerIdx]!);
  const byEmail = new Map<string, RegistrationRow>();
  for (const [i, r] of grid.slice(headerIdx + 1).entries()) {
    const get = (f: Field) => (cols[f] === undefined ? "" : String(r[cols[f]!] ?? "").trim());
    const email = get("email").toLowerCase();
    if (!email && !get("studentId")) continue;
    const errors = isBtuAccount({ email, emailVerified: true }) ? [] : [`"${get("email")}" isn't a btu.edu.ge address`];
    // the newest answer from the same person wins
    byEmail.delete(email);
    byEmail.set(email, {
      line: headerIdx + 2 + i, email, studentId: get("studentId"), ...nameFromEmail(email),
      program: get("program"), educationLevel: get("educationLevel"), errors,
    });
  }
  return { rows: [...byEmail.values()] };
}

// a small csv reader for google's export: quoted fields, doubled quotes, line breaks inside quotes
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}
