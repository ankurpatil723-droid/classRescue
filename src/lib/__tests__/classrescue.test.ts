import { describe, expect, it } from "vitest";
import {
  ALL_TEACHERS,
  createInitialTimetable,
  createSlotFromBase,
  deriveScheduleConfig,
} from "../data";
import { runSchedulingEngine } from "../engine";
import { generateStudentNotices } from "../notice";
import { combineClarificationReply, parseWithRegex, sanitiseMessage } from "../parser";
import { validateTimetable } from "../validator";

function applyStep(
  timetable: ReturnType<typeof createInitialTimetable>,
  disruptions: Parameters<typeof runSchedulingEngine>[1],
  message: string,
  step: number
) {
  const parsed = parseWithRegex(message);
  expect(parsed.status).toBe("ok");
  const result = runSchedulingEngine(
    timetable,
    disruptions,
    parsed.disruptions,
    step
  );
  return { parsed, result };
}

describe("ClassRescue Acceptance Tests (T1-T7)", () => {
  it("T1: 'Patil sir is on leave after 11' -> only SY-B DSA P2 affected; Deshmukh replaces Patil in Room 302; SY-A DSA P1 unchanged", () => {
    const base = createInitialTimetable();
    const { parsed, result } = applyStep(
      base,
      [],
      "Patil sir is on leave after 11",
      1
    );

    expect(parsed.disruptions).toEqual([
      { type: "teacher", name: "Patil", from: "11:00", to: "13:00" },
    ]);
    expect(result.affectedSlotIds).toEqual(["slot-syb-dsa-p2"]);
    expect(result.validation.valid).toBe(true);
    expect(result.computeMs).toBeLessThan(100);
    expect(result.subjectSuitabilityNote).toBe(
      "Subject suitability: coordinator to confirm"
    );

    const syaP1 = result.proposedTimetable.find((s) => s.id === "slot-sya-dsa-p1")!;
    expect(syaP1.status).toBe("unchanged");
    expect(syaP1.teacher).toBe("Patil");
    expect(syaP1.room).toBe("301");

    const sybP2 = result.proposedTimetable.find((s) => s.id === "slot-syb-dsa-p2")!;
    expect(sybP2.status).toBe("changed");
    expect(sybP2.periodId).toBe("P2");
    expect(sybP2.teacher).toBe("Deshmukh");
    expect(sybP2.room).toBe("302");
    expect(sybP2.needsApproval).toBe(false);
    expect(sybP2.explanation).toContain("Deshmukh");

    const notices = generateStudentNotices(result.proposedTimetable);
    expect(notices).toHaveLength(1);
    expect(notices[0]!.text).toContain("SY-B");
    expect(notices[0]!.text).toContain("Deshmukh");
    expect(notices[0]!.text).toContain("Patil");
    expect(notices[0]!.text.length).toBeLessThanOrEqual(300);
  });

  it("T2: 'Patil sir won't be there post 11' -> same result as T1", () => {
    const base = createInitialTimetable();
    const r1 = applyStep(base, [], "Patil sir is on leave after 11", 1);
    const r2 = applyStep(base, [], "Patil sir won't be there post 11", 1);

    expect(r2.parsed.disruptions).toEqual(r1.parsed.disruptions);
    expect(r2.result.affectedSlotIds).toEqual(r1.result.affectedSlotIds);
    expect(
      r2.result.proposedTimetable.map((s) => ({
        id: s.id,
        periodId: s.periodId,
        teacher: s.teacher,
        room: s.room,
        status: s.status,
      }))
    ).toEqual(
      r1.result.proposedTimetable.map((s) => ({
        id: s.id,
        periodId: s.periodId,
        teacher: s.teacher,
        room: s.room,
        status: s.status,
      }))
    );
  });

  it("T3: After T1, 'Lab 2 PCs are down today' -> SY-A DBMS Lab moves to P3 (12:00-13:00) in Lab 1 with Kulkarni, needing approval; T1 fix stays valid", () => {
    const base = createInitialTimetable();
    const t1 = applyStep(base, [], "Patil sir is on leave after 11", 1);

    const t3 = applyStep(
      t1.result.proposedTimetable,
      t1.result.allDisruptions,
      "Lab 2 PCs are down today",
      2
    );

    expect(t3.parsed.disruptions).toEqual([
      { type: "room", name: "Lab 2", from: "10:00", to: "13:00" },
    ]);
    expect(t3.result.earlierFixesStatus).toBe("all_valid");
    expect(t3.result.validation.valid).toBe(true);
    expect(t3.result.requiresApproval).toBe(true);

    const dbms = t3.result.proposedTimetable.find((s) => s.id === "slot-sya-dbms-p2")!;
    expect(dbms.status).toBe("moved");
    expect(dbms.periodId).toBe("P3");
    expect(dbms.room).toBe("Lab 1");
    expect(dbms.teacher).toBe("Kulkarni");
    expect(dbms.needsApproval).toBe(true);

    const sybDsa = t3.result.proposedTimetable.find((s) => s.id === "slot-syb-dsa-p2")!;
    expect(sybDsa.status).toBe("changed");
    expect(sybDsa.teacher).toBe("Deshmukh");
    expect(sybDsa.room).toBe("302");
    expect(sybDsa.periodId).toBe("P2");

    const notices = generateStudentNotices(t3.result.proposedTimetable);
    const dbmsNotice = notices.find((n) => n.slotId === "slot-sya-dbms-p2")!;
    expect(dbmsNotice.text).toContain("11:00-12:00");
    expect(dbmsNotice.text).toContain("Lab 2");
    expect(dbmsNotice.text).toContain("12:00-13:00");
    expect(dbmsNotice.text).toContain("Lab 1");
    expect(dbmsNotice.text.length).toBeLessThanOrEqual(300);
  });

  it("T4: Reset, apply T1, then 'Deshmukh sir is also absent' -> earlier fix invalid; Joshi replaces Deshmukh for SY-B DSA P2", () => {
    const base = createInitialTimetable();
    const t1 = applyStep(base, [], "Patil sir is on leave after 11", 1);

    const t4 = applyStep(
      t1.result.proposedTimetable,
      t1.result.allDisruptions,
      "Deshmukh sir is also absent",
      2
    );

    expect(t4.parsed.disruptions).toEqual([
      { type: "teacher", name: "Deshmukh", from: "10:00", to: "13:00" },
    ]);
    expect(t4.result.earlierFixesStatus).toBe("invalidated");
    expect(t4.result.earlierFixUpdates[0]?.valid).toBe(false);
    expect(t4.result.earlierFixUpdates[0]?.reason).toContain("Deshmukh");
    expect(t4.result.validation.valid).toBe(true);

    const sybDsa = t4.result.proposedTimetable.find((s) => s.id === "slot-syb-dsa-p2")!;
    expect(sybDsa.status).toBe("changed");
    expect(sybDsa.periodId).toBe("P2");
    expect(sybDsa.teacher).toBe("Joshi");
    expect(sybDsa.previousTeacher).toBe("Deshmukh");
    expect(sybDsa.room).toBe("302");
  });

  it("T5: After T4, 'Joshi sir is also absent today' -> SY-B DSA P2 cannot be fixed; SY-B Maths P3 goes to Kulkarni", () => {
    const base = createInitialTimetable();
    const t1 = applyStep(base, [], "Patil sir is on leave after 11", 1);
    const t4 = applyStep(
      t1.result.proposedTimetable,
      t1.result.allDisruptions,
      "Deshmukh sir is also absent",
      2
    );
    const t5 = applyStep(
      t4.result.proposedTimetable,
      t4.result.allDisruptions,
      "Joshi sir is also absent today",
      3
    );

    expect(t5.result.validation.valid).toBe(true);
    expect(t5.result.earlierFixesStatus).toBe("invalidated");

    const sybDsa = t5.result.proposedTimetable.find((s) => s.id === "slot-syb-dsa-p2")!;
    expect(sybDsa.status).toBe("unresolved");
    expect(sybDsa.periodId).toBe("P2");
    expect(sybDsa.unresolvedReason).toBeTruthy();

    const sybMaths = t5.result.proposedTimetable.find((s) => s.id === "slot-syb-maths-p3")!;
    expect(sybMaths.status).toBe("changed");
    expect(sybMaths.periodId).toBe("P3");
    expect(sybMaths.teacher).toBe("Kulkarni");
    expect(sybMaths.room).toBe("302");

    const notices = generateStudentNotices(t5.result.proposedTimetable);
    const unresolvedNotice = notices.find((n) => n.slotId === "slot-syb-dsa-p2")!;
    expect(unresolvedNotice.text).toBe(
      "SY-B: DSA (11:00-12:00) cannot be covered as of now. Please wait for an update."
    );
    const mathsNotice = notices.find((n) => n.slotId === "slot-syb-maths-p3")!;
    expect(mathsNotice.text).toContain("Kulkarni");
    expect(mathsNotice.text).toContain("Joshi");
  });

  it("T6: 'Sir is on leave' -> asks which teacher with clickable options", () => {
    const parsed = parseWithRegex("Sir is on leave");
    expect(parsed.status).toBe("needs_clarification");
    expect(parsed.question?.toLowerCase()).toContain("which teacher");
    expect(parsed.disruptions).toEqual([]);
    expect(parsed.options).toEqual([...ALL_TEACHERS]);

    // Combine reply with original message
    const combined = combineClarificationReply(
      "Sir is on leave after 11",
      "Patil",
      parsed.clarificationKind
    );
    const reparsed = parseWithRegex(combined);
    expect(reparsed.status).toBe("ok");
    expect(reparsed.disruptions).toEqual([
      { type: "teacher", name: "Patil", from: "11:00", to: "13:00" },
    ]);
  });

  it("T7: 'Sharma sir is absent' -> says Sharma is not in today's data and asks again", () => {
    const parsed = parseWithRegex("Sharma sir is absent");
    expect(parsed.status).toBe("needs_clarification");
    expect(parsed.question).toContain("Sharma");
    expect(parsed.question?.toLowerCase()).toContain("not in today's data");
    expect(parsed.options).toEqual([...ALL_TEACHERS]);

    // Reply replaces unknown name
    const combined = combineClarificationReply(
      "Sharma sir is absent",
      "Deshmukh",
      parsed.clarificationKind
    );
    const reparsed = parseWithRegex(combined);
    expect(reparsed.status).toBe("ok");
    expect(reparsed.disruptions).toEqual([
      { type: "teacher", name: "Deshmukh", from: "10:00", to: "13:00" },
    ]);
  });
});

