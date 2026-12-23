import { Dialog } from "./ui/dialog";
import { Sheets } from "./Sheets";
import { useState } from "react";
import { State, Command, Actor, boundary, strategies } from "../lib/workspace";
import { generate, backups } from "../lib/engine";
import { validate } from "../lib/validate";
import { dates, jobKey, key } from "../lib/model";
import { Button } from "./ui/button";
type Props = {
  page: string;
  s: State;
  v: ReturnType<typeof validate>;
  run: (c: Command) => Promise<boolean>;
  actor: Actor;
  token: string;
};
export function Operations({ s, page, v, run, actor, token }: Props) {
  const [date, D] = useState(""),
    [severity, S] = useState("Critical"),
    [message, M] = useState(""),
    [repairing, setRepairing] = useState(false),
    [repair, setRepair] = useState<{
      date: string;
      before: number;
      revision: number;
    } | null>(null);
  const criticalOn = (day: string) =>
    v.conflicts.filter((c) => c.slot.date === day && c.severity === "Critical")
      .length;
  const d = s.data,
    brand = (id: string) => d.brands.find((x) => x.id === id)?.name,
    process = (id: string) => d.processes.find((x) => x.id === id)?.name,
    emp = (id: string) => d.employees.find((x) => x.id === id)?.name;
  const alternatives =
    page === "Roster Comparison"
      ? strategies.map((strategy) => {
          const jobs = generate(
              d,
              s.month,
              strategy,
              s.jobs,
              undefined,
              boundary(s),
            ),
            v = validate(d, s.month, jobs, boundary(s)),
            loads = d.employees
              .filter((e) => e.active)
              .map((e) =>
                jobs
                  .filter((j) => j.employee === e.id)
                  .reduce((a, j) => a + j.end - j.start, 0),
              ),
            old = new Set(s.jobs.map(jobKey)),
            next = new Set(jobs.map(jobKey));
          return {
            strategy,
            coverage: v.coverage,
            critical: v.conflicts.filter((c) => c.severity === "Critical")
              .length,
            hours: loads.reduce((a, b) => a + b, 0),
            spread: Math.max(...loads) - Math.min(...loads),
            changes:
              [...next].filter((k) => !old.has(k)).length +
              [...old].filter((k) => !next.has(k)).length,
          };
        })
      : [];
  async function download(format: string) {
    const XLSX = await import("xlsx"),
      rows = s.jobs.map((j) => ({
        Date: j.date,
        Employee: emp(j.employee),
        Brand: brand(j.brand),
        Process: process(j.process),
        Start: j.start,
        End: j.end,
        Hours: j.end - j.start,
      })),
      sheet = XLSX.utils.json_to_sheet(
        rows.map((r) =>
          Object.fromEntries(
            Object.entries(r).map(([k, v]) => [
              k,
              typeof v === "string" && /^[=+@\-\t\r]/.test(v) ? "'" + v : v,
            ]),
          ),
        ),
      ),
      book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Roster");
    XLSX.writeFile(book, "RosterWise-" + s.month + "." + format);
  }
  if (page === "Reports and Exports")
    return (
      <section className="card">
        <h2>Export monthly assignments</h2>
        <p>
          {s.jobs.length} duties · {s.month} · Asia/Kolkata
        </p>
        <div className="actions">
          <button onClick={() => download("csv")}>
            Download CSV for Google Sheets
          </button>
          <button onClick={() => download("xlsx")}>
            Download Excel workbook
          </button>
        </div>
        <Sheets state={s} />
        <p>
          In Google Sheets, choose File → Import → Upload and select the CSV.
        </p>
      </section>
    );
  if (page === "Roster Comparison")
    return (
      <div className="compare">
        {alternatives.map((a) => (
          <section key={a.strategy} className="card">
            <h2>{a.strategy}</h2>
            <p>{a.coverage.toFixed(1)}% coverage</p>
            <p>{a.critical} critical conflicts</p>
            <p>{a.hours} scheduled hours</p>
            <p>{a.spread}h workload range</p>
            <p>{a.changes} duties added or removed</p>
            <Button
              onClick={() => run({ type: "generate", strategy: a.strategy })}
            >
              Use alternative
            </Button>
          </section>
        ))}
      </div>
    );
  if (page === "Approvals")
    return (
      <section className="card">
        <h2>
          Version {s.revision} · {s.status}
        </h2>
        {d.pods
          .filter((p) => p.active)
          .map((p) => (
            <div className="item" key={p.id}>
              <span>
                {p.name} · {emp(p.lead)}
              </span>
              <button
                disabled={
                  s.reviews.includes(p.id) ||
                  actor.role !== "Pod Lead" ||
                  actor.employee !== p.lead
                }
                onClick={() => run({ type: "review", pod: p.id })}
              >
                {s.reviews.includes(p.id) ? "Reviewed" : "Review pod"}
              </button>
            </div>
          ))}
        <div className="actions">
          <button
            disabled={actor.role !== "Operations Manager"}
            onClick={() => run({ type: "approve" })}
          >
            Approve roster
          </button>
          <Button
            disabled={actor.role !== "Operations Manager"}
            variant="default"
            onClick={() => run({ type: "publish" })}
          >
            Publish roster
          </Button>
        </div>
      </section>
    );
  if (page === "Audit History" || page === "Notifications")
    return (
      <section className="card">
        <h2>
          {page === "Audit History" ? "Version history" : "Workspace activity"}
        </h2>
        {page === "Audit History" &&
          s.versions.map((x) => (
            <div className="item" key={x.number}>
              Draft v{x.number} · {x.month}
              <button
                onClick={() => run({ type: "restore", number: x.number })}
              >
                Restore version
              </button>
            </div>
          ))}
        {page === "Notifications" && (
          <p>
            {v.conflicts.filter((c) => c.severity === "Critical").length}{" "}
            critical conflicts require review.
          </p>
        )}
        {s.audit.map((x, i) => (
          <p key={i} className="item">
            {x}
          </p>
        ))}
      </section>
    );
  const matrix = page === "Coverage Matrix";
  return (
    <section className="card">
      <div className="sectionhead">
        <h2>{matrix ? "Daily coverage" : "Scheduling conflicts"}</h2>
        <div className="actions">
          <select
            aria-label="Date filter"
            value={date}
            onChange={(e) => D(e.target.value)}
          >
            <option value="">All dates</option>
            {dates(s.month).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {!matrix && (
            <select
              aria-label="Severity"
              value={severity}
              onChange={(e) => S(e.target.value)}
            >
              {["Critical", "Warning", "Information"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
        </div>
      </div>
      {!matrix && repair && repair.revision === s.revision && (
        <p role="status">
          Repaired {repair.date}. Critical conflicts: {repair.before} →{" "}
          {criticalOn(repair.date)}.
          {criticalOn(repair.date)
            ? " Review the remaining conflicts below."
            : " No critical conflicts remain on this date."}
        </p>
      )}
      <div className="scroll gridwrap">
        <table>
          <thead>
            <tr>
              {[
                "Date",
                "Brand / process",
                "Staffing",
                ...(matrix
                  ? ["Status"]
                  : ["Employee", "Root cause", "Resolution"]),
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix
              ? v.slots
                  .filter((x) => !date || x.date === date)
                  .map((x) => {
                    const n = v.counted.get(key(x))?.size ?? 0;
                    return (
                      <tr key={key(x)}>
                        <td>{x.date}</td>
                        <td>
                          {brand(x.brand)}
                          <small>{process(x.process)}</small>
                        </td>
                        <td>
                          {n} / {x.minimum}
                        </td>
                        <td>
                          <em className={n < x.minimum ? "warn" : "ok"}>
                            {n < x.minimum ? "Shortage" : "Covered"}
                          </em>
                        </td>
                      </tr>
                    );
                  })
              : v.conflicts
                  .filter(
                    (c) =>
                      (!date || c.slot.date === date) &&
                      c.severity === severity,
                  )
                  .map((c, i) => (
                    <tr key={i}>
                      <td>{c.slot.date}</td>
                      <td>
                        {brand(c.slot.brand)}
                        <small>{process(c.slot.process)}</small>
                      </td>
                      <td>
                        {c.actual} / {c.slot.minimum}
                      </td>
                      <td>{emp(c.employee) || "—"}</td>
                      <td>{c.cause}</td>
                      <td>
                        <button
                          onClick={async () => {
                            const eligible = backups(d, c.slot, [
                              ...s.jobs,
                              ...boundary(s),
                            ]);
                            let explanation = c.action;
                            if (token) {
                              const r = await fetch("/api/explain", {
                                method: "POST",
                                headers: {
                                  Authorization: "Bearer " + token,
                                  "Content-Type": "application/json",
                                },
                                body: JSON.stringify({
                                  index: v.conflicts.indexOf(c),
                                  revision: s.revision,
                                }),
                              });
                              if (r.ok)
                                explanation = (await r.json()).explanation;
                            }
                            M(
                              c.cause +
                                " · " +
                                explanation +
                                " Eligible backups: " +
                                (eligible.map((e) => e.name).join(", ") ||
                                  "None"),
                            );
                          }}
                        >
                          Explain
                        </button>{" "}
                        <button
                          disabled={repairing}
                          onClick={async () => {
                            const day = c.slot.date;
                            setRepairing(true);
                            try {
                              if (
                                await run({
                                  type: "generate",
                                  strategy: "Minimum change",
                                  dates: [day],
                                })
                              ) {
                                D(day);
                                S("Critical");
                                setRepair({
                                  date: day,
                                  before: criticalOn(day),
                                  revision: s.revision + 1,
                                });
                              }
                            } finally {
                              setRepairing(false);
                            }
                          }}
                        >
                          {repairing ? "Repairing…" : "Repair date"}
                        </button>
                      </td>
                    </tr>
                  ))}
          </tbody>
        </table>
      </div>
      {!matrix &&
        !v.conflicts.some(
          (c) => (!date || date === c.slot.date) && c.severity === severity,
        ) && <p>No matching conflicts.</p>}
      {message && (
        <Dialog label="Conflict explanation" onClose={() => M("")}>
          <h2>Conflict explanation</h2>
          <p>{message}</p>
          <button onClick={() => M("")}>Close</button>
        </Dialog>
      )}
    </section>
  );
}
