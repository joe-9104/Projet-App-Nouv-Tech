import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic route guard. It only checks that a Django session cookie exists;
 * real authorisation is always enforced by the backend, and the client auth
 * layer (features/auth) verifies the session with GET /api/auth/me/.
 */
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/courses",
  "/documents",
  "/workspace",
  "/quizzes",
  "/study-plan",
  "/analytics",
  "/knowledge-map",
  "/gamification",
  "/notifications",
  "/profile",
  "/settings",
];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!isProtected) return NextResponse.next();

  if (!request.cookies.has("sessionid")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
