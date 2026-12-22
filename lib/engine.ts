import {
  Data,
  Employee,
  Job,
  Slot,
  Strategy,
  demand,
  jobKey,
  key,
  stamp,
  weekday,
} from "./model";
export function candidates(d: Data, s: Slot) {
  const assigned = new Set(
    d.assignments
      .filter(
        (a) =>
          a.active &&
          a.brand === s.brand &&
          a.process === s.process &&
          a.from <= s.date &&
          a.to >= s.date,
      )
      .map((a) => a.employee),
  );
  return d.employees.filter(
    (e) => assigned.has(e.id) && e.active && e.skills.includes(s.process),
  );
}
export function reason(d: Data, e: Employee, s: Slot, work: Job[]): string {
  const w = weekday(s.date),
    t = stamp(s.date),
    week = t - 24 * ((w + 6) % 7);
  if (!e.weekdays.includes(w)) return "Fixed weekly off";
  const absence = d.absences.find(
    (a) => a.active && a.date === s.date && a.employee === e.id,
  );
  if (absence) return absence.kind;
  if (s.start < e.shiftStart || s.end > e.shiftEnd || s.start >= s.end)
    return "Incompatible shift";
  let daily = 0,
    weekly = 0;
  const days = new Set([s.date]);
  for (const j of work) {
    const u = stamp(j.date),
      h = j.end - j.start;
    if (j.date === s.date) {
      daily += h;
      if (s.start < j.end && j.start < s.end)
        return j.brand === s.brand
          ? "Overlapping responsibilities"
          : "Cross-brand overlap";
    } else if (
      Math.abs(t - u) <= 24 &&
      (t > u ? t + s.start - u - j.end : u + j.start - t - s.end) < 11
    )
      return "Required overnight rest";
    if (u >= week && u < week + 168) {
      weekly += h;
      days.add(j.date);
    }
  }
  if (days.size > 6) return "Weekly rest";
  if (daily + s.end - s.start > e.maxHours) return "Daily capacity";
  if (weekly + s.end - s.start > e.weeklyHours) return "Weekly hours";
  return "";
}
export function backups(d: Data, s: Slot, jobs: Job[]) {
  if (!demand(d, s.date.slice(0, 7)).some((slot) => key(slot) === key(s)))
    return [];
  return candidates(d, s).filter(
    (e) =>
      !reason(
        d,
        e,
        s,
        jobs.filter((j) => j.employee === e.id),
      ),
  );
}
export function generate(
  d: Data,
  month: string,
  strategy: Strategy = "Coverage first",
  previous: Job[] = [],
  only?: string[],
  boundary: Job[] = [],
) {
  const demandSlots = demand(d, month).filter(
    (s) => !only || only.includes(s.date),
  );
  const retained = previous.filter((j) => only && !only.includes(j.date)),
    jobs = [...retained],
    work = new Map<string, Job[]>();
  for (const e of d.employees)
    work.set(
      e.id,
      [...retained, ...boundary].filter((j) => j.employee === e.id),
    );
  const prev = new Set(previous.map(jobKey));
  const queue = demandSlots
    .map((s) => ({ s, pool: candidates(d, s) }))
    .sort(
      (a, b) =>
        a.s.date.localeCompare(b.s.date) ||
        a.pool.length - a.s.minimum - (b.pool.length - b.s.minimum) ||
        key(a.s).localeCompare(key(b.s)),
    );
  function add(e: Employee, s: Slot) {
    const j = { ...s, employee: e.id };
    jobs.push(j);
    work.get(e.id)!.push(j);
  }
  for (const { s, pool } of queue) {
    const score = (e: Employee) => {
      const list = work.get(e.id)!;
      // Penalize consuming another rest day for a worker who already has many working days.
      const workdayPenalty =
        strategy === "Fairness focused" && !list.some((j) => j.date === s.date)
          ? new Set(
              list
                .filter((j) => j.date.slice(0, 7) === month)
                .map((j) => j.date),
            ).size
          : 0;
      return (
        (e.preferredOff === weekday(s.date) ? -26 : 0) +
        (d.assignments.some(
          (a) =>
            a.active &&
            a.primary &&
            a.employee === e.id &&
            a.brand === s.brand &&
            a.process === s.process,
        )
          ? 18
          : 0) +
        (e.pod === d.brands.find((b) => b.id === s.brand)?.pod ? 3 : 0) -
        list.length * (strategy === "Fairness focused" ? 2 : 0.12) -
        workdayPenalty +
        (prev.has(jobKey({ ...s, employee: e.id }))
          ? strategy === "Minimum change"
            ? 100
            : 2
          : 0)
      );
    };
    for (let n = 0; n < s.minimum; n++) {
      const available = pool
        .filter((e) => !reason(d, e, s, work.get(e.id)!))
        .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
      if (available.length) {
        add(available[0], s);
        continue;
      }
      let repaired = false;
      for (const e of pool) {
        const list = work.get(e.id)!,
          overlap = list.filter(
            (j) =>
              j.date === s.date &&
              s.start < j.end &&
              j.start < s.end &&
              key(j) !== key(s),
          );
        if (
          overlap.length !== 1 ||
          reason(
            d,
            e,
            s,
            list.filter((j) => j !== overlap[0]),
          )
        )
          continue;
        const old = overlap[0],
          sub = candidates(d, old).find(
            (x) => x.id !== e.id && !reason(d, x, old, work.get(x.id)!),
          );
        if (!sub) continue;
        jobs.splice(jobs.indexOf(old), 1);
        list.splice(list.indexOf(old), 1);
        add(sub, old);
        add(e, s);
        repaired = true;
        break;
      }
      if (!repaired) break;
    }
  }
  return jobs.sort((a, b) => jobKey(a).localeCompare(jobKey(b)));
}
