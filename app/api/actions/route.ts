import { NextResponse } from "next/server";
import { GateStatus, InteractionChannel, TaskStatus } from "@prisma/client";
import { z } from "zod";
import { getBootstrapData } from "@/lib/bootstrap";
import { denyIfNoPermission, requireApiUser } from "@/lib/http";
import {
  ackAlert,
  addInteraction,
  advanceStage,
  createMessage,
  createOrUpdateCase,
  createTask,
  reassignCases,
  sendDemoEmail,
  setCaseProcessConfig,
  setBankChangeAuthorization,
  setCodigoSip,
  setGateStatus,
  updateSlaConfig,
  updateTaskStatus,
} from "@/lib/service";

const actionSchema = z.object({
  type: z.string(),
  payload: z.record(z.any()).default({}),
});

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Payload inválido" }, { status: 400 });
  }

  const { type, payload } = parsed.data;

  try {
    if (type === "SET_GATE_STATUS") {
      const denied = denyIfNoPermission(auth.permissions, "gate.update");
      if (denied) return denied;

      await setGateStatus({
        caseId: String(payload.caseId),
        gateCode: String(payload.gateCode),
        status: GateStatus[String(payload.status) as keyof typeof GateStatus],
        evidence: payload.evidence ? String(payload.evidence) : undefined,
        explanation: payload.explanation ? String(payload.explanation) : undefined,
        actor: auth.user,
      });
    } else if (type === "ADVANCE_STAGE") {
      const denied = denyIfNoPermission(auth.permissions, "case.advance");
      if (denied) return denied;
      await advanceStage({ caseId: String(payload.caseId), actor: auth.user });
    } else if (type === "ADD_TASK") {
      const denied = denyIfNoPermission(auth.permissions, "task.manage");
      if (denied) return denied;
      await createTask({
        caseId: String(payload.caseId),
        title: String(payload.title),
        area: String(payload.area || "DEL"),
        dueDate: payload.dueDate ? new Date(String(payload.dueDate)) : undefined,
        assigneeId: payload.assigneeId ? String(payload.assigneeId) : undefined,
        actorId: auth.user.id,
      });
    } else if (type === "UPDATE_TASK_STATUS") {
      const denied = denyIfNoPermission(auth.permissions, "task.manage");
      if (denied) return denied;
      await updateTaskStatus({
        taskId: String(payload.taskId),
        status: TaskStatus[String(payload.status) as keyof typeof TaskStatus],
        actorId: auth.user.id,
      });
    } else if (type === "ADD_INTERACTION") {
      const denied = denyIfNoPermission(auth.permissions, "interaction.write");
      if (denied) return denied;
      await addInteraction({
        caseId: String(payload.caseId),
        actorId: auth.user.id,
        summary: String(payload.summary),
        outcome: payload.outcome ? String(payload.outcome) : undefined,
        nextAction: payload.nextAction ? String(payload.nextAction) : undefined,
        channel: InteractionChannel[String(payload.channel || "LLAMADA") as keyof typeof InteractionChannel],
      });
    } else if (type === "SEND_EMAIL") {
      const denied = denyIfNoPermission(auth.permissions, "outbox.send");
      if (denied) return denied;
      await sendDemoEmail({
        caseId: String(payload.caseId),
        actor: auth.user,
        to: String(payload.to),
        template: String(payload.template || "CUSTOM") as "CUSTOM",
        subject: String(payload.subject),
        body: String(payload.body),
      });
    } else if (type === "ACK_ALERT") {
      const denied = denyIfNoPermission(auth.permissions, "case.view");
      if (denied) return denied;
      await ackAlert(String(payload.alertId), auth.user.id, Boolean(payload.escalate));
    } else if (type === "CREATE_OR_UPDATE_CASE") {
      const denied = denyIfNoPermission(auth.permissions, payload.caseId ? "case.edit" : "case.create");
      if (denied) return denied;
      await createOrUpdateCase({
        actorId: auth.user.id,
        caseId: payload.caseId ? String(payload.caseId) : undefined,
        payload: {
          cliente: String(payload.cliente),
          banco: String(payload.banco),
          modalidad: String(payload.modalidad),
          ownerId: String(payload.ownerId),
          lvge: Boolean(payload.lvge),
          fv: Boolean(payload.fv),
          integrationRequired: Boolean(payload.integrationRequired),
          integrationType: payload.integrationType ? String(payload.integrationType) : null,
          installationRequired: Boolean(payload.installationRequired),
          numeroSerieRequired: Boolean(payload.numeroSerieRequired),
          autBancariaCambios: Boolean(payload.autBancariaCambios),
          nextAction: payload.nextAction ? String(payload.nextAction) : undefined,
        },
      });
    } else if (type === "REASSIGN_CASES") {
      const denied = denyIfNoPermission(auth.permissions, "case.reassign");
      if (denied) return denied;
      await reassignCases({
        caseIds: (payload.caseIds as unknown[]).map(String),
        ownerId: String(payload.ownerId),
        actorId: auth.user.id,
      });
    } else if (type === "UPDATE_SLA_CONFIG") {
      const denied = denyIfNoPermission(auth.permissions, "sla.config");
      if (denied) return denied;
      await updateSlaConfig({
        code: String(payload.code),
        dayOffset: Number(payload.dayOffset),
        actorId: auth.user.id,
      });
    } else if (type === "ADD_MESSAGE") {
      const denied = denyIfNoPermission(auth.permissions, "message.external");
      if (denied) return denied;
      await createMessage({
        caseId: String(payload.caseId),
        userId: auth.user.id,
        body: String(payload.body),
        internal: Boolean(payload.internal),
      });
    } else if (type === "SET_CODIGO_SIP") {
      const denied = denyIfNoPermission(auth.permissions, "case.edit");
      if (denied) return denied;
      await setCodigoSip({
        caseId: String(payload.caseId),
        codigoSip: String(payload.codigoSip),
        actorId: auth.user.id,
      });
    } else if (type === "SET_BANK_CHANGE_AUTH") {
      const denied = denyIfNoPermission(auth.permissions, "case.edit");
      if (denied) return denied;
      await setBankChangeAuthorization({
        caseId: String(payload.caseId),
        required: Boolean(payload.required),
        actorId: auth.user.id,
      });
    } else if (type === "SET_PROCESS_CONFIG") {
      const denied = denyIfNoPermission(auth.permissions, "case.edit");
      if (denied) return denied;
      await setCaseProcessConfig({
        caseId: String(payload.caseId),
        lvge: Boolean(payload.lvge),
        fv: Boolean(payload.fv),
        autBancariaCambios: Boolean(payload.autBancariaCambios),
        integrationType: payload.integrationType ? String(payload.integrationType) : null,
        actorId: auth.user.id,
      });
    } else {
      return NextResponse.json({ error: "Acción no soportada" }, { status: 400 });
    }

    const data = await getBootstrapData(auth.user.id, auth.user.role.code);
    return NextResponse.json({
      ok: true,
      user: {
        id: auth.user.id,
        name: auth.user.name,
        email: auth.user.email,
        role: auth.user.role.code,
        roleLabel: auth.user.role.label,
      },
      permissions: auth.permissions,
      ...data,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error interno";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
