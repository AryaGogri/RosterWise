# RosterWise

A monthly scheduling workspace for D2C operations, built for the Datastraw Technologies internship assessment by Arya Gogri. The June 2026 demo opens without credentials and persists edits in the browser.

## Run locally

## Live demo

[Open RosterWise](https://roster-wise.vercel.app/)

No login required. To try a staffing disruption, go to **Settings → Load demo scenario → No eligible backup**. In **Conflict Center**, click **Explain** to see why a shift is uncovered, then try **Repair date**. The app blocks publishing while critical conflicts remain.

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev`. Open http://localhost:3000. For a production build, run `npm run build` and `npm start`. The demo needs no environment variables. Team mode uses a Supabase project. See [deployment](DEPLOYMENT.md) and the [five-minute walkthrough](DEMO_GUIDE.md).

## Assessment questions

1. **How are people and operations modeled?** Employees belong to pods and have process qualifications. Brands own operating calendars and reference pods. A dated assignment joins one employee, brand and process, with primary or backup responsibility. Staffing rules define the interval and headcount to cover. The seed contains 35 employees, including five pod leads, 25 brands and six processes.
2. **How is a roster generated and checked?** The engine expands calendars into dated demand, prioritizes scarce slots within each day, filters candidates and scores eligible employees. A bounded swap can release a qualified person. A separate validator replays duties, counts distinct eligible employees per slot and reports any shortfall. Coverage is filled required positions divided by required positions.
3. **How do single- and multi-resource brands differ?** Twenty brands have one primary employee for both of their processes. Five brands each have three primaries and need two concurrent people on their morning process. Backup assignments are explicit. The same capacity and overlap checks apply to every employee.
4. **What happens if a sole primary takes leave?** Recording leave immediately changes validation of existing duties. Conflict Center identifies invalid assignments and missing staffing. Repairing the affected date retries the allocation using eligible cross-trained backups. An uncovered slot stays visible if nobody can cover it.
5. **How are conflicting requirements handled?** Availability, qualifications, assignment dates, rest, capacity and shift limits gate every allocation. Preferences affect ranking only. The validator excludes invalid duties from coverage. Critical issues block approval and publication. An unsuccessful heuristic search does not prove a global solution is impossible.
6. **What is automated and what needs a person?** Demand expansion, allocation, validation, comparisons and backup filtering are automatic. Managers control calendars, qualifications, requirements and edits because those describe operational commitments. Pod leads review their pods and the manager approves and publishes the current revision.
7. **What changes at twice the scale?** The benchmark doubles employees and brands together and measures generation and validation separately. The engine still operates in memory. For sustained multi-user use, index candidates by brand/process, run planning in a worker, paginate large tables and replace full-state writes with per-month deltas. See [measured results](TEST_REPORT.md).
8. **What would another week improve?** Add multi-month optimization and overnight shifts, make version history immutable and durable beyond the current retention window, and validate access, restore and OAuth flows against a staging Supabase project and Google tenant.

## Project map

- `lib/model.ts`, `engine.ts` and `validate.ts` define demand, allocation and validation.
- `lib/workspace.ts` implements commands, scenarios, revisions and approval transitions.
- `components/` implements the dashboard, five roster perspectives, master data forms, conflict inspection and exports.
- `app/api/` verifies Supabase sessions and authorizes commands. `supabase/` contains the migration and seed.
- [Approach](APPROACH.md) · [Architecture](ARCHITECTURE.md) · [Database](DATABASE_SCHEMA.md) · [Scheduling](SCHEDULING_ENGINE.md) · [Assumptions](ASSUMPTIONS.md) · [User guide](USER_GUIDE.md) · [Tests](TEST_REPORT.md).

[GitHub repository](https://github.com/AryaGogri/RosterWise) · [Arya Gogri on LinkedIn](https://www.linkedin.com/in/aryagogri/)
