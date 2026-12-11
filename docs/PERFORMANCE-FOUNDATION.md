# Performance Foundation

**Status:** SUPPORTING — subordinate to `KFE_BUSINESS_RULES_REGISTER.md`.

## Scope

This document describes the supporting read architecture and presentation boundary for the read-only Performance screen, including recorded metrics, Operating Breakeven, Full-Cost Breakeven and Driver Target. It is not a business-rule or calculation authority.

## Ownership

- Read saved canonical records through `PerformanceRepository`.
- Performance defaults to the current IST date and offers explicit inclusive From/To date selection. Both dates are interpreted as IST calendar days; invalid or reversed ranges are rejected. Changing either date reapplies the same range to every metric. Historical periods are not clipped to the configured business-start date.\n- `PhaseOnePerformanceService` coordinates the reporting range, canonical snapshot, and fuel summary. Before reading the IndexedDB snapshot, it asks `WorkService` to reconcile native Android SQLite records so a direct Performance launch cannot calculate from stale pre-overlay data.
- Domain projection logic derives the view model; the Vue view only presents it.
- Performance subscribes to canonical changes affecting shifts, trips, fuel logs, business settings and the approved financial source records. Notifications received during a read are coalesced into one follow-up snapshot.
- The application coordinates independent financial source reads, shares common prerequisites, preserves each read's failure reason, and creates one consistent as-of snapshot. The read model exposes component-level completeness so one failed source does not incorrectly invalidate unrelated outputs.
- Operating Breakeven and Full-Cost Breakeven are distinct read-model outputs. Traffic challans are excluded from Operating Breakeven and included only in Full-Cost Breakeven.
- Driver Target consumes the complete authoritative Full-Cost Breakeven result and the fixed monthly surplus rule; active-day evidence is used for classification/averages, not monthly-target proration. Active-day classification uses Work/Shift plus assigned completed rides and the 04:00 IST operational date.
- Keep Performance read-only. It must not mutate rides, shifts, fuel records, or Admin forms.
- Timeline and Performance may share saved source facts but do not own a second persistence authority.
- The sole business authority for supported metrics, formulas, and reporting-period attribution is `KFE_BUSINESS_RULES_REGISTER.md`.

## Presentation boundary

Performance renders the authoritative application read model only. It does not calculate formulas in Vue or collapse Operating Breakeven and Full-Cost Breakeven into one ambiguous total. Missing, incomplete or failed dependencies are shown with concise human-readable explanations; internal IDs and developer diagnostics remain outside the driver-facing screen.

Applicable manual source inputs are collected through Admin forms, not edited inside the read-only Performance view. Their effective business dates remain distinct from created/updated timestamps.
