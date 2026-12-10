import { NextRequest, NextResponse } from "next/server";
import type { Prisma, UserRole } from "@prisma/client";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const q = (searchParams.get("q") ?? "").trim();
  const roleParam = (searchParams.get("role") ?? "").trim();

  const where: Prisma.UserWhereInput = {};
  if (
    roleParam === "USER" ||
    roleParam === "ADMIN" ||
    roleParam === "SUPER_ADMIN"
  ) {
    where.role = roleParam as UserRole;
  }
  if (q) {
    where.OR = [
      { email: { contains: q, mode: "insensitive" } },
      { nickname: { contains: q, mode: "insensitive" } },
      { studentId: { contains: q, mode: "insensitive" } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: [{ role: "desc" }, { createdAt: "asc" }],
    take: 50,
    select: {
      id: true,
      email: true,
      nickname: true,
      studentId: true,
      role: true,
      isActive: true,
      contributionScore: true,
      createdAt: true,
      school: { select: { name: true } },
      campus: { select: { name: true } },
      major: { select: { name: true } },
    },
  });

  return NextResponse.json({ users });
}
