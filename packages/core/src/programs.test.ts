import { describe, expect, it } from "vitest";
import { PROGRAMS, studyFields } from "./programs.ts";

describe("btu study programs", () => {
  it("accepts btu's own spelling and fixes case, spaces and dashes", () => {
    expect(studyFields({ program: "information systems management – devops", educationLevel: "master's", status: " active " })).toEqual({
      value: { program: "Information Systems Management - DevOps", educationLevel: "Master's", status: "Active" }, errors: [],
    });
  });

  it("knows digital marketing at both levels", () => {
    expect(PROGRAMS["Bachelor's"]).toContain("Digital Marketing");
    expect(PROGRAMS["Master's"]).toContain("Digital Marketing");
  });

  it("refuses a program from another level", () => {
    const r = studyFields({ program: "Data-Driven Digital Marketing", educationLevel: "Bachelor's", status: "Active" });
    expect(r.errors).toEqual([`program "Data-Driven Digital Marketing" isn't a Bachelor's program at BTU`]);
  });

  it("refuses an unknown program, level and status", () => {
    expect(studyFields({ program: "Computer Science", educationLevel: "Graduate", status: "Expelled" }).errors).toHaveLength(3);
  });
});
