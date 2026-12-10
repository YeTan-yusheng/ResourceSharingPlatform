import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySession,
  type SessionRole,
} from "@/lib/session";

const REVIEW_ROLES: readonly SessionRole[] = ["ADMIN", "SUPER_ADMIN"];
const ADMIN_ROLES: readonly SessionRole[] = ["SUPER_ADMIN"];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySession(token);

  const isApi = pathname.startsWith("/api/");
  const needsAdmin =
    pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  const requiredRoles = needsAdmin ? ADMIN_ROLES : REVIEW_ROLES;

  if (!session) {
    if (isApi) {
      return NextResponse.json({ error: "请先登录" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (!requiredRoles.includes(session.role)) {
    if (isApi) {
      return NextResponse.json({ error: "权限不足" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/403", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/review",
    "/review/:path*",
    "/admin",
    "/admin/:path*",
    "/api/review/:path*",
    "/api/admin/:path*",
  ],
};
