import { it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { initial } from "../lib/workspace";
it("migrates, seeds normalized rows, rejects stale writes and blocks anonymous access", async () => {
  const pg = new PGlite();
  try {
    await pg.exec(
      "create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);",
    );
    await pg.exec(
      readFileSync("supabase/migrations/001_workspace.sql", "utf8"),
    );
    const state = initial();
    await pg.query("select save_workspace($1,$2)", [0, JSON.stringify(state)]);
    expect(
      (await pg.query("select count(*)::int as n from duties")).rows,
    ).toEqual([{ n: state.jobs.length }]);
    expect(
      (await pg.query("select count(*)::int as n from employees")).rows,
    ).toEqual([{ n: 35 }]);
    await expect(
      pg.query("select save_workspace($1,$2)", [0, JSON.stringify(state)]),
    ).rejects.toThrow(/Stale/);
    const second = { ...state, revision: 2, reviews: ["t0"] };
    await pg.query("select save_workspace($1,$2)", [1, JSON.stringify(second)]);
    expect((await pg.query("select lead from pod_reviews")).rows).toEqual([
      { lead: "e0" },
    ]);
    const invalid = structuredClone(second);
    invalid.revision = 3;
    invalid.data.brands[0].pod = "missing";
    await expect(
      pg.query("select save_workspace($1,$2)", [2, JSON.stringify(invalid)]),
    ).rejects.toThrow();
    expect(
      (await pg.query("select max(revision) as revision from audit_events"))
        .rows,
    ).toEqual([{ revision: 2 }]);
    await pg.exec("set role anon");
    await expect(pg.query("select * from employees")).rejects.toThrow(
      /permission denied/,
    );
    await expect(pg.query("select save_workspace(0,null)")).rejects.toThrow(
      /permission denied/,
    );
  } finally {
    await pg.close();
  }
}, 60000);
