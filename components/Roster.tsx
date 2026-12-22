import { Dialog } from "./ui/dialog";
import { useMemo, useState } from "react";
import { Command, State, boundary } from "../lib/workspace";
import { dates, jobKey, key } from "../lib/model";
import { validate } from "../lib/validate";
import { Button } from "./ui/button";
export function Roster({
  s,
  run,
  v,
  readOnly = false,
}: {
  readOnly?: boolean;
  s: State;
  run: (c: Command) => Promise<boolean>;
  v: ReturnType<typeof validate>;
}) {
  const [view, V] = useState("Company"),
    [filter, F] = useState(""),
    [cell, C] = useState<{ employee: string; date: string } | null>(null),
    [keep, K] = useState<string[]>([]),
    [add, A] = useState("");
  const d = s.data,
    days = dates(s.month),
    options =
      view === "Pod"
        ? d.pods
        : view === "Employee"
          ? d.employees
          : view === "Brand"
            ? d.brands
            : d.processes;
  const matches = (j: { brand: string; process: string; employee: string }) =>
    !filter ||
    (view === "Pod"
      ? d.employees.find((e) => e.id === j.employee)?.pod
      : view === "Employee"
        ? j.employee
        : view === "Brand"
          ? j.brand
          : j.process) === filter;
  const assigned = cell
      ? s.jobs.filter(
          (j) => j.date === cell.date && j.employee === cell.employee,
        )
      : [],
    slot = v.slots.find((x) => key(x) === add);
  const preview = useMemo(
    () =>
      cell
        ? validate(
            d,
            s.month,
            [
              ...s.jobs.filter(
                (j) =>
                  j.date !== cell.date ||
                  j.employee !== cell.employee ||
                  keep.includes(jobKey(j)),
              ),
              ...(slot ? [{ ...slot, ...cell }] : []),
            ],
            boundary(s),
          )
        : null,
    [s, d, cell, keep, slot],
  );
  const blocked = preview?.conflicts.find(
    (c) =>
      c.severity === "Critical" &&
      c.slot.date === cell?.date &&
      c.employee === cell?.employee,
  );
  return (
    <section className="card">
      <div className="sectionhead">
        <h2>Employee schedule</h2>
        {!readOnly && <em className="ok">{v.coverage.toFixed(1)}% covered</em>}
      </div>
      <div className="actions tabs">
        {["Company", "Pod", "Brand", "Process", "Employee"].map((x) => (
          <button
            key={x}
            aria-pressed={view === x}
            onClick={() => {
              V(x);
              F("");
            }}
          >
            {x}
          </button>
        ))}
        {view !== "Company" && (
          <select
            aria-label="Filter roster"
            value={filter}
            onChange={(e) => F(e.target.value)}
          >
            <option value="">All</option>
            {options.map((o) => (
              <option value={o.id} key={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="scroll gridwrap">
        <table className="roster">
          <thead>
            <tr>
              <th>Employee</th>
              {days.map((d) => (
                <th key={d}>{d.slice(-2)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.employees
              .filter(
                (e) =>
                  e.active &&
                  (!filter ||
                    (view === "Pod"
                      ? e.pod === filter
                      : view === "Employee"
                        ? e.id === filter
                        : d.assignments.some(
                            (a) =>
                              a.active &&
                              a.employee === e.id &&
                              (view === "Brand" ? a.brand : a.process) ===
                                filter,
                          ))),
              )
              .map((e) => (
                <tr key={e.id}>
                  <th>{e.name}</th>
                  {days.map((date) => {
                    const all = s.jobs.filter(
                        (j) => j.date === date && j.employee === e.id,
                      ),
                      jobs = all.filter(matches),
                      absence = d.absences.find(
                        (a) =>
                          a.active && a.employee === e.id && a.date === date,
                      ),
                      bad =
                        !readOnly &&
                        v.conflicts.some(
                          (c) =>
                            c.severity === "Critical" &&
                            c.slot.date === date &&
                            (c.employee === e.id ||
                              jobs.some((j) => key(j) === key(c.slot))),
                        );
                    return (
                      <td key={date}>
                        <button
                          disabled={readOnly}
                          aria-label={e.name + " " + date}
                          className={
                            bad
                              ? "bad"
                              : absence
                                ? "away"
                                : jobs.length
                                  ? "on"
                                  : ""
                          }
                          onClick={() => {
                            C({ employee: e.id, date });
                            K(all.map(jobKey));
                            A("");
                          }}
                        >
                          {bad
                            ? "!"
                            : absence
                              ? "L"
                              : jobs.length
                                ? jobs.reduce(
                                    (a, j) => a + j.end - j.start,
                                    0,
                                  ) + "h"
                                : "–"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <small>
        Hours indicate assigned duty. L = absence · ! = conflict · – = off
      </small>
      {cell && (
        <Dialog label="Edit duty" onClose={() => C(null)}>
          <h2>Edit duty</h2>
          <p>
            {d.employees.find((e) => e.id === cell.employee)?.name} ·{" "}
            {cell.date}
          </p>
          {assigned.map((j, i) => (
            <label key={i}>
              <input
                type="checkbox"
                checked={keep.includes(jobKey(j))}
                onChange={(e) =>
                  K(
                    e.target.checked
                      ? [...keep, jobKey(j)]
                      : keep.filter((k) => k !== jobKey(j)),
                  )
                }
              />
              {d.brands.find((b) => b.id === j.brand)?.name} · {j.start}:00–
              {j.end}:00
            </label>
          ))}
          <label>
            Add a duty
            <select value={add} onChange={(e) => A(e.target.value)}>
              <option value="">No additional duty</option>
              {v.slots
                .filter((x) => x.date === cell.date)
                .map((x) => (
                  <option key={key(x)} value={key(x)}>
                    {d.brands.find((b) => b.id === x.brand)?.name} ·{" "}
                    {d.processes.find((p) => p.id === x.process)?.name} ·{" "}
                    {x.start}:00
                  </option>
                ))}
            </select>
          </label>
          {preview && (
            <p>
              Impact preview · {v.covered} → {preview.covered} filled positions
              ·{" "}
              {
                preview.conflicts.filter((c) => c.severity === "Critical")
                  .length
              }{" "}
              critical conflicts
            </p>
          )}
          <div className="actions">
            {blocked && <p role="alert">{blocked.cause}</p>}
            <button onClick={() => C(null)}>Cancel</button>
            <Button
              variant="default"
              disabled={!!blocked}
              onClick={async () => {
                if (
                  await run({
                    type: "edit",
                    ...cell,
                    remove: assigned
                      .map(jobKey)
                      .filter((k) => !keep.includes(k)),
                    add: slot ? [slot] : [],
                  })
                )
                  C(null);
              }}
            >
              Apply edit
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