describe("Parser rules (English, Hinglish, time rules, sanitization)", () => {
  it("supports Hinglish: 'Patil sir 11 ke baad nahi aayenge'", () => {
    const p = parseWithRegex("Patil sir 11 ke baad nahi aayenge");
    expect(p.status).toBe("ok");
    expect(p.disruptions).toEqual([
      { type: "teacher", name: "Patil", from: "11:00", to: "13:00" },
    ]);
  });

  it("supports 'till 12' and 'before 12' -> 10:00-12:00", () => {
    const p1 = parseWithRegex("Patil sir absent till 12");
    expect(p1.disruptions).toEqual([
      { type: "teacher", name: "Patil", from: "10:00", to: "12:00" },
    ]);
    const p2 = parseWithRegex("Joshi madam unavailable before 12");
    expect(p2.disruptions).toEqual([
      { type: "teacher", name: "Joshi", from: "10:00", to: "12:00" },
    ]);
  });

  it("treats room issues with no time as 10:00-13:00", () => {
    const p = parseWithRegex("Lab 2 PCs are down");
    expect(p.status).toBe("ok");
    expect(p.disruptions).toEqual([
      { type: "room", name: "Lab 2", from: "10:00", to: "13:00" },
    ]);
  });

  it("asks clarification when 'the lab is broken'", () => {
    const p = parseWithRegex("the lab is broken");
    expect(p.status).toBe("needs_clarification");
    expect(p.options).toEqual(["Lab 1", "Lab 2"]);
  });

  it("sanitizes control characters and enforces 300 char limit", () => {
    const raw = "Patil\u0000\u0007 sir\nis absent " + "x".repeat(350);
    const clean = sanitiseMessage(raw);
    expect(clean.length).toBeLessThanOrEqual(300);
    expect(clean.startsWith("Patil sir is absent")).toBe(true);
  });
});

