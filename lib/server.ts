import { createClient } from "@supabase/supabase-js";
import { Actor, State } from "./workspace";
export async function context(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Error("Team mode requires Supabase configuration");
  const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw Error("Authentication required");
  const {
    data: { user },
    error,
  } = await client.auth.getUser(token);
  if (error || !user) throw Error("Invalid session");
  const { data: profile } = await client
    .from("profiles")
    .select("role,employee_id")
    .eq("user_id", user.id)
    .single();
  if (!profile) throw Error("Workspace membership required");
  const { data: row, error: read } = await client
    .from("workspace")
    .select("state")
    .eq("id", 1)
    .single();
  if (read || !row)
    throw Error("Initialize the workspace with the seed command");
  return {
    client,
    actor: { role: profile.role, employee: profile.employee_id } as Actor,
    state: row.state as State,
  };
}
export function visible(state: State, actor: Actor): State {
  if (actor.role === "Operations Manager") return state;
  const s = structuredClone(state),
    pods = s.data.pods
      .filter((p) => p.lead === actor.employee)
      .map((p) => p.id);
  const employees = s.data.employees
    .filter((e) =>
      actor.role === "Pod Lead"
        ? pods.includes(e.pod)
        : e.id === actor.employee,
    )
    .map((e) => e.id);
  s.data.employees = s.data.employees.filter((e) => employees.includes(e.id));
  s.data.absences = s.data.absences.filter((a) =>
    employees.includes(a.employee),
  );
  s.data.assignments = s.data.assignments.filter((a) =>
    employees.includes(a.employee),
  );
  const brands = new Set(s.data.assignments.map((a) => a.brand));
  s.data.brands = s.data.brands.filter((b) => brands.has(b.id));
  s.data.rules = s.data.rules.filter((r) => brands.has(r.brand));
  s.data.overrides = s.data.overrides.filter((r) => brands.has(r.brand));
  s.data.pods = s.data.pods.filter((p) =>
    s.data.employees.some((e) => e.pod === p.id),
  );
  s.jobs = s.jobs.filter((j) => employees.includes(j.employee));
  s.versions = [];
  s.audit = [];
  s.months = Object.fromEntries(
    Object.entries(s.months).map(([m, j]) => [
      m,
      j.filter((x) => employees.includes(x.employee)),
    ]),
  );
  return s;
}
