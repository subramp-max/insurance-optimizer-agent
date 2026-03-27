/**
 * Seed script: populate market_quotes with realistic dummy insurance data.
 * Run with: npm run db:seed
 */
import 'dotenv/config';
import { db } from './index';
import { marketQuotes } from './schema/market-quotes';

const CARRIERS = [
  'State Farm',
  'Geico',
  'Progressive',
  'Allstate',
  'USAA',
  'Liberty Mutual',
  'Farmers',
  'Nationwide',
  'Travelers',
  'American Family',
];

const VEHICLES = [
  { year: 2021, make: 'Toyota', model: 'Camry' },
  { year: 2022, make: 'Toyota', model: 'Camry' },
  { year: 2020, make: 'Honda', model: 'Civic' },
  { year: 2021, make: 'Honda', model: 'Civic' },
  { year: 2022, make: 'Honda', model: 'CR-V' },
  { year: 2021, make: 'Ford', model: 'F-150' },
  { year: 2022, make: 'Ford', model: 'F-150' },
  { year: 2020, make: 'Chevrolet', model: 'Silverado 1500' },
  { year: 2023, make: 'Tesla', model: 'Model 3' },
  { year: 2022, make: 'Tesla', model: 'Model Y' },
  { year: 2021, make: 'Hyundai', model: 'Tucson' },
  { year: 2020, make: 'Nissan', model: 'Altima' },
  { year: 2021, make: 'Kia', model: 'Sorento' },
  { year: 2022, make: 'Subaru', model: 'Outback' },
  { year: 2019, make: 'BMW', model: '3 Series' },
];

const STATES = ['CA', 'TX', 'FL', 'NY', 'WA', 'IL', 'AZ', 'CO', 'GA', 'OH', 'NC', 'VA'];

const LIABILITY_BI = ['25/50', '50/100', '100/300', '250/500'];
const LIABILITY_PD = ['25000', '50000', '100000', '250000'];
const UM = ['25/50', '50/100', '100/300'];
const DEDUCTIBLES = ['250', '500', '1000', '1500', '2000'];
const POLICY_TERMS = ['6 months', '12 months'];

// Base annual premiums by carrier (rough index — scaled below)
const CARRIER_BASE: Record<string, number> = {
  'State Farm':    1100,
  'Geico':          950,
  'Progressive':   1050,
  'Allstate':      1250,
  'USAA':           900,
  'Liberty Mutual':1200,
  'Farmers':       1150,
  'Nationwide':    1080,
  'Travelers':     1020,
  'American Family': 980,
};

// State cost-of-insurance multiplier
const STATE_FACTOR: Record<string, number> = {
  CA: 1.30, TX: 1.15, FL: 1.25, NY: 1.40,
  WA: 1.05, IL: 1.10, AZ: 1.00, CO: 1.05,
  GA: 1.12, OH: 0.95, NC: 0.98, VA: 1.02,
};

// Vehicle risk multiplier (sporty/luxury = higher)
const VEHICLE_FACTOR = (make: string, model: string): number => {
  if (make === 'Tesla') return 1.35;
  if (make === 'BMW') return 1.30;
  if (model.includes('F-150') || model.includes('Silverado')) return 1.10;
  if (make === 'Toyota' || make === 'Honda') return 0.95;
  return 1.00;
};

function jitter(base: number, pct = 0.08): number {
  return base * (1 + (Math.random() * 2 - 1) * pct);
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 13);
}

async function main() {
  console.log('Seeding market_quotes …');
  await db.delete(marketQuotes);

  const rows = [];
  const now = new Date();

  for (const vehicle of VEHICLES) {
    for (const state of STATES) {
      for (const carrier of CARRIERS) {
        const basePremium =
          CARRIER_BASE[carrier] *
          (STATE_FACTOR[state] ?? 1.0) *
          VEHICLE_FACTOR(vehicle.make, vehicle.model) *
          (1 + (2023 - vehicle.year) * -0.02); // newer = slightly higher

        const annualPremium = Math.round(jitter(basePremium));
        const term = pick(POLICY_TERMS);
        const deductible = pick(DEDUCTIBLES);

        rows.push({
          id: generateId(),
          carrier,
          premium: term === '6 months'
            ? (annualPremium / 2).toFixed(2)
            : annualPremium.toFixed(2),
          policyTerm: term,
          deductibleComprehensive: deductible,
          deductibleCollision: deductible,
          liabilityBodilyInjury: pick(LIABILITY_BI),
          liabilityPropertyDamage: pick(LIABILITY_PD),
          uninsuredMotorist: pick(UM),
          vehicleYear: vehicle.year,
          vehicleMake: vehicle.make,
          vehicleModel: vehicle.model,
          state,
          sourceUrl: null,
          scrapedAt: null,
          syncedAt: now,
        });
      }
    }
  }

  // Insert in batches of 100
  const BATCH = 100;
  for (let i = 0; i < rows.length; i += BATCH) {
    await db.insert(marketQuotes).values(rows.slice(i, i + BATCH));
  }

  console.log(`✓ Inserted ${rows.length} market quote rows (${VEHICLES.length} vehicles × ${STATES.length} states × ${CARRIERS.length} carriers).`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
