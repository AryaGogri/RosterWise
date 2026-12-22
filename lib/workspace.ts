import { z } from "zod";
import {
  Data,
  Job,
  Kind,
  Strategy,
  dates,
  jobKey,
  schemas,
  weekday,
} from "./model";
import { generate } from "./engine";
import { seed } from "./seed";
import { validate } from "./validate";
export type Role = "Operations Manager" | "Pod Lead" | "Employee";
export type Actor = { role: Role; employee: string };
export type Snapshot = { month: string; jobs: Job[]; data: Data };
export type State = Snapshot & {
  revision: number;
  reviews: string[];
  status: "Draft" | "Approved" | "Published";
  audit: string[];
  versions: (Snapshot & { number: number })[];
  months: Record<string, Job[]>;
};
export const strategies: Strategy[] = [
  "Coverage first",
  "Fairness focused",
  "Minimum change",
];
export const scenarios = [
  "Normal monthly roster",
  "Single-resource leave",
  "Multi-resource unavailable",
  "Holiday calendars",
  "Minimum staffing shortage",
  "Cross-brand conflict",
  "Manual roster change",
  "No eligible backup",
];
export const initial = (month = "2026-06"): State => {
  const data = seed(month);
  return {
    month,
    data,
    jobs: generate(data, month),
    revision: 1,
    reviews: [],
    status: "Draft",
    audit: ["Workspace initialized"],
    versions: [],
    months: {},
  };
};
export const boundary = (s: State) =>
  Object.entries(s.months)
    .filter(([m]) => m !== s.month)
    .flatMap(([, jobs]) => jobs);
