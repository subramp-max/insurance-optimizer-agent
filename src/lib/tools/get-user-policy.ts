import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { db } from '@/lib/db';
import { userPolicies } from '@/lib/db/schema/policy-documents';
import { eq } from 'drizzle-orm';

/**
 * Agent tool: fetch the authenticated user's extracted policy data.
 * The userId is injected from the LangGraph auth context.
 */
export const getUserPolicyTool = tool(
  async ({ userId }: { userId: string }) => {
    const policies = await db
      .select()
      .from(userPolicies)
      .where(eq(userPolicies.userId, userId))
      .limit(1);

    if (!policies.length) {
      return { error: 'No policy found for this user. Please upload your insurance bill first.' };
    }

    const p = policies[0];
    return {
      carrier: p.carrier,
      premium: p.premium,
      policyTerm: p.policyTerm,
      deductibleComprehensive: p.deductibleComprehensive,
      deductibleCollision: p.deductibleCollision,
      liabilityBodilyInjury: p.liabilityBodilyInjury,
      liabilityPropertyDamage: p.liabilityPropertyDamage,
      uninsuredMotorist: p.uninsuredMotorist,
      vehicleYear: p.vehicleYear,
      vehicleMake: p.vehicleMake,
      vehicleModel: p.vehicleModel,
      extractionConfidence: p.extractionConfidence,
    };
  },
  {
    name: 'get_user_policy',
    description: 'Fetch the current user\'s extracted car insurance policy data from the database.',
    schema: z.object({
      userId: z.string().describe('The authenticated user\'s ID from the session'),
    }),
  },
);
