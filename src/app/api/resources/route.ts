import { NextRequest, NextResponse } from "next/server";
import { queryPublishedResources } from "@/lib/catalog";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const result = await queryPublishedResources({
      q: sp.get("q") ?? undefined,
      schoolCode: sp.get("school") ?? undefined,
      campusId: sp.get("campus") ?? undefined,
      collegeId: sp.get("college") ?? undefined,
      majorId: sp.get("major") ?? undefined,
      courseId: sp.get("course") ?? undefined,
      scope: sp.get("scope") ?? undefined,
      academicYear: sp.get("academicYear") ?? undefined,
      semester: sp.get("semester") ?? undefined,
      resourceType: sp.get("resourceType") ?? undefined,
      answerType: sp.get("answerType") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      page: Number(sp.get("page")) || 1,
      pageSize: Number(sp.get("pageSize")) || 12,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[api/resources] error:", error);
    return NextResponse.json(
      { error: "检索资料失败，请稍后重试" },
      { status: 500 }
    );
  }
}
