import { it, expect } from "vitest";
import { initial, transition } from "../lib/workspace";
import { validate } from "../lib/validate";
import { generate, backups } from "../lib/engine";
import { visible } from "../lib/server";
const base = initial(),
  manager = { role: "Operations Manager", employee: "e0" } as const;
it("covers every normal June requirement and permits approval after review", () => {
  let s = base;
  expect(validate(s.data, s.month, s.jobs).coverage).toBe(100);
  for (const p of s.data.pods)
    s = transition(
      s,
      { type: "review", pod: p.id },
      { role: "Pod Lead", employee: p.lead },
    );
  s = transition(s, { type: "approve" }, manager);
  expect(transition(s, { type: "publish" }, manager).status).toBe("Published");
});
it.each([1, 2, 3, 4, 5, 6, 7])(
  "scenario %i produces a critical issue",
  (index) => {
    const s = transition(base, { type: "scenario", index }, manager);
    const issues = validate(s.data, s.month, s.jobs).conflicts.filter(
      (x) => x.severity === "Critical",
    );
    expect(issues.length).toBeGreaterThan(0);
    if (index === 5)
      expect(issues.some((x) => x.cause === "Cross-brand overlap")).toBe(true);
    if (index === 7) {
      const date = s.data.absences.at(-1)!.date,
        jobs = generate(s.data, s.month, "Minimum change", s.jobs, [date]),
        gap = validate(s.data, s.month, jobs).conflicts.find(
          (x) =>
            x.slot.brand === "b0" &&
            x.slot.date === date &&
            x.severity === "Critical",
        )!;
      expect(gap.actual).toBe(0);
      expect(backups(s.data, gap.slot, jobs)).toEqual([]);
    }
  },
);
it("scopes employee and pod-lead reads and rejects unauthorized writes", () => {
  const actor = { role: "Employee", employee: "e7" } as const;
  const s = visible(base, actor);
  expect(s.jobs.every((j) => j.employee === "e7")).toBe(true);
  expect(s.data.employees.map((e) => e.id)).toEqual(["e7"]);
  expect(s.versions).toEqual([]);
  expect(
    visible(base, { role: "Pod Lead", employee: "e1" }).data.employees.every(
      (e) => e.pod === "t1",
    ),
  ).toBe(true);
  expect(() =>
    transition(base, { type: "generate", strategy: "Coverage first" }, actor),
  ).toThrow(/Manager/);
});
