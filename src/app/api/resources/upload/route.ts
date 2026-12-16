import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import type {
  AnswerType,
  ExamMode,
  PaperType,
  ResourceType,
  Semester,
} from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import {
  computeImageSetSha256,
  computeSha256,
  getFileExt,
  isJpegMagic,
  isPngMagic,
  MAX_IMAGE_COUNT,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_SIZE_MB,
  validateMarkdownBuffer,
  validateOoxmlBuffer,
  validatePdfBuffer,
} from "@/lib/file-check";
import {
  convertOfficeToPdf,
  mergeImagesToPdf,
  type ImageInputItem,
} from "@/lib/preview-converter";
import { prisma } from "@/lib/prisma";
import { getStorageAdapter } from "@/lib/storage";

const VALID_SEMESTERS = new Set<Semester>(["FIRST", "SECOND", "ANY"]);
const VALID_RESOURCE_TYPES = new Set<ResourceType>([
  "FINAL_EXAM",
  "FINAL_RECALL",
  "MIDTERM_EXAM",
  "MOCK_EXAM",
  "REVIEW_NOTES",
  "LAB_REPORT",
  "SLIDES",
]);
const VALID_ANSWER_TYPES = new Set<AnswerType>(["NONE", "STUDENT", "OFFICIAL"]);
const VALID_PAPER_TYPES = new Set<PaperType>(["A", "B", "GENERAL"]);
const VALID_EXAM_MODES = new Set<ExamMode>([
  "CLOSED_BOOK",
  "OPEN_BOOK",
  "COMPUTER",
  "NOT_APPLICABLE",
]);

