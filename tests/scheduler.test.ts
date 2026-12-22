import { describe, it, expect } from "vitest";
import { dates, demand, jobKey, key } from "../lib/model";
import { seed } from "../lib/seed";
import { generate, reason, backups } from "../lib/engine";
import { validate } from "../lib/validate";
import { initial, transition } from "../lib/workspace";
const d = seed(),
  m = "2026-06",
  s = demand(d, m)[0],
  e = d.employees[0],
  j = { ...s, employee: e.id },
  manager = { role: "Operations Manager", employee: "e0" } as const;
describe("Civil calendars and staffing", () => {
  it("handles leap centuries, February and December", () => {
    expect(dates("2024-02")).toHaveLength(29);
    expect(dates("2100-02")).toHaveLength(28);
    expect(dates("2026-12").at(-1)).toBe("2026-12-31");
  });
  it("separates public holidays and operating overrides", () => {
    const x = seed();
    x.overrides.push({
      id: "o",
      date: m + "-15",
      brand: "b1",
      active: true,
      open: true,
    });
    const slots = demand(x, m).filter((s) => s.date.endsWith("15"));
    expect(slots.some((s) => s.brand === "b0")).toBe(true);
    expect(slots.some((s) => s.brand === "b1")).toBe(true);
    expect(slots.some((s) => s.brand === "b2")).toBe(false);
  });
  it("respects date demand override", () => {
    const x = seed();
    x.rules.push({ ...x.rules[0], id: "override", date: s.date, minimum: 5 });
    expect(demand(x, m).find((v) => key(v) === key(s))?.minimum).toBe(5);
  });
  it("matches baseline workforce dimensions", () => {
    expect(d.employees.length).toBe(35);
    expect(
      d.brands.filter(
        (b) =>
          new Set(
            d.assignments
              .filter((a) => a.primary && a.brand === b.id)
              .map((a) => a.employee),
          ).size === 1,
      ),
    ).toHaveLength(20);
  });
});
describe("Eligibility and validator", () => {
  it.each(["Leave", "Comp-off", "Unavailable"] as const)(
    "rejects %s",
    (kind) => {
      const x = seed();
      x.absences.push({
        id: "a",
        employee: e.id,
        date: s.date,
        kind,
        active: true,
      });
      expect(reason(x, e, s, [])).toBe(kind);
      expect(backups(x, s, [])).not.toContainEqual(e);
    },
  );
  it("checks weekly offs, capacity, compatible shifts and hours", () => {
    expect(reason(d, { ...e, weekdays: [] }, s, [])).toMatch(/off/);
    expect(reason(d, { ...e, maxHours: 1 }, s, [])).toMatch(/capacity/);
    expect(reason(d, { ...e, weeklyHours: 1 }, s, [])).toMatch(/Weekly/);
    expect(reason(d, { ...e, shiftEnd: 9 }, s, [])).toMatch(/shift/);
  });
  it("enforces overnight rest across a month boundary", () =>
    expect(reason(d, e, s, [{ ...j, date: "2026-05-31", end: 23 }])).toMatch(
      /rest/,
    ));
  it("enforces a day off in each Monday–Sunday week", () =>
    expect(
      reason(
        d,
        e,
        { ...s, date: "2026-06-07" },
        dates(m)
          .slice(0, 6)
          .map((date) => ({ ...j, date })),
      ),
    ).toMatch(/Weekly rest/));
  it("filters expired assignments and unqualified backups", () => {
    const x = seed();
    x.assignments.forEach((a) => (a.to = "2020-01-01"));
    expect(backups(x, s, [])).toEqual([]);
    expect(backups(d, s, []).every((b) => b.skills.includes(s.process))).toBe(
      true,
    );
  });
  it("counts distinct valid coverage and detects overlap", () => {
    const v = validate(d, m, [j, j]);
    expect(v.covered).toBe(1);
    expect(
      v.conflicts.some((c) => c.cause === "Overlapping responsibilities"),
    ).toBe(true);
    expect(reason(d, e, { ...s, brand: "other" }, [j])).toMatch(/Cross-brand/);
  });
});
describe("Planning and approvals", () => {
  const start = initial();
  it("generates deterministic valid shifts", () => {
    expect(generate(d, m)).toEqual(start.jobs);
    expect(
      validate(d, m, start.jobs).conflicts.filter(
        (c) => c.employee && c.severity === "Critical",
      ),
    ).toEqual([]);
  });
  it("uses preferred offs when two equal backups are available", () => {
    const x = seed();
    x.rules = x.rules.slice(0, 1);
    x.assignments.forEach((a) => (a.primary = false));
    x.employees.forEach((e) => {
      e.preferredOff = e.id === "e0" ? 1 : 0;
      e.pod = "t0";
    });
    expect(generate(x, m)[0].employee).not.toBe("e0");
  });
  it("repairs only affected dates and respects leave", () => {
    const x = transition(start, { type: "scenario", index: 1 }, manager);
    const repaired = generate(x.data, m, "Minimum change", x.jobs, [s.date]);
    expect(repaired.filter((j) => j.date !== s.date)).toEqual(
      x.jobs.filter((j) => j.date !== s.date),
    );
    expect(
      validate(x.data, m, repaired).conflicts.some((c) => c.cause === "Leave"),
    ).toBe(false);
  });
  it("rejects impossible edits, supports removal and restoration", () => {
    expect(() =>
      transition(
        start,
        {
          type: "edit",
          employee: "e0",
          date: s.date,
          remove: [],
          add: [{ brand: "unknown", process: "p0", start: 9, end: 12 }],
        },
        manager,
      ),
    ).toThrow();
    const j = start.jobs[0],
      edited = transition(
        start,
        {
          type: "edit",
          employee: j.employee,
          date: j.date,
          remove: [jobKey(j)],
          add: [],
        },
        manager,
      );
    expect(edited.jobs.length).toBe(start.jobs.length - 1);
    expect(
      transition(edited, { type: "restore", number: 1 }, manager).jobs,
    ).toEqual(start.jobs);
  });
  it("blocks publication with shortages and unauthorized reviews", () => {
    const x = transition(start, { type: "scenario", index: 4 }, manager);
    expect(() => transition(x, { type: "publish" }, manager)).toThrow(
      /critical/,
    );
    expect(() =>
      transition(
        x,
        { type: "review", pod: "t0" },
        { role: "Pod Lead", employee: "e2" },
      ),
    ).toThrow();
  });
  it("requires reviews and manager approval before publication", () => {
    let x = initial();
    x.data.rules = [];
    x.jobs = [];
    expect(() => transition(x, { type: "approve" }, manager)).toThrow(/review/);
    for (const p of x.data.pods)
      x = transition(
        x,
        { type: "review", pod: p.id },
        { role: "Pod Lead", employee: p.lead },
      );
    expect(() => transition(x, { type: "publish" }, manager)).toThrow(
      /approval/,
    );
    x = transition(x, { type: "approve" }, manager);
    expect(transition(x, { type: "publish" }, manager).status).toBe(
      "Published",
    );
  });
});
