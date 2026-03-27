import { pgTable, varchar, jsonb, text, boolean, timestamp } from 'drizzle-orm/pg-core';
import { generateId } from '@/utils/nano-id';

/**
 * AI-generated recommendations stored per user policy analysis run.
 */
export const recommendations = pgTable('recommendations', {
  id: varchar('id', { length: 191 })
    .primaryKey()
    .$defaultFn(() => generateId()),
  userPolicyId: varchar('user_policy_id', { length: 191 }).notNull(),
  userId: varchar('user_id', { length: 191 }).notNull(),
  cheapestPlan: jsonb('cheapest_plan'),
  bestValuePlan: jsonb('best_value_plan'),
  coverageRisks: jsonb('coverage_risks'),
  explanation: text('explanation'),
  slackSent: boolean('slack_sent').notNull().default(false),
  notionPageId: varchar('notion_page_id', { length: 191 }),
  generatedAt: timestamp('generated_at').notNull().defaultNow(),
});

export type Recommendation = typeof recommendations.$inferSelect;
