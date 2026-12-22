# Verification report

The checks use the checked-out application, its npm lockfile and Node.js 24.22.3 on the cloud machine. Fixtures use June 2026 civil dates in Asia/Kolkata. The Playwright configuration runs Chromium against the production Next.js server on port 3100.

## Scheduling and database

`npm test` passed all 28 Vitest cases in three files. Coverage includes calendar overrides, leap years, distinct staffing, shifts, weekly and overnight rest, leave, comp-off, eligibility, preference handling, editing, restoration, scoped reads, review gates, publication, date repair and seeded disruptions. The normal month achieves full coverage and can pass the complete approval workflow. The no-backup scenario retains a critical shortage after repair.

The migration test runs real PostgreSQL semantics using PGlite with local stand-ins for Supabase roles and auth.users. It applies the migration, seeds 35 employees, verifies duties, saves a second revision with a pod review, checks stale-write rejection, checks rollback on an invalid foreign key, and exercises denial of anonymous reads and RPC execution.

During development a concurrent build and parallel Vitest run exceeded runner timeouts. The suite runs test files with one worker. The final run preserved the assertions and passed.

## Reproduce

~~~sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run benchmark
~~~

Alternatively use `CHROMIUM_PATH=/usr/bin/chromium npm run e2e` with a compatible installed Chromium. Run the benchmark on the target machine when planning capacity. It measures one cold in-process allocation followed by validation per dataset. The doubled dataset duplicates all related entities with distinct IDs and retains the same constraints.

## External verification boundary

Hosted Supabase login, Vercel deployment, Gemini requests and Google OAuth/Sheets writes require external projects and credentials. The automated results cover local demo flows, role enforcement in application code and embedded PostgreSQL, without exercising those live integrations.

## Benchmark

Measured by `npm run benchmark` on Node.js 24.22.3, using the coverage-first strategy. The final sample was taken on a shared machine while the production build was running. Times are wall-clock measurements of the engine and validator, excluding rendering, persistence and network I/O.

| Employees | Brands | Required positions | Covered | Generation | Validation |
|---:|---:|---:|---:|---:|---:|
| 35 | 25 | 1,430 | 1,430 | 1,274 ms | 239 ms |
| 70 | 50 | 2,860 | 2,860 | 1,716 ms | 546 ms |

## Production and browser checks

Lint, TypeScript checking and the optimized Next.js production build passed. All four Playwright tests passed against that build in 45.7 seconds. They exercised the dashboard, all five roster views, edit previews, persistence after reload, shortage inspection, mobile navigation, master-data creation, Excel download, publication restrictions and unauthenticated API rejection.
