import { NextResponse, type NextRequest } from "next/server";
import { readSessionToken, sessionCookieName } from "./lib/session-token";

const publicPaths = ["/login", "/signup", "/forgot-password"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(await readSessionToken(request.cookies.get(sessionCookieName)?.value));
  if (publicPaths.includes(pathname) && hasSession) return NextResponse.redirect(new URL("/", request.url));
  if (!publicPaths.includes(pathname) && !hasSession) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"] };
