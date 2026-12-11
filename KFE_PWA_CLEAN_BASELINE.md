
# KFE PWA Clean Baseline

> Historical clean-baseline snapshot. Its original simplified product boundary is superseded by the current user-approved Phase 3 financial scope. Use the current business-rule register and launch roadmap for active scope.

**Current architecture invariants:** Work/ride workflow, read-only Timeline and Performance, canonical Admin source forms, Capacitor-native Android overlay/GPS, and essential backup/recovery.

## Architecture

- The PWA owns shared UI and shift start/end.
- Capacitor/native Android owns Android-specific behavior, including overlay and native GPS capture.
- Work and overlay actions converge on the same canonical ride lifecycle.
- Domain rules and persistence belong behind application/repository boundaries; views remain presentation-focused.
- Saved records are authoritative. Timeline and Performance are read-only.

## Active product

- Work: shift start/end, pickup, trip start/end, cancellation, fare entry and fuel recording.
- Timeline: saved rides/fuel and four event GPS snapshots; capture never starts locality lookup. Only explicit manual pull-to-refresh may resolve eligible snapshots from the latest seven days, saving successful names permanently by snapshot ID.
- Performance: recorded operational metrics plus separately named Operating Breakeven and Full-Cost Breakeven, and Driver Target based on the actual complete Full-Cost result.
- Admin: Business Setup, Vehicle, Driver, Compliance, Maintenance, Loan terms and actual payment/prepayment history, Maintenance/Compliance settlements, Driver Target, Breakeven inputs, Traffic Challans, and data backup/recovery settings.
- Android overlay: ride actions only during an active shift; no continuous tracking.

## Guardrails

- Dark theme only.
- No screenshot/OCR ride import, route tracing, ride-distance calculations, synthetic business data, unrelated profitability projections or separate notification product.
- Current Fuel cost/km may use valid saved full-tank intervals; historical Fuel backfill remains deferred.
- Preserve saved business records and backup/recovery data while retiring unused code.
- Keep one canonical implementation path for each active workflow.
