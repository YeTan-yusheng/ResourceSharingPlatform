import type { ResourceStatus } from "@prisma/client";
import type { CurrentUser } from "./auth";
import { prisma } from "./prisma";

export function canAccessResource(
  resource: { status: ResourceStatus; uploaderId: string },
  user: Pick<CurrentUser, "id" | "role"> | null
): boolean {
  if (resource.status === "PUBLISHED") {
    return true;
  }
  if (!user) {
    return false;
  }
  if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
    return true;
  }
  if (resource.status === "TAKEDOWN") {
    return false;
  }
  return resource.uploaderId === user.id;
}

export async function getAccessibleResource(
  id: string,
  user: Pick<CurrentUser, "id" | "role"> | null
) {
  const resource = await prisma.resource.findUnique({
    where: { id },
    include: {
      school: { select: { id: true, code: true, name: true } },
      campus: { select: { id: true, code: true, name: true } },
      course: {
        select: {
          id: true,
          code: true,
          name: true,
          isPublicBase: true,
          majors: {
            select: { major: { select: { id: true, name: true } } },
          },
        },
      },
      uploader: { select: { id: true, nickname: true } },
    },
  });

  if (!resource || !canAccessResource(resource, user)) {
    return null;
  }
  return resource;
}
