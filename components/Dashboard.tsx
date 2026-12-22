"use client";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
} from "recharts";
import {
  ShieldCheck,
  Users,
  TriangleAlert,
  Clock3,
  ArrowUpRight,
  Activity,
} from "lucide-react";
import { State } from "../lib/workspace";
import { validate } from "../lib/validate";
import { dates } from "../lib/model";
export const colors = ["#7654d8", "#a992e8", "#c9baf0", "#9bbcc1", "#e9b779"];
export function Dashboard({
  s,
  v,
  go,
}: {
  s: State;
  v: ReturnType<typeof validate>;
  go: (p: string) => void;
}) {
  const critical = v.conflicts.filter((c) => c.severity === "Critical"),
    days = dates(s.month),
    chart = days.map((d) => ({
      day: +d.slice(-2),
      Required: v.slots
        .filter((x) => x.date === d)
        .reduce((a, x) => a + x.minimum, 0),
      Covered: [...v.counted]
        .filter(([k]) => k.startsWith(d))
        .reduce((a, [, x]) => a + x.size, 0),
    }));
  const pods = s.data.pods
      .filter((p) => p.active)
      .map((p, i) => ({
        name: p.name,
        value: s.jobs
          .filter(
            (j) =>
              s.data.employees.find((e) => e.id === j.employee)?.pod === p.id,
          )
          .reduce((a, j) => a + j.end - j.start, 0),
        fill: colors[i % 5],
      })),
    hours = pods.reduce((a, p) => a + p.value, 0);
  const items = [
    {
      label: "Roster coverage",
      value: v.coverage.toFixed(1) + "%",
      sub: v.covered + " of " + v.required + " positions filled",
      icon: ShieldCheck,
      tone: "green",
    },
    {
      label: "Active employees",
      value: s.data.employees.filter((e) => e.active).length,
      sub:
        s.data.employees.filter(
          (e) =>
            e.active &&
            e.weekdays.includes(new Date(days[0] + "T00:00:00Z").getUTCDay()) &&
            !s.data.absences.some(
              (a) => a.active && a.employee === e.id && a.date === days[0],
            ),
        ).length +
        " available on " +
        days[0].slice(5),
      icon: Users,
      tone: "purple",
    },
    {
      label: "Critical conflicts",
      value: critical.length,
      sub: "Require scheduling review",
      icon: TriangleAlert,
      tone: "orange",
    },
    {
      label: "Scheduled hours",
      value: hours.toLocaleString(),
      sub: "Total allocated this month",
      icon: Clock3,
      tone: "blue",
    },
  ];
  return (
    <>
      <div className="metrics">
        {items.map((m) => (
          <article className="card metric" key={m.label}>
            <span className={"tile " + m.tone}>
              <m.icon size={19} />
            </span>
            <span className="metriclabel">{m.label}</span>
            <strong>{m.value}</strong>
            <small>{m.sub}</small>
          </article>
        ))}
      </div>
      <div className="charts">
        <section className="card">
          <div className="sectionhead">
            <div>
              <h2>Coverage trend</h2>
              <small>Daily staffing demand and filled positions</small>
            </div>
            <Activity size={18} />
          </div>
          <div className="legend">
            <i />
            Covered <i className="graydot" />
            Required
          </div>
          <div className="plot">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chart}
                margin={{ left: -22, right: 10, top: 10, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#9167df" stopOpacity=".35" />
                    <stop offset="1" stopColor="#9167df" stopOpacity=".02" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="3 4"
                  stroke="#dedce5"
                />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  interval={4}
                />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="Required"
                  stroke="#aaa6b6"
                  strokeDasharray="4 3"
                  fill="none"
                />
                <Area
                  type="monotone"
                  dataKey="Covered"
                  stroke="#8056ce"
                  strokeWidth={2.5}
                  fill="url(#wash)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card">
          <h2>Pod workload</h2>
          <small>Share of scheduled hours</small>
          <div className="ring">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pods}
                  dataKey="value"
                  innerRadius="68%"
                  outerRadius="96%"
                  paddingAngle={2}
                  startAngle={90}
                  endAngle={-270}
                />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div>
              <b>{pods.length}</b>
              <small>active pods</small>
            </div>
          </div>
          <div className="podlegend">
            {pods.map((p) => (
              <span key={p.name}>
                <i style={{ background: p.fill }} />
                {p.name}
                <b>{Math.round((100 * p.value) / (hours || 1))}%</b>
              </span>
            ))}
          </div>
        </section>
      </div>
      <section className="card">
        <div className="sectionhead">
          <div>
            <h2>Coverage by pod</h2>
            <small>Staffing performance across operations</small>
          </div>
          <button onClick={() => go("Coverage Matrix")}>
            View matrix <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Operational pod</th>
                <th>Pod lead</th>
                <th>Brands</th>
                <th>Coverage</th>
                <th>Staffing status</th>
              </tr>
            </thead>
            <tbody>
              {s.data.pods
                .filter((p) => p.active)
                .map((p, i) => {
                  const brands = s.data.brands.filter(
                      (b) => b.pod === p.id && b.active,
                    ),
                    v2 = v.slots.filter((x) =>
                      brands.some((b) => b.id === x.brand),
                    ),
                    need = v2.reduce((a, x) => a + x.minimum, 0),
                    gap = critical
                      .filter(
                        (c) =>
                          brands.some((b) => b.id === c.slot.brand) &&
                          !c.employee,
                      )
                      .reduce((a, c) => a + c.slot.minimum - c.actual, 0),
                    pct = Math.round(100 * (1 - gap / (need || 1)));
                  return (
                    <tr key={p.id}>
                      <td>
                        <i style={{ background: colors[i % 5] }} />
                        {p.name}
                      </td>
                      <td>
                        {s.data.employees.find((e) => e.id === p.lead)?.name}
                      </td>
                      <td>{brands.length}</td>
                      <td>
                        <progress value={pct} max={100} /> {pct}%
                      </td>
                      <td>
                        <em className={gap ? "warn" : "ok"}>
                          {gap ? "Needs review" : "Covered"}
                        </em>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
