import { createRemoteJWKSet, jwtVerify } from 'jose';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Auth, HTTPException } = require('@langchain/langgraph-sdk/auth');

const AUTH0_DOMAIN = process.env.AUTH0_DOMAIN;
const AUTH0_AUDIENCE = process.env.AUTH0_AUDIENCE;

if (!AUTH0_DOMAIN || !AUTH0_AUDIENCE) {
  throw new Error('Missing AUTH0_DOMAIN or AUTH0_AUDIENCE environment variables');
}

/**
 * LangGraph custom auth handler — validates Auth0 JWTs via JWKS.
 * Mirrors auth0-assistant0/ts-langchain/src/lib/auth.ts exactly.
 *
 * LangGraph Platform converts the Authorization header to x-api-key automatically.
 * We support both for local dev (langgraph-cli) and cloud deployment.
 */
const JWKS = createRemoteJWKSet(
  new URL(`https://${AUTH0_DOMAIN}/.well-known/jwks.json`),
);

const auth = new Auth();

auth.authenticate(async (request: Request) => {
  const authHeader = request.headers.get('Authorization') || undefined;
  const xApiKeyHeader = request.headers.get('x-api-key') || undefined;

  if (!authHeader && !xApiKeyHeader) {
    throw new HTTPException(401, { message: 'Invalid auth header provided.' });
  }

  let token = xApiKeyHeader || authHeader;
  if (token?.startsWith('Bearer ')) {
    token = token.substring(7);
  }

  if (!token) {
    throw new HTTPException(401, {
      message: 'Authorization header format must be: Bearer <token>',
    });
  }

  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://${AUTH0_DOMAIN}/`,
      audience: AUTH0_AUDIENCE,
    });

    return {
      identity: payload.sub!,
      email: payload.email as string,
      permissions:
        typeof payload.scope === 'string' ? payload.scope.split(' ') : [],
      auth_type: 'auth0',
      // Passed through to agent tools via config.configurable.langgraph_auth_user
      getRawAccessToken: () => token,
      ...payload,
    };
  } catch (err) {
    throw new HTTPException(401, { message: 'Invalid Authorization token provided.' });
  }
});

export { auth as authHandler };