describe("Independent Clash Validator", () => {
  it("blocks a room not listed as free (e.g. Room 301 at P2)", () => {
    const bad = createInitialTimetable();
    const syb = bad.find((s) => s.id === "slot-syb-dsa-p2")!;
    syb.room = "301";
    const result = validateTimetable(bad, []);
    expect(result.valid).toBe(false);
    expect(
      result.checks.find((c) => c.id === "listed-free-check")?.passed
    ).toBe(false);
  });

  it("blocks a lab session placed in a classroom", () => {
    const bad = createInitialTimetable();
    const dbms = bad.find((s) => s.id === "slot-sya-dbms-p2")!;
    dbms.room = "303";
    const result = validateTimetable(bad, []);
    expect(result.valid).toBe(false);
    expect(
      result.checks.find((c) => c.id === "room-type-check")?.passed
    ).toBe(false);
  });

  it("blocks teacher double-booking in the same period", () => {
    const bad = createInitialTimetable();
    const syb = bad.find((s) => s.id === "slot-syb-dsa-p2")!;
    syb.teacher = "Kulkarni";
    const result = validateTimetable(bad, []);
    expect(result.valid).toBe(false);
    expect(
      result.checks.find((c) => c.id === "teacher-clash")?.passed
    ).toBe(false);
  });
});

describe("Manual timetable builder support", () => {
  it("parses, schedules, and validates disruptions on a manually created custom timetable", () => {
    const manualBase = [
      {
        id: "m1",
        periodId: "P1" as const,
        className: "TY-A",
        subject: "OS",
        type: "lecture" as const,
        teacher: "Verma",
        room: "401",
      },
    ];
    const manualFree = [
      { kind: "teacher" as const, name: "Mehta", from: "10:00", to: "13:00" },
    ];
    const config = deriveScheduleConfig(manualBase, manualFree, ["TY-A"]);
    const timetable = manualBase.map(createSlotFromBase);

    const parsed = parseWithRegex("Verma sir is absent today", config);
    expect(parsed.status).toBe("ok");
    expect(parsed.disruptions).toEqual([
      { type: "teacher", name: "Verma", from: "10:00", to: "13:00" },
    ]);

    const analysis = runSchedulingEngine(
      timetable,
      [],
      parsed.disruptions,
      1,
      config
    );
    expect(analysis.validation.valid).toBe(true);
    const updated = analysis.proposedTimetable[0]!;
    expect(updated.status).toBe("changed");
    expect(updated.teacher).toBe("Mehta");
    expect(updated.room).toBe("401");
  });
});

