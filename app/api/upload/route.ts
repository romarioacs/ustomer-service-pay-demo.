import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { StageCode } from "@prisma/client";
import { getBootstrapData } from "@/lib/bootstrap";
import { requireApiUser } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/service";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;

  const formData = await req.formData();
  const caseId = String(formData.get("caseId") || "");
  const stage = String(formData.get("stage") || "A") as StageCode;
  const type = String(formData.get("type") || "Adjunto");
  const requirementKey = String(formData.get("requirementKey") || "").trim();
  const gateCode = String(formData.get("gateCode") || "").trim();
  const comment = String(formData.get("comment") || "");
  const file = formData.get("file");

  if (!caseId || !(file instanceof File)) {
    return NextResponse.json({ error: "Archivo y caseId son requeridos" }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  const uploadsDir = join(process.cwd(), "uploads", caseId);
  await mkdir(uploadsDir, { recursive: true });

  const safeName = `${Date.now()}-${file.name.replaceAll(/[^a-zA-Z0-9._-]/g, "_")}`;
  const filePath = join(uploadsDir, safeName);
  await writeFile(filePath, buffer);

  await prisma.document.create({
    data: {
      caseId,
      stage,
      requirementKey: requirementKey || undefined,
      gateCode: gateCode || undefined,
      type,
      comment: comment || undefined,
      fileName: file.name,
      filePath,
      uploadedById: auth.user.id,
    },
  });

  await logAudit({
    userId: auth.user.id,
    caseId,
    entity: "document",
    action: "upload",
    payload: { stage, type, requirementKey, gateCode, fileName: file.name },
  });

  const data = await getBootstrapData(auth.user.id, auth.user.role.code);
  return NextResponse.json({ ok: true, data });
}
