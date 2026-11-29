// btu's study programs as btu.edu.ge/en names them (checked 2026-11-29). btu doesn't list its doctoral
// programs online; these two come from a search summary and still need the career center to confirm them
export const LEVELS = ["Bachelor's", "Master's", "Doctoral"] as const;
export type Level = (typeof LEVELS)[number];

export const PROGRAMS: Record<Level, readonly string[]> = {
  "Bachelor's": [
    "Computer Science and Artificial Intelligence",
    "Computer Science and Artificial Intelligence (English-Taught)",
    "Information Technologies",
    "Business Administration (Management)",
    "Business Administration (Finance)",
    "Business Administration (English-Taught)",
    "Digital Marketing",
    "Psychology in the Digital World",
  ],
  "Master's": [
    "Business Administration and Modern Technologies",
    "Business Administration for Executive Managers",
    "Information Systems Management - DevOps",
    "International Security and Technologies",
    "Data-Driven Digital Marketing",
    "Digital Marketing",
  ],
  Doctoral: [
    "Business Administration",
    "Digital Governance and Artificial Intelligence in the Public Sector",
  ],
};

export const STUDENT_STATUSES = ["Active", "Graduate"] as const;

// case, spacing and dash style don't matter when a value is matched to the list
const key = (s: string) => s.trim().toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ");
const pick = (list: readonly string[], v: string) => list.find((x) => key(x) === key(v));

type Study = { program: string; educationLevel: string; status: string };

// the list's own spelling of a student's level, program and status, or why one isn't on btu's list
export function studyFields(s: Study): { value?: Study; errors: string[] } {
  const errors: string[] = [];
  const level = pick(LEVELS, s.educationLevel) as Level | undefined;
  if (!level) errors.push(`education level "${s.educationLevel}" must be one of: ${LEVELS.join(", ")}`);
  const program = level ? pick(PROGRAMS[level], s.program) : pick(Object.values(PROGRAMS).flat(), s.program);
  if (!program) errors.push(level ? `program "${s.program}" isn't a ${level} program at BTU` : `program "${s.program}" isn't a BTU program`);
  const status = pick(STUDENT_STATUSES, s.status);
  if (!status) errors.push(`student status "${s.status}" must be one of: ${STUDENT_STATUSES.join(", ")}`);
  return errors.length ? { errors } : { value: { program: program!, educationLevel: level!, status: status! }, errors };
}
