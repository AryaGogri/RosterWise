import { Data, Job, Slot, demand, key, weekday } from "./model";
import { candidates, reason } from "./engine";
export type Conflict = {
  slot: Slot;
  employee: string;
  actual: number;
  severity: "Critical" | "Warning" | "Information";
  cause: string;
  action: string;
};
export function validate(
  d: Data,
  month: string,
  jobs: Job[],
  boundary: Job[] = [],
) {
  const slots = demand(d, month),
    lookup = new Map(slots.map((s) => [key(s), s])),
    counted = new Map<string, Set<string>>(),
    work = new Map<string, Job[]>(),
    conflicts: Conflict[] = [];
  for (const e of d.employees)
    work.set(
      e.id,
      boundary.filter((j) => j.employee === e.id),
    );
  for (const j of jobs) {
    const e = d.employees.find((e) => e.id === j.employee),
      slot = lookup.get(key(j)),
      list = work.get(j.employee) ?? [];
    const cause = !slot
      ? "Outside operating calendar or demand"
      : !e || !candidates(d, j).includes(e)
        ? "Missing qualification or valid assignment"
        : reason(d, e, j, list);
    if (cause) {
      conflicts.push({
        slot: slot ?? j,
        employee: j.employee,
        actual: 0,
        severity: "Critical",
        cause,
        action: "Remove or reassign this duty.",
      });
      continue;
    }
    list.push(j);
    const set = counted.get(key(j)) ?? new Set();
    set.add(j.employee);
    counted.set(key(j), set);
    if (e?.preferredOff === weekday(j.date))
      conflicts.push({
        slot: j,
        employee: j.employee,
        actual: 0,
        severity: "Warning",
        cause: "Preferred off scheduled",
        action: "Review the preference with the employee.",
      });
  }
  let required = 0,
    covered = 0;
  for (const slot of slots) {
    const actual = counted.get(key(slot))?.size ?? 0;
    required += slot.minimum;
    covered += Math.min(actual, slot.minimum);
    if (actual > slot.minimum)
      conflicts.push({
        slot,
        actual,
        employee: "",
        severity: "Information",
        cause: "Above minimum staffing",
        action: "Review spare capacity before reallocating duties.",
      });
    if (actual < slot.minimum) {
      const causes = candidates(d, slot).map(
        (e) => reason(d, e, slot, work.get(e.id)!) || "Available backup",
      );
      conflicts.push({
        slot,
        actual,
        employee: "",
        severity: "Critical",
        cause:
          (actual ? "Insufficient staffing" : "Missing coverage") +
          " · " +
          ([...new Set(causes)].join(", ") || "No qualified assignment"),
        action: "Review eligible backups or revise staffing and regenerate.",
      });
    }
  }
  for (const c of conflicts) c.actual = counted.get(key(c.slot))?.size ?? 0;
  return {
    required,
    covered,
    conflicts,
    counted,
    slots,
    coverage: required ? (100 * covered) / required : 100,
  };
}
