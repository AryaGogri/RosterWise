import { seed } from "../lib/seed";
import { generate } from "../lib/engine";
import { validate } from "../lib/validate";
const baseline = seed();
for (const copies of [1, 2]) {
  const d = structuredClone(baseline);
  if (copies === 2) {
    for (const k of Object.keys(baseline) as (keyof typeof d)[]) {
      const extra = baseline[k].map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([field, v]) => [
            field,
            typeof v === "string" &&
            ["id", "employee", "brand", "process", "lead", "pod"].includes(
              field,
            )
              ? "copy-" + v
              : field === "skills"
                ? (v as string[]).map((x) => "copy-" + x)
                : v,
          ]),
        ),
      );
      (d[k] as unknown[]).push(...extra);
    }
  }
  const t = performance.now(),
    jobs = generate(d, "2026-06"),
    u = performance.now(),
    v = validate(d, "2026-06", jobs),
    end = performance.now();
  console.log(
    JSON.stringify({
      employees: d.employees.length,
      brands: d.brands.length,
      generateMs: Math.round(u - t),
      validateMs: Math.round(end - u),
      duties: jobs.length,
      covered: v.covered,
      required: v.required,
    }),
  );
}
