import { NextResponse } from "next/server";
import { getCatalogData } from "@/lib/catalog";

export async function GET() {
  try {
    const data = await getCatalogData();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[api/catalog] error:", error);
    return NextResponse.json(
      { error: "获取课程目录失败" },
      { status: 500 }
    );
  }
}
