import { ChatOpenAI } from '@langchain/openai';
import { z } from 'zod';

/**
 * Extracts structured insurance policy data from raw text (PDF) or image buffer.
 * Uses GPT-4o function calling / structured output.
 */

const PolicySchema = z.object({
  carrier: z.string().nullable(),
  premium: z.number().nullable().describe('Monthly or annual premium amount'),
  policyTerm: z.string().nullable().describe('e.g. 6-month or 12-month'),
  deductibleComprehensive: z.number().nullable(),
  deductibleCollision: z.number().nullable(),
  liabilityBodilyInjury: z.string().nullable().describe('e.g. 100/300'),
  liabilityPropertyDamage: z.string().nullable().describe('e.g. 100000'),
  uninsuredMotorist: z.string().nullable(),
  vehicleYear: z.number().int().nullable(),
  vehicleMake: z.string().nullable(),
  vehicleModel: z.string().nullable(),
  vehicleVin: z.string().nullable(),
  extractionConfidence: z.number().min(0).max(1).describe('Confidence score 0-1'),
});

type PolicyData = z.infer<typeof PolicySchema>;

const llm = new ChatOpenAI({ model: 'gpt-4o', temperature: 0 });
const structuredLLM = llm.withStructuredOutput(PolicySchema);

export async function extractPolicyData(
  rawText: string | null,
  imageBuffer: Buffer,
  fileType: string,
): Promise<PolicyData> {
  if (rawText) {
    // PDF path — send raw text
    return structuredLLM.invoke([
      {
        role: 'system',
        content:
          'You are an insurance document parser. Extract all policy fields from the text. Return null for any field you cannot find. Set extractionConfidence based on how complete the extraction is.',
      },
      { role: 'user', content: rawText },
    ]);
  }

  // Image path — use GPT-4o vision
  const base64 = imageBuffer.toString('base64');
  const mimeType = fileType as 'image/png' | 'image/jpeg' | 'image/webp';

  return structuredLLM.invoke([
    {
      role: 'system',
      content:
        'You are an insurance document parser. Extract all policy fields from the image. Return null for any field you cannot find.',
    },
    {
      role: 'user',
      content: [
        {
          type: 'image_url',
          image_url: { url: `data:${mimeType};base64,${base64}` },
        },
      ],
    },
  ]);
}
