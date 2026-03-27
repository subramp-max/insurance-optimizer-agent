import { initApiPassthrough } from 'langgraph-nextjs-api-passthrough';
import { auth0 } from '@/lib/auth0';

/**
 * Proxies LangGraph API calls to the LangGraph server.
 * Forwards the Auth0 access token from the session as Authorization so LangGraph auth (src/lib/auth.ts) can validate it.
 */
export const { GET, POST, PUT, PATCH, DELETE, OPTIONS, runtime } = initApiPassthrough({
  apiUrl: process.env.LANGGRAPH_API_URL,
  apiKey: process.env.LANGSMITH_API_KEY ?? '',
  baseRoute: 'chat',
  runtime: 'nodejs',
  disableWarningLog: true,
  headers: async () => {
    const { token } = await auth0.getAccessToken({
      audience: process.env.AUTH0_AUDIENCE,
    });
    return {
      Authorization: `Bearer ${token}`,
    };
  },
});
