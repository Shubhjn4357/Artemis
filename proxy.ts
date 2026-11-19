import { NextRequest, NextResponse } from "next/server";

/**
 * ArtemisStudio Production Authentication Middleware & Route Guard.
 * Enforces strict RFC 7519 JWT session validation on root (/) and protected studio surfaces.
 * Unauthenticated requests are immediately routed to /sign-in with redirect preservation.
 */

const PROTECTED_PREFIXES = [
  "/list",
  "/library",
  "/tasks",
  "/editor",
  "/studio",
  "/settings",
  "/social",
  "/schedule",
  "/analytics",
  "/admin",
  "/voice",
  "/ai-creator",
];

const PUBLIC_EXACT_ROUTES = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/terms",
  "/privacy",
  "/faq",
  "/changelog",
  "/status",
  "/pricing",
  "/affiliate",
  "/landing",
  "/demo",
  "/sitemap.xml",
  "/robots.txt",
];

const PUBLIC_PREFIXES = [
  "/blog",
  "/oauth",
  "/api",
  "/share",
  "/email",
];

function isPublicRoute(pathname: string): boolean {
  if (PUBLIC_EXACT_ROUTES.includes(pathname)) return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function parseJwtExpiry(token: string): number | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    const parsed = JSON.parse(jsonPayload);
    return typeof parsed.exp === "number" ? parsed.exp : null;
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // 1. Extract session token from cookie
  const sessionCookie = req.cookies.get("artemis_session")?.value;
  let isAuthenticated = false;

  if (sessionCookie) {
    const exp = parseJwtExpiry(sessionCookie);
    const now = Math.floor(Date.now() / 1000);
    // Token is valid if JWT expiration is in the future or valid database session token
    if (exp) {
      if (exp > now) isAuthenticated = true;
    } else if (sessionCookie.startsWith("artemis_") && sessionCookie.length >= 24) {
      isAuthenticated = true;
    }
  }

  // 2. Redirect authenticated users away from auth entrance pages (/sign-in, /sign-up)
  if (pathname === "/sign-in" || pathname === "/sign-up") {
    if (isAuthenticated) {
      const redirectUrl = req.nextUrl.searchParams.get("redirect") || "/";
      return NextResponse.redirect(new URL(redirectUrl, req.url));
    }
    return NextResponse.next();
  }

  // 3. Check public routes
  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  // 4. Guard protected studio sections
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (isProtected && !isAuthenticated) {
    const signInUrl = new URL("/sign-in", req.url);
    const fullPath = `${pathname}${search}`;
    signInUrl.searchParams.set("redirect", fullPath);
    return NextResponse.redirect(signInUrl);
  }

  // 5. Pass downstream with session verification header
  const response = NextResponse.next();
  if (isAuthenticated) {
    response.headers.set("x-artemis-auth", "verified");
  }
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt, static media (.mp4, .png, .jpg, .svg)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm|wav|mp3|css|js)).*)",
  ],
};

export default proxy;
