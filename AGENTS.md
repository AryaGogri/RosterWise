# Working on RosterWise

Use the existing checkout. Run npm ci on Node 24. Keep lib independent of React and provider SDKs except lib/server.ts. Update hard constraints in eligibility and validate behavior against generated and manually edited rosters. Exercise both demo commands and authenticated authorization when adding writes.

Before submission run npm run lint, npm run typecheck, npm test, npm run build, npm run e2e and npm run benchmark. Use CHROMIUM_PATH for an installed Chromium binary, or install the Playwright Chromium browser. Keep secrets outside source control. Do not publish or deploy without explicit authorization.
