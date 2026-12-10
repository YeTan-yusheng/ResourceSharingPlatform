import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    ok: true,
    role: auth.user.role,
    email: auth.user.email,
  });
}
