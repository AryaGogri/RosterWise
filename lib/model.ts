import { z } from "zod";
const id = z.string().min(1).max(80),
  name = z.string().trim().min(1).max(100),
  day = z.iso.date(),
  weekdays = z.array(z.int().min(0).max(6));
const base = { id, name, active: z.boolean() };
export const schemas = {
  pods: z.object({ ...base, lead: id }),
  processes: z.object(base),
  brands: z.object({ ...base, pod: id, weekdays, holidaysOff: z.boolean() }),
  employees: z.object({
    ...base,
    pod: id,
    skills: z.array(id),
    weekdays,
    preferredOff: z.int().min(0).max(6),
    maxHours: z.number().positive().max(24),
    weeklyHours: z.number().positive().max(168),
    shiftStart: z.int().min(0).max(23),
    shiftEnd: z.int().min(1).max(24),
  }),
  assignments: z.object({
    id,
    employee: id,
    brand: id,
    process: id,
    primary: z.boolean(),
    active: z.boolean(),
    from: day,
    to: day,
  }),
  rules: z.object({
    id,
    brand: id,
    process: id,
    start: z.int().min(0).max(23),
    end: z.int().min(1).max(24),
    minimum: z.int().min(0).max(35),
    weekdays,
    date: z.union([day, z.literal("")]),
    active: z.boolean(),
  }),
  absences: z.object({
    id,
    employee: id,
    date: day,
    kind: z.enum(["Leave", "Comp-off", "Unavailable"]),
    active: z.boolean(),
  }),
  holidays: z.object({ id, date: day, name, active: z.boolean() }),
  overrides: z.object({
    id,
    brand: id,
    date: day,
    open: z.boolean(),
    active: z.boolean(),
  }),
};
type Rows = { [K in keyof typeof schemas]: z.infer<(typeof schemas)[K]>[] };
export type Data = Rows;
export type Kind = keyof Data;
export type Employee = Data["employees"][number];
export type Slot = {
  date: string;
  brand: string;
  process: string;
  start: number;
  end: number;
  minimum: number;
};
export type Job = Slot & { employee: string };
export type Strategy = "Coverage first" | "Fairness focused" | "Minimum change";
export const key = (s: Slot) =>
  [s.date, s.brand, s.process, s.start, s.end].join("/");
export const jobKey = (j: Job) => key(j) + "/" + j.employee;
export const dates = (month: string) =>
  Array.from(
    {
      length: new Date(
        Date.UTC(+month.slice(0, 4), +month.slice(5), 0),
      ).getUTCDate(),
    },
    (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
  );
export const stamp = (date: string) =>
  Date.parse(date + "T00:00:00Z") / 3600000;
export const weekday = (date: string) =>
  new Date(date + "T00:00:00Z").getUTCDay();
export function demand(d: Data, month: string): Slot[] {
  const out: Slot[] = [];
  for (const date of dates(month))
    for (const b of d.brands.filter((b) => b.active)) {
      const w = weekday(date),
        override = d.overrides.findLast(
          (o) => o.active && o.brand === b.id && o.date === date,
        );
      if (!(
        override?.open ??
        (b.weekdays.includes(w) &&
          !(
            b.holidaysOff && d.holidays.some((h) => h.active && h.date === date)
          ))
      ))
        continue;
      const slots = new Map<string, Slot>();
      for (const r of d.rules
        .filter(
          (r) =>
            r.active &&
            r.brand === b.id &&
            (r.date ? r.date === date : r.weekdays.includes(w)) &&
            d.processes.some((p) => p.active && p.id === r.process),
        )
        .sort((a, b) => a.date.localeCompare(b.date))) {
        const s = {
          date,
          brand: b.id,
          process: r.process,
          start: r.start,
          end: r.end,
          minimum: r.minimum,
        };
        slots.set(key(s), s);
      }
      out.push(...Array.from(slots.values()).filter((s) => s.minimum > 0));
    }
  return out;
}
