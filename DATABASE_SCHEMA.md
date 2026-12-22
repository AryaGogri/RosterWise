# Database schema

```mermaid
erDiagram
  PODS ||--o{ EMPLOYEES : contains
  EMPLOYEES ||--o{ PODS : leads
  PODS ||--o{ BRANDS : manages
  EMPLOYEES ||--o{ QUALIFICATIONS : holds
  PROCESSES ||--o{ QUALIFICATIONS : requires
  EMPLOYEES ||--o{ ASSIGNMENTS : serves
  BRANDS ||--o{ ASSIGNMENTS : authorizes
  PROCESSES ||--o{ ASSIGNMENTS : scopes
  BRANDS ||--o{ RULES : demands
  PROCESSES ||--o{ RULES : staffs
  BRANDS ||--o{ OVERRIDES : observes
  EMPLOYEES ||--o{ ABSENCES : records
  EMPLOYEES ||--o{ DUTIES : works
  BRANDS ||--o{ DUTIES : receives
  PROCESSES ||--o{ DUTIES : covers
  EMPLOYEES ||--o{ PROFILES : identifies
  ROSTER_VERSIONS ||--o{ POD_REVIEWS : receives
  PODS ||--o{ POD_REVIEWS : reviews
  ROSTER_VERSIONS ||--|| AUDIT_EVENTS : records
```

Holidays apply according to each brand's holiday policy. Qualification and duty composite keys prevent duplicate records. Assignment and absence indexes support qualification and date lookups. Deferred foreign keys allow pods and their leads to be seeded in one transaction. Workspace state includes active month, month carryover, approvals, retained revisions and audit events. Each transaction also appends revision metadata and an audit event to relational history and synchronizes the active pod reviews. Reporting tables represent the current working revision. Direct reads and writes are denied for anonymous and authenticated clients. Trusted service-side commands take an advisory lock before checking the expected revision.
