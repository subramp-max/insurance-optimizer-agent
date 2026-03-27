import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as policyDocumentsSchema from './schema/policy-documents';
import * as marketQuotesSchema from './schema/market-quotes';
import * as recommendationsSchema from './schema/recommendations';

const client = postgres(process.env.DATABASE_URL!);

export const db = drizzle(client, {
  schema: {
    ...policyDocumentsSchema,
    ...marketQuotesSchema,
    ...recommendationsSchema,
  },
});
