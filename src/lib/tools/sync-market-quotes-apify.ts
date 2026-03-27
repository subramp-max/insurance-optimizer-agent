import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { syncMarketQuotesFromApify } from '@/lib/apify/market-quotes-sync';

/**
 * Agent tool: pull market quotes from Apify Actor into Postgres for fast query_market_quotes lookups.
 */
export const syncMarketQuotesApifyTool = tool(
  async ({ state, vehicleMake, vehicleModel, vehicleYear }) => {
    const st = state.trim().slice(0, 2).toUpperCase();
    const result = await syncMarketQuotesFromApify({
      state: st,
      vehicleMake: vehicleMake.trim(),
      vehicleModel: vehicleModel.trim(),
      vehicleYear,
    });

    if (result.inserted === 0) {
      return {
        ok: true,
        inserted: 0,
        message:
          'Apify run completed but no quotable rows were parsed. Check Actor output fields (carrier, premium, etc.) or actor logic.',
        runId: result.runId,
        datasetId: result.datasetId,
      };
    }

    return {
      ok: true,
      inserted: result.inserted,
      message: `Stored ${result.inserted} market quote row(s) for ${vehicleYear} ${vehicleMake} ${vehicleModel} in ${st}. Use query_market_quotes with the same filters.`,
      runId: result.runId,
      datasetId: result.datasetId,
    };
  },
  {
    name: 'sync_market_quotes_apify',
    description:
      'Fetch fresh car insurance market quotes from Apify (configured Actor), store them in Postgres, and replace prior quotes for this vehicle and state. Call this when query_market_quotes returns no or stale data. Requires APIFY_API_TOKEN and APIFY_ACTOR_ID.',
    schema: z.object({
      state: z.string().min(2).describe('Two-letter US state code, e.g. CA'),
      vehicleMake: z.string().describe('Vehicle make, e.g. Toyota'),
      vehicleModel: z.string().describe('Vehicle model, e.g. Camry'),
      vehicleYear: z.number().int().describe('Model year, e.g. 2021'),
    }),
  },
);