function readFormString(form: FormData, key: string): string {
  const val = form.get(key);
  return typeof val === "string" ? val.trim() : "";
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再上传资料" }, { status: 401 });
  }

  const rawContentLength = Number(request.headers.get("content-length"));
  if (
    Number.isFinite(rawContentLength) &&
    rawContentLength > MAX_UPLOAD_BYTES + 2 * 1024 * 1024
  ) {
    return NextResponse.json(
      { error: `上传文件总大小不能超过 ${MAX_UPLOAD_SIZE_MB} MB` },
      { status: 413 }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "请使用 multipart/form-data 上传文件" },
      { status: 400 }
    );
  }

  const rawFiles = form
    .getAll("files")
    .filter((item): item is File => item instanceof File && item.size > 0);

  if (rawFiles.length === 0) {
    return NextResponse.json({ error: "请至少选择一个文件" }, { status: 400 });
  }

  const totalSize = rawFiles.reduce((acc, f) => acc + f.size, 0);
  if (totalSize > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: `上传文件总大小不能超过 ${MAX_UPLOAD_SIZE_MB} MB` },
      { status: 400 }
    );
  }

  // 元数据校验（严禁包含任课老师字段）
  const title = readFormString(form, "title");
  const description = readFormString(form, "description") || null;
  const academicYear = readFormString(form, "academicYear");
  const semester = (readFormString(form, "semester") || "ANY") as Semester;
  const resourceType = readFormString(form, "resourceType") as ResourceType;
  const answerType = (readFormString(form, "answerType") || "NONE") as AnswerType;
  const paperType = (readFormString(form, "paperType") || "GENERAL") as PaperType;
  const examMode = (readFormString(form, "examMode") ||
    "NOT_APPLICABLE") as ExamMode;

  if (!title || title.length > 120) {
    return NextResponse.json(
      { error: "请填写资料标题（1 到 120 个字符）" },
      { status: 400 }
    );
  }
  if (description && description.length > 500) {
    return NextResponse.json(
      { error: "补充说明不能超过 500 个字符" },
      { status: 400 }
    );
  }
  if (!academicYear || academicYear.length > 24) {
    return NextResponse.json({ error: "请选择或填写学年" }, { status: 400 });
  }
  if (!VALID_SEMESTERS.has(semester)) {
    return NextResponse.json({ error: "学期参数无效" }, { status: 400 });
  }
  if (!VALID_RESOURCE_TYPES.has(resourceType)) {
    return NextResponse.json({ error: "资料类型无效" }, { status: 400 });
  }
  if (!VALID_ANSWER_TYPES.has(answerType)) {
    return NextResponse.json({ error: "答案情况参数无效" }, { status: 400 });
  }
  if (!VALID_PAPER_TYPES.has(paperType)) {
    return NextResponse.json({ error: "试卷卷别参数无效" }, { status: 400 });
  }
  if (!VALID_EXAM_MODES.has(examMode)) {
    return NextResponse.json({ error: "考试形式参数无效" }, { status: 400 });
  }

  // 课程选择或新课申请校验
  const courseIdInput = readFormString(form, "courseId");
  const isNewCourseMode = readFormString(form, "requestNewCourse") === "true";
  const schoolIdInput = readFormString(form, "schoolId");
  const campusIdInput = readFormString(form, "campusId") || null;
  const majorIdInput = readFormString(form, "majorId") || null;
  const newCourseName = readFormString(form, "newCourseName");
  const newCourseAliasesRaw = readFormString(form, "newCourseAliases");
  const newCourseIsPublicBase =
    readFormString(form, "newCourseIsPublicBase") === "true";

  let targetSchoolId = schoolIdInput;
  let targetCampusId: string | null = campusIdInput;
  let targetCourseId = courseIdInput;

  if (!isNewCourseMode) {
    if (!courseIdInput) {
      return NextResponse.json({ error: "请选择归属课程" }, { status: 400 });
    }
    const existingCourse = await prisma.course.findUnique({
      where: { id: courseIdInput },
      select: { id: true, schoolId: true, campusId: true },
    });
    if (!existingCourse) {
      return NextResponse.json({ error: "所选课程不存在" }, { status: 404 });
    }
    targetSchoolId = existingCourse.schoolId;
    targetCampusId = existingCourse.campusId;
  } else {
    if (!newCourseName || newCourseName.length > 60) {
      return NextResponse.json(
        { error: "请填写申请补充的课程名称（1~60 字）" },
        { status: 400 }
      );
    }
    const school = targetSchoolId
      ? await prisma.school.findUnique({ where: { id: targetSchoolId } })
      : await prisma.school.findFirst({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        });
    if (!school) {
      return NextResponse.json({ error: "所选学校不存在" }, { status: 400 });
    }
    targetSchoolId = school.id;
    if (campusIdInput) {
      const campus = await prisma.campus.findUnique({
        where: { id: campusIdInput },
        select: { schoolId: true },
      });
      if (!campus || campus.schoolId !== targetSchoolId) {
        return NextResponse.json({ error: "所选校区无效" }, { status: 400 });
      }
    }
    if (majorIdInput) {
      const major = await prisma.major.findUnique({
        where: { id: majorIdInput },
        select: { schoolId: true },
      });
      if (!major || major.schoolId !== targetSchoolId) {
        return NextResponse.json({ error: "所选专业无效" }, { status: 400 });
      }
    }
  }

  // 文件分类、魔数校验与哈希计算
  const firstExt = getFileExt(rawFiles[0].name);
  const isImageUpload = rawFiles.every((f) => {
    const ext = getFileExt(f.name);
    return ext === "jpg" || ext === "jpeg" || ext === "png";
  });

  let fileHash = "";
  let originalFileName = rawFiles[0].name;
  let finalExt = firstExt;
  let finalMime = rawFiles[0].type || "application/octet-stream";
  let finalFileSize = totalSize;
  let storageBuffer: Buffer;
  let previewPdfBuffer: Buffer | null = null;
  let pageCount: number | null = null;
  let previewPending = false;

  if (isImageUpload) {
    if (rawFiles.length > MAX_IMAGE_COUNT) {
      return NextResponse.json(
        { error: `图片集单次最多上传 ${MAX_IMAGE_COUNT} 张图片` },
        { status: 400 }
      );
    }
    const imageItems: ImageInputItem[] = [];
    const imageBuffers: Buffer[] = [];
    for (const file of rawFiles) {
      const ext = getFileExt(file.name);
      const buf = Buffer.from(await file.arrayBuffer());
      if (ext === "png") {
        if (!isPngMagic(buf)) {
          return NextResponse.json(
            { error: `文件 ${file.name} 不是有效的 PNG 图片` },
            { status: 400 }
          );
        }
        imageItems.push({ buffer: buf, kind: "png" });
      } else {
        if (!isJpegMagic(buf)) {
          return NextResponse.json(
            { error: `文件 ${file.name} 不是有效的 JPG 图片` },
            { status: 400 }
          );
        }
        imageItems.push({ buffer: buf, kind: "jpg" });
      }
      imageBuffers.push(buf);
    }

    fileHash = computeImageSetSha256(imageBuffers);
    const dup = await prisma.resource.findUnique({
      where: { fileHash },
      select: { id: true, title: true, status: true },
    });
    if (dup) {
      return NextResponse.json(
        {
          error: "公共库中已存在完全相同的图片集，请勿重复上传",
          ...(dup.status === "PUBLISHED" ? { existingResource: dup } : {}),
        },
        { status: 409 }
      );
    }

    let merged: { pdfBuffer: Buffer; pageCount: number };
    try {
      merged = await mergeImagesToPdf(imageItems);
    } catch {
      return NextResponse.json(
        { error: "图片文件已损坏或格式不受支持，请重新保存后再上传" },
        { status: 400 }
      );
    }
    storageBuffer = merged.pdfBuffer;
    previewPdfBuffer = merged.pdfBuffer;
    pageCount = merged.pageCount;
    finalExt = "pdf";
    finalMime = "application/pdf";
    finalFileSize = merged.pdfBuffer.length;
    originalFileName = `${title}.pdf`;
  } else {
    if (rawFiles.length > 1) {
      return NextResponse.json(
        { error: "文档类资料每次仅支持上传 1 份 PDF、DOCX、PPTX 或 MD" },
        { status: 400 }
      );
    }

    const isMdExt = firstExt === "md" || firstExt === "markdown";
    if (
      firstExt !== "pdf" &&
      firstExt !== "docx" &&
      firstExt !== "pptx" &&
      !isMdExt
    ) {
      return NextResponse.json(
        { error: "仅支持上传 PDF、DOCX、PPTX、MD 文档或 JPG/PNG 图片集" },
        { status: 400 }
      );
    }

    const file = rawFiles[0];
    const buf = Buffer.from(await file.arrayBuffer());

    if (firstExt === "pdf") {
      const check = await validatePdfBuffer(buf);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      pageCount = check.pageCount;
      finalMime = "application/pdf";
      previewPdfBuffer = buf;
    } else if (isMdExt) {
      const mdCheck = validateMarkdownBuffer(buf);
      if (!mdCheck.ok) {
        return NextResponse.json({ error: mdCheck.error }, { status: 400 });
      }
      finalExt = "md";
      finalMime = "text/markdown; charset=utf-8";
    } else {
      const ooxml = await validateOoxmlBuffer(buf, firstExt);
      if (!ooxml.ok) {
        return NextResponse.json({ error: ooxml.error }, { status: 400 });
      }
      finalMime =
        firstExt === "docx"
          ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          : "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    }

    fileHash = computeSha256(buf);
    const dup = await prisma.resource.findUnique({
      where: { fileHash },
      select: { id: true, title: true, status: true },
    });
    if (dup) {
      return NextResponse.json(
        {
          error: "公共库中已存在完全相同的文件，请勿重复上传",
          ...(dup.status === "PUBLISHED" ? { existingResource: dup } : {}),
        },
        { status: 409 }
      );
    }

    storageBuffer = buf;

    if (firstExt === "docx" || firstExt === "pptx") {
      const converted = await convertOfficeToPdf(buf, file.name);
      if (converted.ok) {
        previewPdfBuffer = converted.pdfBuffer;
        pageCount = converted.pageCount;
      } else {
        previewPending = true;
      }
    }
  }

  // 写入对象存储
  const storage = getStorageAdapter();
  const now = new Date();
  const ym = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const fileUid = randomUUID();
  const storageKey = `uploads/${ym}/${fileUid}.${finalExt}`;
  let previewPdfKey: string | null = null;

  const uploadedKeys: string[] = [];
  try {
    await storage.putObject(storageKey, storageBuffer, {
      contentType: finalMime,
    });
    uploadedKeys.push(storageKey);

    if (finalExt === "pdf") {
      previewPdfKey = storageKey;
    } else if (previewPdfBuffer) {
      previewPdfKey = `previews/${ym}/${fileUid}.pdf`;
      await storage.putObject(previewPdfKey, previewPdfBuffer, {
        contentType: "application/pdf",
      });
      uploadedKeys.push(previewPdfKey);
    }

    const created = await prisma.$transaction(async (tx) => {
      let courseRequestCreated = false;
      if (isNewCourseMode) {
        const aliases = newCourseAliasesRaw
          .split(/[,，、\s]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8);
        const reqCode = `REQ-${Date.now().toString(36).toUpperCase()}`;
        const newCourse = await tx.course.create({
          data: {
            schoolId: targetSchoolId,
            campusId: newCourseIsPublicBase ? null : targetCampusId,
            code: reqCode,
            name: newCourseName,
            aliases,
            isPublicBase: newCourseIsPublicBase,
            isApproved: false,
          },
        });
        if (majorIdInput) {
          await tx.courseMajor.create({
            data: { courseId: newCourse.id, majorId: majorIdInput },
          });
        }
        targetCourseId = newCourse.id;
        courseRequestCreated = true;
      }

      const resource = await tx.resource.create({
        data: {
          schoolId: targetSchoolId,
          campusId: targetCampusId,
          courseId: targetCourseId,
          uploaderId: user.id,
          title,
          description,
          academicYear,
          semester,
          resourceType,
          answerType,
          paperType,
          examMode,
          originalFileName,
          fileExt: finalExt,
          mimeType: finalMime,
          fileSize: finalFileSize,
          fileHash,
          storageKey,
          previewPdfKey,
          pageCount,
          status: "PENDING",
        },
        select: {
          id: true,
          title: true,
          status: true,
          fileExt: true,
          fileSize: true,
          pageCount: true,
          previewPdfKey: true,
          createdAt: true,
        },
      });

      return { resource, courseRequestCreated };
    });

    revalidateTag("catalog");

    return NextResponse.json(
      {
        resource: created.resource,
        previewReady:
          Boolean(created.resource.previewPdfKey) ||
          created.resource.fileExt === "md",
        previewPending,
        courseRequestCreated: created.courseRequestCreated,
      },
      { status: 201 }
    );
  } catch (error) {
    for (const key of uploadedKeys) {
      await storage.deleteObject(key).catch(() => null);
    }
    if ((error as { code?: string })?.code === "P2002") {
      return NextResponse.json(
        { error: "公共库中已存在完全相同的文件，请勿重复上传" },
        { status: 409 }
      );
    }
    console.error("[resources/upload] error:", error);
    return NextResponse.json(
      { error: "资料保存失败，请稍后重试" },
      { status: 500 }
    );
  }
}
