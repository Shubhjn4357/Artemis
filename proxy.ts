import { NextRequest, NextResponse } from "next/server";

/**
 * ArtemisStudio Production Authentication Middleware.
 * Guards protected application routes, parses JWT session cookie,
 * and handles intelligent redirects between login and studio surfaces.
 */

const PROTECTED_PREFIXES = ["/list", "/tasks", "/editor", "/settings", "/social", "/schedule"];
const PUBLIC_AUTH_ROUTES = ["/sign-in", "/landing", "/demo"];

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
    // Token is valid if expiration timestamp is in the future
    if (exp && exp > now) {
      isAuthenticated = true;
    }
  }

  // 2. Redirect authenticated users away from /sign-in
  if (pathname === "/sign-in") {
    if (isAuthenticated) {
      const redirectUrl = req.nextUrl.searchParams.get("redirect") || "/";
      return NextResponse.redirect(new URL(redirectUrl, req.url));
    }
    return NextResponse.next();
  }

  // 3. Guard protected routes
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (isProtected && !isAuthenticated) {
    const signInUrl = new URL("/sign-in", req.url);
    const fullPath = `${pathname}${search}`;
    signInUrl.searchParams.set("redirect", fullPath);
    return NextResponse.redirect(signInUrl);
  }

  // 4. Pass downstream with session header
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
