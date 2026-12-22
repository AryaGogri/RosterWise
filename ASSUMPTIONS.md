# Operational assumptions and limits

- All duties use local whole-hour intervals within one Asia/Kolkata calendar day. Adjacent intervals can share an employee. Overnight shifts and split intervals spanning midnight require a model extension.
- A Monday–Sunday week permits six working days, subject to an employee's weekly hours cap. Overnight rest is eleven hours. Availability records represent approved absences. Preference misses are allowed and visible.
- Only retained neighboring months provide boundary history. The first generated month assumes no outside assignments. Changing a month switches the shared working draft. Recheck adjacent months after boundary changes.
- Seeds are fictional. Holidays demonstrate client policy, not an official Indian holiday feed. The initial month is June 2026 for reproducibility.
- Each brand has its own primary staffing and explicit backups. Archiving keeps identifiers available for historical references. Review dependent active records when reorganizing a pod.
- The user interface retains five editable snapshots and 150 recent audit events. Team mode also appends revision metadata and audit events to PostgreSQL. Long-term archival of full published schedules would require a separate retention policy.
- The demo is private to a browser origin. Clearing site storage clears demo state. Team mode shares one workspace. An unresolved shortage is a concrete gap in the generated schedule, not a mathematical proof of global infeasibility.
