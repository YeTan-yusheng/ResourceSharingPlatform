import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { testBailianConnection } from "@/lib/ai/client";

export async function POST() {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const probe = await testBailianConnection();
  return NextResponse.json(probe, { status: probe.ok ? 200 : 400 });
}
