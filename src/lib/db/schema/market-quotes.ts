import { pgTable, varchar, numeric, integer, timestamp } from 'drizzle-orm/pg-core';
import { generateId } from '@/utils/nano-id';

/**
 * Market quotes: filled by `sync_market_quotes_apify` (Apify Actor → Postgres) or Airbyte.
 */
export const marketQuotes = pgTable('market_quotes', {
  id: varchar('id', { length: 191 })
    .primaryKey()
    .$defaultFn(() => generateId()),
  carrier: varchar('carrier', { length: 200 }),
  premium: numeric('premium', { precision: 10, scale: 2 }),
  policyTerm: varchar('policy_term', { length: 50 }),
  deductibleComprehensive: numeric('deductible_comprehensive', { precision: 10, scale: 2 }),
  deductibleCollision: numeric('deductible_collision', { precision: 10, scale: 2 }),
  liabilityBodilyInjury: varchar('liability_bodily_injury', { length: 50 }),
  liabilityPropertyDamage: varchar('liability_property_damage', { length: 50 }),
  uninsuredMotorist: varchar('uninsured_motorist', { length: 50 }),
  vehicleYear: integer('vehicle_year'),
  vehicleMake: varchar('vehicle_make', { length: 100 }),
  vehicleModel: varchar('vehicle_model', { length: 100 }),
  state: varchar('state', { length: 10 }),
  sourceUrl: varchar('source_url', { length: 500 }),
  scrapedAt: timestamp('scraped_at'),
  syncedAt: timestamp('synced_at').notNull().defaultNow(),
});

export type MarketQuote = typeof marketQuotes.$inferSelect;
