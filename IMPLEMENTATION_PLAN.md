# Implementation sequence

1. Establish date, interval, skill, calendar and demand models. Seed representative single-resource and shared brand assignments.
2. Implement deterministic allocation, hard-constraint filtering, local repair and independent validation. Exercise zero-coverage and boundary cases.
3. Wire master-data commands, five roster perspectives, comparison, manual editing and approvals to the same state transition layer.
4. Add browser persistence, authenticated server routes, relational schema, atomic versioned writes and optional external integrations.
5. Verify the scheduler with Vitest, exercise migration and RLS in embedded PostgreSQL, run Playwright against a production server, and measure doubled scale. Record observed outcomes in TEST_REPORT.md.
