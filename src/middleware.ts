import { NextResponse, type NextRequest } from 'next/server';
import { auth0 } from '@/lib/auth0';

/**
 * Auth0 middleware — protects all routes except static assets.
 * Mirrors the pattern from auth0-assistant0/ts-langchain.
 */
export async function middleware(request: NextRequest) {
  const authRes = await auth0.middleware(request);

  // Let Auth0 handle its own /auth/* routes
  if (request.nextUrl.pathname.startsWith('/auth')) {
    return authRes;
  }

  const { origin } = new URL(request.url);
  const session = await auth0.getSession(request);

  if (!session) {
    return NextResponse.redirect(`${origin}/auth/login`);
  }

  return authRes;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|images|favicon.ico|sitemap.xml|robots.txt|$).*)',
  ],
};
