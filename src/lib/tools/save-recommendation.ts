import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { db } from '@/lib/db';
import { recommendations } from '@/lib/db/schema/recommendations';

/**
 * Agent tool: persist the final recommendation to Postgres.
 */
export const saveRecommendationTool = tool(
  async ({ userPolicyId, userId, cheapestPlan, bestValuePlan, coverageRisks, explanation }) => {
    const [rec] = await db
      .insert(recommendations)
      .values({
        userPolicyId,
        userId,
        cheapestPlan,
        bestValuePlan,
        coverageRisks,
        explanation,
      })
      .returning({ id: recommendations.id });

    return { success: true, recommendationId: rec.id };
  },
  {
    name: 'save_recommendation',
    description: 'Persist the final insurance recommendation to the database.',
    schema: z.object({
      userPolicyId: z.string(),
      userId: z.string(),
      cheapestPlan: z.record(z.unknown()).describe('Cheapest comparable plan object'),
      bestValuePlan: z.record(z.unknown()).describe('Best value plan object'),
      coverageRisks: z.array(z.record(z.unknown())).describe('List of coverage risk objects'),
      explanation: z.string().describe('Natural language explanation of the recommendation'),
    }),
  },
);
