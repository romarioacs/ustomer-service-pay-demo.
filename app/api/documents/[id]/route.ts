import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/http";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;

  const { id } = await params;
  const doc = await prisma.document.findUnique({
    where: { id },
    include: { case: true },
  });

  if (!doc) {
    return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
  }

  if (auth.user.role.code === "CLIENT" && doc.case.clientUserId !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!doc.filePath) {
    return NextResponse.json({ error: "Documento sin archivo" }, { status: 404 });
  }

  const bytes = await readFile(doc.filePath);
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `inline; filename="${basename(doc.fileName)}"`,
    },
  });
}
