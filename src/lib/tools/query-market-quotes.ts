import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { db } from '@/lib/db';
import { marketQuotes } from '@/lib/db/schema/market-quotes';
import { eq, and, asc, sql } from 'drizzle-orm';

/**
 * Agent tool: query market quotes from Postgres.
 * All filters are optional — called with no args it returns the top cheapest deals across all carriers.
 */
export const queryMarketQuotesTool = tool(
  async ({ vehicleMake, vehicleModel, vehicleYear, state, limit = 15 }) => {
    const conditions = [];
    if (vehicleMake) conditions.push(eq(marketQuotes.vehicleMake, vehicleMake));
    if (vehicleModel) conditions.push(eq(marketQuotes.vehicleModel, vehicleModel));
    if (vehicleYear) conditions.push(eq(marketQuotes.vehicleYear, vehicleYear));
    if (state) conditions.push(eq(marketQuotes.state, state));

    const quotes = await db
      .select()
      .from(marketQuotes)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(sql`premium::numeric`))
      .limit(limit);

    const hasFilters = !!(vehicleMake || vehicleModel || vehicleYear || state);

    return {
      filtersApplied: { vehicleMake, vehicleModel, vehicleYear, state },
      note: hasFilters
        ? `Showing cheapest ${quotes.length} quotes matching your filters.`
        : `No filters applied — showing the ${quotes.length} cheapest quotes across all vehicles and states in the market database.`,
      count: quotes.length,
      quotes: quotes.map((q) => ({
        carrier: q.carrier,
        premium: q.premium,
        policyTerm: q.policyTerm,
        deductibleComprehensive: q.deductibleComprehensive,
        deductibleCollision: q.deductibleCollision,
        liabilityBodilyInjury: q.liabilityBodilyInjury,
        liabilityPropertyDamage: q.liabilityPropertyDamage,
        uninsuredMotorist: q.uninsuredMotorist,
        vehicleYear: q.vehicleYear,
        vehicleMake: q.vehicleMake,
        vehicleModel: q.vehicleModel,
        state: q.state,
      })),
    };
  },
  {
    name: 'query_market_quotes',
    description:
      'Query market insurance quotes from the database sorted by cheapest premium. ' +
      'All filters are optional — call with no arguments to get the best deals across all vehicles and states. ' +
      'Provide filters to narrow results to a specific vehicle and/or state.',
    schema: z.object({
      vehicleMake: z.string().optional().describe('Vehicle manufacturer, e.g. Toyota. Omit to search all.'),
      vehicleModel: z.string().optional().describe('Vehicle model, e.g. Camry. Omit to search all.'),
      vehicleYear: z.number().optional().describe('Vehicle model year, e.g. 2021. Omit to search all.'),
      state: z.string().optional().describe('Two-letter US state code, e.g. CA. Omit to search all states.'),
      limit: z.number().optional().describe('Max results to return (default 15, max 50).'),
    }),
  },
);
