import { customType, pgTable, varchar, numeric, integer, real, timestamp } from 'drizzle-orm/pg-core';
import { createInsertSchema } from 'drizzle-zod';
import { z } from 'zod';
import { generateId } from '@/utils/nano-id';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
});

/**
 * Uploaded insurance bill files (raw bytes, mirrors documents table pattern).
 */
export const policyDocuments = pgTable('policy_documents', {
  id: varchar('id', { length: 191 })
    .primaryKey()
    .$defaultFn(() => generateId()),
  userId: varchar('user_id', { length: 191 }).notNull(),
  userEmail: varchar('user_email', { length: 191 }).notNull(),
  content: bytea('content').notNull(),
  fileName: varchar('file_name', { length: 300 }).notNull(),
  fileType: varchar('file_type', { length: 100 }).notNull(),
  status: varchar('status', { length: 50 }).notNull().default('pending'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

/**
 * Structured data extracted from the uploaded bill via OCR + LLM.
 */
export const userPolicies = pgTable('user_policies', {
  id: varchar('id', { length: 191 })
    .primaryKey()
    .$defaultFn(() => generateId()),
  documentId: varchar('document_id', { length: 191 })
    .notNull()
    .references(() => policyDocuments.id),
  userId: varchar('user_id', { length: 191 }).notNull(),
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
  vehicleVin: varchar('vehicle_vin', { length: 20 }),
  extractionConfidence: real('extraction_confidence'),
  extractedAt: timestamp('extracted_at').notNull().defaultNow(),
});

export const insertPolicyDocumentSchema = createInsertSchema(policyDocuments, {
  fileName: z.string().min(1),
  fileType: z.string().min(1),
});

export type NewPolicyDocumentParams = z.infer<typeof insertPolicyDocumentSchema>;
export type PolicyDocument = typeof policyDocuments.$inferSelect;
export type UserPolicy = typeof userPolicies.$inferSelect;
