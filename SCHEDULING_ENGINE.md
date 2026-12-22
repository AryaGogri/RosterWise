# Scheduling engine

1. Iterate civil dates as UTC date keys representing local Indian calendar days. Date-only calculations avoid browser timezone shifts. Brand overrides take precedence over weekday and holiday policy. A dated staffing rule overrides the recurring requirement for the same brand, process and interval.
2. Sort each day's slots by qualified candidate pool minus required headcount. Intersect active employees, skills and dated resource assignments. Reject absence, fixed off, incompatible interval, overlap, short overnight rest, excessive hours and seven-day weeks.
3. Score remaining candidates by preferred off, primary assignment, same pod, accumulated work and retention of an existing duty. Fairness increases the workload penalty and penalizes consuming an additional off day for an employee with many scheduled days. Minimum-change increases the retention bonus. Employee IDs break ties.
4. If a seat remains open, try moving one overlapping duty to an eligible replacement. Recheck eligibility on both sides. If no single swap works, report the residual gap. The greedy algorithm has no global optimality guarantee.
5. Validation replays the resulting duties against current rules, independently of generation. Each employee contributes at most once to a given slot. Overstaffing is informational, preference misses are warnings, invalid duties and understaffing are critical. Each entry has date, employee when applicable, brand, process and staffing counts.
6. Date repair retains other days, includes neighboring saved months when evaluating rest, then validates the whole active month. Prospective manual edits use the same validator. Existing invalid duties can be removed. New hard violations on the edited person/date block saving.

Fairness uses assignment counts during selection. Comparison reports the difference between the most and least allocated employee hours. This is an operational indicator, not an optimality certificate.
