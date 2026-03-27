import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { WebClient, ErrorCode } from '@slack/web-api';
import { TokenVaultError } from '@auth0/ai/interrupts';
import { getAccessToken } from '@/lib/auth0-ai';

/**
 * Agent tool: send recommendation summary to Slack via Auth0 Token Vault.
 * Uses the same pattern as list-slack-channels in auth0-assistant0.
 */
export const sendSlackRecommendationTool = tool(
  async ({ channel, summary }) => {
    const accessToken = await getAccessToken();

    try {
      const web = new WebClient(accessToken);

      await web.chat.postMessage({
        channel: channel ?? process.env.SLACK_RECOMMENDATION_CHANNEL ?? '#insurance-recommendations',
        text: summary,
        mrkdwn: true,
      });

      return { success: true, message: 'Recommendation sent to Slack.' };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error) {
        if ((error as { code: string }).code === ErrorCode.HTTPError) {
          throw new TokenVaultError('Authorization required to access Slack. Please connect your Slack account.');
        }
      }
      throw error;
    }
  },
  {
    name: 'send_slack_recommendation',
    description:
      'Send the insurance recommendation summary to a Slack channel. Requires the user to have connected their Slack account via Auth0.',
    schema: z.object({
      channel: z.string().optional().describe('Slack channel name, e.g. #insurance-recommendations'),
      summary: z.string().describe('Formatted markdown summary of the recommendation to post'),
    }),
  },
);
