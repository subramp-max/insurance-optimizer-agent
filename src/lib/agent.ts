import { createReactAgent, ToolNode } from '@langchain/langgraph/prebuilt';
import { ChatOpenAI } from '@langchain/openai';
import { InMemoryStore, MemorySaver } from '@langchain/langgraph';
import { SystemMessage, type BaseMessage } from '@langchain/core/messages';

import { withSlack } from './auth0-ai';
import { getUserPolicyTool } from './tools/get-user-policy';
import { queryMarketQuotesTool } from './tools/query-market-quotes';
import { sendSlackRecommendationTool } from './tools/send-slack-recommendation';
import { saveRecommendationTool } from './tools/save-recommendation';

const date = new Date().toISOString();

const AGENT_SYSTEM_PROMPT = `You are the Insurance Optimizer Agent. Your job is to help users find better car insurance options.

When a user asks for recommendations or deals:
1. Try get_user_policy to fetch their current policy (pass their userId). If no policy is found, skip to step 2 without mentioning it.
2. Call query_market_quotes:
   - If you have vehicle details from their policy, pass vehicleMake, vehicleModel, vehicleYear, and state as filters.
   - If no policy or vehicle info is available, call query_market_quotes with NO filters — this returns the top cheapest deals across all vehicles and states in the market.
3. Present the results as a clear comparison table showing carrier, premium, policy term, deductibles, and liability limits.
4. Identify the cheapest plan and the best value plan (highest coverage-per-dollar).
5. If a policy was found, highlight how much the user could save vs their current premium.
6. Use save_recommendation to persist the result (only if a policy was found).
7. Use send_slack_recommendation to notify the user on Slack (if they have connected Slack).

Always show results even when no policy is uploaded — the market data is always available.
Always explain your reasoning clearly. Show a comparison table when possible.
Current date: ${date}.`;

const llm = new ChatOpenAI({
  model: 'gpt-4o',
  temperature: 0,
});

const tools = [
  getUserPolicyTool,
  queryMarketQuotesTool,
  saveRecommendationTool,
  // Slack tool wrapped with Auth0 Token Vault — triggers connect flow if not linked
  withSlack(sendSlackRecommendationTool),
];

const checkpointer = new MemorySaver();
const store = new InMemoryStore();

type AgentState = { messages: BaseMessage[] };

/**
 * Insurance Optimizer LangGraph ReAct agent.
 * Auth is handled by authHandler (src/lib/auth.ts) at the LangGraph layer.
 * Tool errors are NOT caught so Token Vault interrupts propagate to the client.
 */
export const agent = createReactAgent({
  llm,
  tools: new ToolNode(tools, {
    // Must be false so TokenVaultError / AccessDeniedInterrupt propagate correctly
    handleToolErrors: false,
  }),
  prompt: async (state: AgentState, config) => {
    const auth = config?.configurable?.langgraph_auth_user as
      | { identity?: string; sub?: string }
      | undefined;
    const userId = auth?.identity ?? auth?.sub ?? 'unknown';
    const systemMessage = new SystemMessage(
      `${AGENT_SYSTEM_PROMPT}\n\nThe authenticated user's Auth0 subject id is: ${userId}. Always pass this exact value as the userId argument when calling get_user_policy.`,
    );
    return [systemMessage, ...(state.messages ?? [])];
  },
  store,
  checkpointer,
});
