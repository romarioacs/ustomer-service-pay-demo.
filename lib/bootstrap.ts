import { RoleCode } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { STAGES } from "@/lib/constants";
import { computeProgress } from "@/lib/domain";

export async function getBootstrapData(userId: string, role: RoleCode) {
  const where = role === RoleCode.CLIENT ? { clientUserId: userId } : {};

  const [casesRaw, notifications, outbox, users, slaConfigs] = await Promise.all([
    prisma.case.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true, email: true, role: true } },
        clientUser: { select: { id: true, name: true, email: true } },
        caseGates: { include: { gate: true } },
        tasks: { orderBy: { dueDate: "asc" } },
        interactions: { orderBy: { createdAt: "desc" }, take: 20, include: { author: true } },
        alerts: { orderBy: { createdAt: "desc" } },
        documents: { orderBy: { createdAt: "desc" }, include: { uploadedBy: true } },
        messages: { orderBy: { createdAt: "desc" }, include: { author: true }, take: 40 },
        outboxEmails: { orderBy: { createdAt: "desc" }, take: 20, include: { createdBy: true } },
        auditLogs: { orderBy: { createdAt: "desc" }, take: 50, include: { user: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    role === RoleCode.CSM || role === RoleCode.SUP
      ? prisma.outboxEmail.findMany({
          orderBy: { createdAt: "desc" },
          take: 100,
          include: { case: true, createdBy: true },
        })
      : Promise.resolve([]),
    role === RoleCode.CSM || role === RoleCode.SUP
      ? prisma.user.findMany({
          where: { role: { code: { in: [RoleCode.CSD, RoleCode.CSM] } } },
          select: { id: true, name: true, email: true, role: true },
        })
      : Promise.resolve([]),
    prisma.slaConfig.findMany({ orderBy: { dayOffset: "asc" } }),
  ]);

  const cases = casesRaw.map((c) => ({
    ...c,
    progress: computeProgress(c, c.caseGates, c.documents),
  }));

  return {
    stages: STAGES,
    cases,
    notifications,
    outbox,
    users,
    slaConfigs,
  };
}
