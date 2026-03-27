import { Auth0AI, getAccessTokenFromTokenVault } from '@auth0/ai-langchain';
import { AccessDeniedInterrupt } from '@auth0/ai/interrupts';
import { SUBJECT_TOKEN_TYPES } from '@auth0/ai';

/**
 * Token Vault access token getter — used by tools that need federated connections.
 * Mirrors auth0-assistant0/ts-langchain/src/lib/auth0-ai.ts.
 */
export const getAccessToken = async () => getAccessTokenFromTokenVault();

/**
 * Auth0AI instance using the Custom API Client for Token Vault exchanges.
 * The Custom API Client is a separate Auth0 app with token exchange grants.
 */
const auth0AICustomAPI = new Auth0AI({
  auth0: {
    domain: process.env.AUTH0_DOMAIN!,
    clientId: process.env.AUTH0_CUSTOM_API_CLIENT_ID!,
    clientSecret: process.env.AUTH0_CUSTOM_API_CLIENT_SECRET!,
  },
});

const withConnection = (connection: string, scopes: string[]) =>
  auth0AICustomAPI.withTokenVault({
    connection,
    scopes,
    accessToken: async (_, config) => {
      return config.configurable?.langgraph_auth_user?.getRawAccessToken();
    },
    subjectTokenType: SUBJECT_TOKEN_TYPES.SUBJECT_TYPE_ACCESS_TOKEN,
  });

// Slack connection — used by the send-recommendation tool
export const withSlack = withConnection('sign-in-with-slack', [
  'channels:read',
  'chat:write',
]);

// Async authorization (CIBA) — for high-value actions requiring user confirmation
const auth0AI = new Auth0AI();

export const withAsyncAuthorization = auth0AI.withAsyncAuthorization({
  userID: async (_params, config) => {
    return config?.configurable?._credentials?.user?.sub;
  },
  bindingMessage: async ({ action }: { action: string }) =>
    `Confirm: ${action}`,
  scopes: ['openid'],
  audience: process.env.AUTH0_AUDIENCE!,
  onUnauthorized: async (e: Error) => {
    if (e instanceof AccessDeniedInterrupt) return 'User denied the request';
    return e.message;
  },
});
