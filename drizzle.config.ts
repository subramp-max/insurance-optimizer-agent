import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: [
    './src/lib/db/schema/policy-documents.ts',
    './src/lib/db/schema/market-quotes.ts',
    './src/lib/db/schema/recommendations.ts',
  ],
  out: './src/lib/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