export const command = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("generate"),
    strategy: z.enum(["Coverage first", "Fairness focused", "Minimum change"]),
    dates: z.array(z.iso.date()).optional(),
  }),
  z.object({
    type: z.literal("edit"),
    date: z.iso.date(),
    employee: z.string(),
    remove: z.array(z.string()),
    add: z.array(
      z.object({
        brand: z.string(),
        process: z.string(),
        start: z.number(),
        end: z.number(),
      }),
    ),
  }),
  z.object({
    type: z.literal("record"),
    kind: z.enum(Object.keys(schemas) as [Kind, ...Kind[]]),
    row: z.record(z.string(), z.unknown()),
  }),
  z.object({
    type: z.literal("month"),
    month: z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/),
  }),
  z.object({ type: z.literal("scenario"), index: z.int().min(0).max(7) }),
  z.object({ type: z.literal("restore"), number: z.int() }),
  z.object({ type: z.literal("review"), pod: z.string() }),
  z.object({ type: z.literal("approve") }),
  z.object({ type: z.literal("publish") }),
]);
export type Command = z.infer<typeof command>;
export function transition(state: State, input: Command, actor: Actor): State {
  const c = command.parse(input),
    s = structuredClone(state);
  if (c.type === "review") {
    if (
      actor.role !== "Pod Lead" ||
      !s.data.pods.some(
        (p) => p.active && p.lead === actor.employee && p.id === c.pod,
      )
    )
      throw Error("Assigned pod lead required");
    if (s.status !== "Draft" || s.reviews.includes(c.pod))
      throw Error("Already reviewed");
    s.reviews.push(c.pod);
  } else if (actor.role !== "Operations Manager")
    throw Error("Operations Manager required");
  else if (c.type === "approve" || c.type === "publish") {
    if (
      validate(s.data, s.month, s.jobs, boundary(s)).conflicts.some(
        (c) => c.severity === "Critical",
      )
    )
      throw Error("Resolve critical conflicts first");
    if (s.data.pods.some((p) => p.active && !s.reviews.includes(p.id)))
      throw Error("All active pod leads must review");
    if (c.type === "publish" && s.status !== "Approved")
      throw Error("Manager approval required");
    if (c.type === "approve" && s.status !== "Draft")
      throw Error("Draft required");
    s.status = c.type === "publish" ? "Published" : "Approved";
  } else {
    s.versions = [
      { month: s.month, data: s.data, jobs: s.jobs, number: s.revision },
      ...s.versions,
    ].slice(0, 5);
    s.data = structuredClone(s.data);
    s.status = "Draft";
    s.reviews = [];
    if (c.type === "generate")
      s.jobs = generate(
        s.data,
        s.month,
        c.strategy,
        s.jobs,
        c.dates,
        boundary(s),
      );
    if (c.type === "month") {
      s.months[s.month] = s.jobs;
      s.month = c.month;
      s.jobs =
        s.months[c.month] ??
        generate(s.data, c.month, "Coverage first", [], undefined, boundary(s));
    }
    if (c.type === "restore") {
      const v = state.versions.find((v) => v.number === c.number);
      if (!v) throw Error("Unknown version");
      s.months[s.month] = s.jobs;
      s.data = v.data;
      s.month = v.month;
      s.jobs = v.jobs;
    }
    if (c.type === "edit") {
      if (
        !c.date.startsWith(s.month) ||
        !s.data.employees.some((e) => e.id === c.employee)
      )
        throw Error("Invalid employee or date");
      const proposed = s.jobs.filter(
        (j) =>
          !(
            j.date === c.date &&
            j.employee === c.employee &&
            c.remove.includes(jobKey(j))
          ),
      );
      const additions = c.add.map((a) => ({
        ...a,
        employee: c.employee,
        date: c.date,
        minimum: 1,
      }));
      const v = validate(
        s.data,
        s.month,
        [...proposed, ...additions],
        boundary(s),
      );
      if (
        v.conflicts.some(
          (x) =>
            x.employee === c.employee &&
            x.slot.date === c.date &&
            x.severity === "Critical",
        )
      )
        throw Error("Edit violates eligibility, capacity or availability");
      s.jobs = [...proposed, ...additions];
    }
    if (c.type === "record") {
      const row = schemas[c.kind].parse(c.row),
        rows = s.data[c.kind] as { id: string }[];
      for (const [field, target] of Object.entries({
        employee: "employees",
        brand: "brands",
        pod: "pods",
        lead: "employees",
        process: "processes",
      } as const))
        if (
          field in row &&
          !s.data[target].some((x) => x.id === Reflect.get(row, field))
        )
          throw Error("Unknown " + field);
      if (c.kind === "employees") {
        const employee = schemas.employees.parse(row);
        if (
          employee.skills.some(
            (id) => !s.data.processes.some((p) => p.id === id),
          )
        )
          throw Error("Unknown skill");
        if (employee.shiftStart >= employee.shiftEnd)
          throw Error("Invalid shift interval");
      }
      if (
        ("start" in row && row.start >= row.end) ||
        ("from" in row && row.from > row.to)
      )
        throw Error("Invalid interval");
      const index = rows.findIndex((r) => r.id === row.id);
      if (index < 0) rows.push(row);
      else rows[index] = row;
    }
    if (c.type === "scenario") {
      const base = initial(s.month);
      s.data = base.data;
      s.jobs = base.jobs;
      s.months = {};
      const date = dates(s.month).find((d) => weekday(d) === 1)!,
        j = s.jobs.find(
          (j) => j.date === date && j.brand === (c.index === 2 ? "b20" : "b0"),
        )!;
      if (c.index === 1 || c.index === 2 || c.index === 7)
        s.data.absences.push({
          id: "scenario",
          employee: j.employee,
          date,
          kind: "Leave",
          active: true,
        });
      if (c.index === 7)
        s.data.assignments
          .filter((a) => a.brand === j.brand && !a.primary)
          .forEach((a) => (a.active = false));
      if (c.index === 3)
        s.data.holidays.push({
          id: "scenario",
          name: "Special public holiday",
          date,
          active: true,
        });
      if (c.index === 4)
        s.data.rules.push({
          ...s.data.rules[0],
          id: "scenario",
          date,
          minimum: 5,
        });
      if (c.index === 5) {
        const a = s.data.assignments.find(
          (a) => a.brand !== j.brand && a.employee === j.employee,
        );
        const other = s.jobs.find(
          (x) => x.date === date && x.brand !== j.brand && x.start === j.start,
        )!;
        s.jobs.push({ ...other, employee: j.employee });
        if (!a || a.brand !== other.brand)
          s.data.assignments.push({
            ...s.data.assignments[0],
            id: "scenario",
            employee: j.employee,
            brand: other.brand,
            process: other.process,
          });
        const e = s.data.employees.find((e) => e.id === j.employee)!;
        e.skills = [...new Set([...e.skills, other.process])];
      }
      if (c.index === 6) s.jobs = s.jobs.filter((x) => jobKey(x) !== jobKey(j));
    }
  }
  s.revision++;
  s.audit = [
    new Date().toISOString() +
      " · " +
      actor.role +
      " (" +
      actor.employee +
      ") · " +
      c.type +
      (c.type === "review" ? " " + c.pod : "") +
      " · v" +
      s.revision,
    ...s.audit,
  ].slice(0, 150);
  return s;
}
