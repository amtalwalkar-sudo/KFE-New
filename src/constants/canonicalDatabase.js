/** Shared schema-version contract used by storage and backup validation. */
export const CANONICAL_DB_VERSION = 20

/** Stores that remain retired under the currently approved product model. */
export const RETIRED_CANONICAL_STORES = Object.freeze([
  'odoGaps', 'days', 'movement_artifacts', 'driver_collected_data',
  'admin_records', 'financial_inputs',
])
