import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser, denyIfNoPermission } from "@/lib/http";
import { toCsv } from "@/lib/utils";
import { computeProgress } from "@/lib/domain";

export async function GET() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;

  const denied = denyIfNoPermission(auth.permissions, "export.csv");
  if (denied) return denied;

  const cases = await prisma.case.findMany({
    include: {
      owner: true,
      caseGates: { include: { gate: true } },
      documents: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const csv = toCsv(
    cases.map((c) => ({
      code: c.code,
      cliente: c.cliente,
      banco: c.banco,
      modalidad: c.modalidad,
      owner: c.owner.name,
      etapa: c.etapa,
      status: c.status,
      prioridad: c.prioridad,
      slaRisk: c.slaRisk,
      progress: computeProgress(c, c.caseGates, c.documents),
      createdAt: c.createdAt.toISOString(),
    })),
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="prosecurepay_cases_${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
