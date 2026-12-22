import { Dialog } from "./ui/dialog";
import { useState } from "react";
import { Data, Kind } from "../lib/model";
import { Command } from "../lib/workspace";
import { Button } from "./ui/button";
export const sections: Record<string, Kind> = {
  Employees: "employees",
  Brands: "brands",
  Processes: "processes",
  Pods: "pods",
  "Resource Assignments": "assignments",
  "Leaves and Availability": "absences",
  "Holiday Calendar": "holidays",
  "Scheduling Rules": "rules",
  "Calendar Overrides": "overrides",
};
export function Masters({
  d,
  kind,
  run,
  month,
}: {
  d: Data;
  kind: Kind;
  run: (c: Command) => Promise<boolean>;
  month: string;
}) {
  const [query, Q] = useState(""),
    [draft, D] = useState<Record<string, unknown> | null>(null),
    [err, E] = useState("");
  const rows = d[kind] as unknown as Record<string, unknown>[];
  const template = {
    employees: {
      name: "",
      pod: d.pods[0]?.id,
      skills: [],
      weekdays: [1, 2, 3, 4, 5, 6],
      preferredOff: 0,
      maxHours: 8,
      weeklyHours: 48,
      shiftStart: 8,
      shiftEnd: 20,
    },
    brands: {
      name: "",
      pod: d.pods[0]?.id,
      weekdays: [1, 2, 3, 4, 5, 6],
      holidaysOff: true,
    },
    pods: { name: "", lead: d.employees[0]?.id },
    processes: { name: "" },
    holidays: { name: "", date: month + "-01" },
    rules: {
      brand: d.brands[0]?.id,
      process: d.processes[0]?.id,
      start: 9,
      end: 12,
      minimum: 1,
      date: "",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
    },
    absences: {
      employee: d.employees[0]?.id,
      date: month + "-01",
      kind: "Leave",
    },
    overrides: { brand: d.brands[0]?.id, date: month + "-01", open: true },
    assignments: {
      employee: d.employees[0]?.id,
      brand: d.brands[0]?.id,
      process: d.processes[0]?.id,
      primary: false,
      from: month + "-01",
      to: "2099-12-31",
    },
  }[kind];
  const refs: Record<string, { id: string; name: string }[]> = {
    employee: d.employees,
    lead: d.employees,
    pod: d.pods,
    brand: d.brands,
    process: d.processes,
  };
  const display = (k: string, v: unknown) =>
    refs[k]?.find((r) => r.id === v)?.name ??
    (Array.isArray(v)
      ? v
          .map((i) =>
            k === "skills"
              ? d.processes.find((p) => p.id === i)?.name
              : k === "weekdays"
                ? ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][i]
                : i,
          )
          .join(", ")
      : typeof v === "boolean"
        ? v
          ? "Yes"
          : "No"
        : String(v));
  const keys = Object.keys(template);
  return (
    <section className="card">
      <div className="sectionhead">
        <input
          aria-label="Search records"
          placeholder="Search records…"
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
        <Button
          variant="default"
          onClick={() =>
            D({ ...template, id: crypto.randomUUID(), active: true })
          }
        >
          Add record
        </Button>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {keys.slice(0, 5).map((k) => (
                <th key={k}>{k}</th>
              ))}
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((r) =>
                keys
                  .map((k) => display(k, r[k]))
                  .join(" ")
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((r) => (
                <tr key={String(r.id)}>
                  {keys.slice(0, 5).map((k) => (
                    <td key={k}>{display(k, r[k])}</td>
                  ))}
                  <td>{r.active ? "Active" : "Archived"}</td>
                  <td>
                    <button onClick={() => D({ ...r })}>Edit</button>{" "}
                    <button
                      onClick={() =>
                        run({
                          type: "record",
                          kind,
                          row: { ...r, active: !r.active },
                        })
                      }
                    >
                      {r.active ? "Archive" : "Restore"}
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {draft && (
        <Dialog label="Record editor" onClose={() => D(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (await run({ type: "record", kind, row: draft })) D(null);
              } catch (ex) {
                E(String(ex));
              }
            }}
          >
            <h2>Record details</h2>
            {keys.map((k) => {
              const v = draft[k],
                set = (value: unknown) => D({ ...draft, [k]: value });
              return (
                <label key={k}>
                  {k}
                  {refs[k] ? (
                    <select
                      value={String(v)}
                      onChange={(e) => set(e.target.value)}
                    >
                      {refs[k].map((x) => (
                        <option value={x.id} key={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  ) : Array.isArray(v) ? (
                    <select
                      multiple
                      value={v.map(String)}
                      onChange={(e) =>
                        set(
                          [...e.target.selectedOptions].map((x) =>
                            k === "weekdays" ? +x.value : x.value,
                          ),
                        )
                      }
                    >
                      {(k === "weekdays"
                        ? [
                            "Sunday",
                            "Monday",
                            "Tuesday",
                            "Wednesday",
                            "Thursday",
                            "Friday",
                            "Saturday",
                          ].map((name, i) => ({ id: String(i), name }))
                        : d.processes
                      ).map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  ) : typeof v === "boolean" ? (
                    <input
                      type="checkbox"
                      checked={v}
                      onChange={(e) => set(e.target.checked)}
                    />
                  ) : k === "kind" ? (
                    <select
                      value={String(v)}
                      onChange={(e) => set(e.target.value)}
                    >
                      {["Leave", "Comp-off", "Unavailable"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={
                        typeof v === "number"
                          ? "number"
                          : ["from", "to", "date"].includes(k)
                            ? "date"
                            : "text"
                      }
                      value={String(v ?? "")}
                      onChange={(e) =>
                        set(
                          typeof v === "number"
                            ? +e.target.value
                            : e.target.value,
                        )
                      }
                    />
                  )}
                </label>
              );
            })}
            <p>{err}</p>
            <div className="actions">
              <button type="button" onClick={() => D(null)}>
                Cancel
              </button>
              <Button variant="default">Save record</Button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
