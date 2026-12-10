import { prisma } from "@/lib/prisma";
import {
  RegisterForm,
  type AuthSchoolOption,
} from "@/components/auth/register-form";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  let schools: AuthSchoolOption[] = [];

  try {
    const rows = await prisma.school.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        campuses: { orderBy: { sortOrder: "asc" } },
        majors: { orderBy: { sortOrder: "asc" } },
      },
    });
    schools = rows.map((s) => ({
      id: s.id,
      name: s.name,
      campuses: s.campuses.map((c) => ({
        id: c.id,
        name: c.name,
        isDefault: c.isDefault,
      })),
      majors: s.majors.map((m) => ({
        id: m.id,
        name: m.name,
        campusId: m.campusId,
      })),
    }));
  } catch {
    schools = [];
  }

  return (
    <div className="py-4">
      <RegisterForm schools={schools} />
    </div>
  );
}
