# Architecture

```mermaid
flowchart LR
  UI[Next.js client workspace] --> Cmd[Validated command and role check]
  Cmd --> Engine[Calendar expansion and allocation]
  Engine --> Val[Independent roster validation]
  Cmd --> IDB[Browser IndexedDB demo]
  UI --> API[Next.js route handlers]
  API --> Auth[Supabase Auth and membership]
  API --> Cmd
  API --> DB[PostgreSQL transaction with version check]
  API --> AI[Optional Gemini action selector]
```

Demo and authenticated commands use the same transition function. The UI derives staffing metrics from the validator. Each authenticated request verifies a bearer token through Supabase Auth, reads membership on the server and filters returned data. The service role is confined to server handlers and the seed command. Supabase clients cannot query workforce tables directly. The team workspace is single-tenant.

A successful transaction updates the versioned JSON working state and relational reporting tables together. The draft revision acts as a compare-and-swap token. Saving a stale revision returns a conflict and the client prompts a reload. The last five editable snapshots support restoration as a new draft.
