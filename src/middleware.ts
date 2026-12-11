import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/constants';

const PORTAL_RULES: Array<{
  prefix: string;
  publicRoutes: string[];
  loginPath: string;
}> = [
  { prefix: '/account', publicRoutes: [], loginPath: '/auth/login' },
  { prefix: '/checkout', publicRoutes: [], loginPath: '/auth/login' },
  { prefix: '/wishlist', publicRoutes: [], loginPath: '/auth/login' },
  {
    prefix: '/seller',
    publicRoutes: ['/seller/login', '/seller/register'],
    loginPath: '/seller/login',
  },
  { prefix: '/admin', publicRoutes: ['/admin/login'], loginPath: '/admin/login' },
  { prefix: '/warehouse', publicRoutes: ['/warehouse/login'], loginPath: '/warehouse/login' },
  {
    prefix: '/delivery',
    publicRoutes: ['/delivery/login', '/delivery/register'],
    loginPath: '/delivery/login',
  },
  { prefix: '/support', publicRoutes: ['/support/login'], loginPath: '/support/login' },
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const matchedRule = PORTAL_RULES.find(
    (rule) => pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)
  );

  if (matchedRule) {
    const isPublicPortalRoute = matchedRule.publicRoutes.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`)
    );

    if (!isPublicPortalRoute && !sessionToken) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = matchedRule.loginPath;
      loginUrl.search = '';
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  const response = NextResponse.next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=()');
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
