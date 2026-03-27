import { ApifyClient } from 'apify-client';
import { db } from '@/lib/db';
import { marketQuotes } from '@/lib/db/schema/market-quotes';
import { and, eq } from 'drizzle-orm';

export type VehicleContext = {
  state: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: number;
};

function pickStr(item: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const v = item[k];
    if (v != null && String(v).trim() !== '') return String(v).trim();
  }
  return null;
}

function toNumericString(v: unknown): string | null {
  if (v == null) return null;
  if (typeof v === 'number' && !Number.isNaN(v)) return String(v);
  if (typeof v === 'string') {
    const n = parseFloat(v.replace(/[^0-9.-]/g, ''));
    return Number.isNaN(n) ? null : String(n);
  }
  return null;
}

function toInt(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === 'number' && Number.isFinite(v)) return Math.trunc(v);
  if (typeof v === 'string') {
    const n = parseInt(v, 10);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

/**
 * Map one Apify dataset item into our schema. Supports common alternate field names.
 */
export function mapApifyItemToQuoteRow(
  item: Record<string, unknown>,
  ctx: VehicleContext,
): typeof marketQuotes.$inferInsert {
  const premium =
    toNumericString(item.premium) ??
    toNumericString(item.monthlyPremium) ??
    toNumericString(item.annualPremium) ??
    toNumericString(item.price);

  return {
    carrier:
      pickStr(item, ['carrier', 'carrierName', 'insurer', 'company', 'provider']) ?? 'Unknown',
    premium,
    policyTerm: pickStr(item, ['policyTerm', 'term', 'policy_term']),
    deductibleComprehensive:
      toNumericString(item.deductibleComprehensive) ??
      toNumericString(item.compDeductible) ??
      toNumericString(item.deductible_comprehensive),
    deductibleCollision:
      toNumericString(item.deductibleCollision) ??
      toNumericString(item.collisionDeductible) ??
      toNumericString(item.deductible_collision),
    liabilityBodilyInjury:
      pickStr(item, ['liabilityBodilyInjury', 'bodilyInjury', 'liability_bi']) ?? null,
    liabilityPropertyDamage:
      pickStr(item, ['liabilityPropertyDamage', 'propertyDamage', 'liability_pd']) ?? null,
    uninsuredMotorist: pickStr(item, ['uninsuredMotorist', 'um', 'uninsured_motorist']) ?? null,
    vehicleYear: toInt(item.vehicleYear) ?? toInt(item.year) ?? ctx.vehicleYear,
    vehicleMake: pickStr(item, ['vehicleMake', 'make']) ?? ctx.vehicleMake,
    vehicleModel: pickStr(item, ['vehicleModel', 'model']) ?? ctx.vehicleModel,
    state: (pickStr(item, ['state', 'region']) ?? ctx.state).slice(0, 2).toUpperCase(),
    sourceUrl: pickStr(item, ['sourceUrl', 'url', 'quoteUrl', 'link']),
    scrapedAt: new Date(),
  };
}

function getClient(): ApifyClient {
  const token = process.env.APIFY_API_TOKEN?.trim();
  if (!token) {
    throw new Error('APIFY_API_TOKEN is not set');
  }
  return new ApifyClient({ token });
}

function buildActorInput(ctx: VehicleContext): Record<string, unknown> {
  const base: Record<string, unknown> = {
    state: ctx.state,
    vehicleMake: ctx.vehicleMake,
    vehicleModel: ctx.vehicleModel,
    vehicleYear: ctx.vehicleYear,
    // Common Apify actor conventions
    make: ctx.vehicleMake,
    model: ctx.vehicleModel,
    year: ctx.vehicleYear,
  };

  const extra = process.env.APIFY_ACTOR_INPUT_JSON?.trim();
  if (extra) {
    try {
      Object.assign(base, JSON.parse(extra) as Record<string, unknown>);
    } catch {
      throw new Error('APIFY_ACTOR_INPUT_JSON must be valid JSON');
    }
  }

  return base;
}

/**
 * Runs the configured Apify Actor, maps dataset items to rows, replaces prior rows for this
 * vehicle+state in Postgres, and returns how many rows were stored.
 */
export async function syncMarketQuotesFromApify(ctx: VehicleContext): Promise<{
  inserted: number;
  runId: string;
  datasetId: string;
}> {
  const actorId = process.env.APIFY_ACTOR_ID?.trim();
  if (!actorId) {
    throw new Error(
      'APIFY_ACTOR_ID is not set. Create an Actor on Apify that outputs quote objects, then set APIFY_ACTOR_ID in .env',
    );
  }

  const client = getClient();
  const input = buildActorInput(ctx);

  const run = await client.actor(actorId).call(input, {
    waitSecs: Number(process.env.APIFY_WAIT_SECS ?? 300),
  });

  if (!run.defaultDatasetId) {
    throw new Error('Apify run finished without a default dataset');
  }

  const listResult = await client.dataset(run.defaultDatasetId).listItems({ limit: 500 });
  const items = listResult.items ?? [];

  const rows = items
    .map((it) => mapApifyItemToQuoteRow(it as Record<string, unknown>, ctx))
    .filter((r) => r.premium != null || (r.carrier != null && r.carrier !== 'Unknown'));

  if (rows.length === 0) {
    return { inserted: 0, runId: run.id, datasetId: run.defaultDatasetId };
  }

  await db.transaction(async (tx) => {
    await tx
      .delete(marketQuotes)
      .where(
        and(
          eq(marketQuotes.state, ctx.state.slice(0, 2).toUpperCase()),
          eq(marketQuotes.vehicleMake, ctx.vehicleMake),
          eq(marketQuotes.vehicleModel, ctx.vehicleModel),
          eq(marketQuotes.vehicleYear, ctx.vehicleYear),
        ),
      );
    await tx.insert(marketQuotes).values(rows);
  });

  return {
    inserted: rows.length,
    runId: run.id,
    datasetId: run.defaultDatasetId,
  };
}
