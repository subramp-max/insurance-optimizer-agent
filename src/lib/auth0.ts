import { Auth0Client } from '@auth0/nextjs-auth0/server';

/**
 * Auth0 client — @auth0/nextjs-auth0 v4
 * Routes: /auth/login, /auth/logout, /auth/callback (not /api/auth/callback).
 *
 * Only pass `audience` when AUTH0_AUDIENCE is set *and* that API exists in this Auth0 tenant.
 * Otherwise /authorize fails and the browser shows “invalid response” from {domain}.
 */
const authorizeAudience = process.env.AUTH0_AUDIENCE?.trim();

export const auth0 = new Auth0Client({
  appBaseUrl: process.env.APP_BASE_URL,
  authorizationParameters: {
    scope: process.env.AUTH0_SCOPE,
    ...(authorizeAudience ? { audience: authorizeAudience } : {}),
  },
  // Enables the /auth/connect endpoint for Token Vault connection linking
  enableConnectAccountEndpoint: true,
});

export const getAccessToken = async () => {
  const tokenResult = await auth0.getAccessToken();
  if (!tokenResult?.token) {
    throw new Error('No access token found in Auth0 session');
  }
  return tokenResult.token;
};

export const getUser = async () => {
  const session = await auth0.getSession();
  return session?.user;
};
