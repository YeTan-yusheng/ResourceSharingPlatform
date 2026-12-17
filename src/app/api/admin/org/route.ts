import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireApiRole(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const schools = await prisma.school.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      campuses: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
      colleges: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
      majors: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
      courses: {
        orderBy: [{ isPublicBase: "desc" }, { code: "asc" }],
        include: {
          majors: { select: { majorId: true } },
          _count: { select: { resources: true } },
        },
      },
      _count: { select: { resources: true, users: true } },
    },
  });

  return NextResponse.json({
    schools: schools.map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      shortName: s.shortName,
      emailDomain: s.emailDomain,
      isActive: s.isActive,
      sortOrder: s.sortOrder,
      resourceCount: s._count.resources,
      userCount: s._count.users,
      campuses: s.campuses,
      colleges: s.colleges,
      majors: s.majors,
      courses: s.courses.map((c) => ({
        id: c.id,
        schoolId: c.schoolId,
        campusId: c.campusId,
        code: c.code,
        name: c.name,
        aliases: c.aliases,
        isPublicBase: c.isPublicBase,
        credits: c.credits,
        description: c.description,
        isApproved: c.isApproved,
        majorIds: c.majors.map((m) => m.majorId),
        resourceCount: c._count.resources,
      })),
    })),
  });
}
