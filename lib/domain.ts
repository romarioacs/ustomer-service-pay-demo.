import {
  CaseStatus,
  GateStatus,
  type Case,
  type CaseGate,
  SlaRisk,
  StageCode,
  TaskStatus,
  type Task,
  type Document,
} from "@prisma/client";
import { differenceInDays } from "date-fns";
import { STAGES } from "@/lib/constants";

export const STAGE_ORDER = STAGES.map((s) => s.code as StageCode);

const HARD_STOP_CODES = ["TRAZABILIDAD_CRM", "UPBC", "KYC_OK"];

const STAGE_GATE_REQUIREMENTS: Record<StageCode, string[]> = {
  A: ["TRAZABILIDAD_CRM"],
  B: ["QA_DOCUMENTAL"],
  C: ["DECISION_LVGE_FV"],
  D: ["UPBC", "AUT_BANCARIA_LVGE", "AUT_BANCARIA_FV", "AUT_BANCARIA_CAMBIOS", "NUMERO_SERIE"],
  E: ["CONTRATO_FIRMADO"],
  F: ["SIP2000_CODIGO_SIP"],
  G: ["KYC_OK"],
  H: ["SOLICITUD_VT_SOLUCIONES", "TIPO_INTEGRACION_OK", "VT_PRODUCTO_OK"],
  I: ["SOLICITUD_INSTALACIONES", "CITA_INSTALACION_AGENDADA", "VT_INSTALACIONES_OK"],
  J: ["TTM_COMPLETA", "SM_LANZADO", "SIP2000_CODIGO_SIP", "AUT_BANCARIA_LVGE", "AUT_BANCARIA_FV", "AUT_BANCARIA_CAMBIOS", "NUMERO_SERIE"],
  K: ["INSTALACION_OK"],
  L: ["PRODUCCION_OK"],
};

const GATE_DOC_REQUIREMENTS = [
  "CONTRATO_FIRMADO",
  "TTM_COMPLETA",
  "SM_LANZADO",
  "AUT_BANCARIA_LVGE",
  "AUT_BANCARIA_FV",
  "AUT_BANCARIA_CAMBIOS",
];

function isGateNaAllowedForProgress(
  gateCode: string,
  c: Pick<Case, "fv" | "banco">,
) {
  // Regla de negocio: FV en Santander/BBVA puede quedar en N/A.
  if (gateCode === "AUT_BANCARIA_FV") {
    return c.fv && (c.banco === "Santander" || c.banco === "BBVA");
  }
  return false;
}

const STAGE_TASK_MIN: Partial<Record<StageCode, number>> = {
  J: 1,
  K: 1,
  L: 1,
};

export function stageIndex(stage: StageCode) {
  return STAGE_ORDER.indexOf(stage);
}

export function nextStage(stage: StageCode): StageCode | null {
  const idx = stageIndex(stage);
  if (idx < 0 || idx === STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[idx + 1];
}

export function gateApplies(
  gateCode: string,
  c: Pick<Case, "lvge" | "fv" | "integrationRequired" | "installationRequired" | "numeroSerieRequired" | "banco" | "autBancariaCambios" | "integrationType">,
) {
  const serialByBankAndFv = c.fv && (c.banco === "CaixaBank" || c.banco === "Sabadell");
  if (gateCode === "UPBC") return c.lvge || c.fv || c.autBancariaCambios;
  if (gateCode === "AUT_BANCARIA_LVGE") return c.lvge;
  if (gateCode === "AUT_BANCARIA_FV") return c.fv;
  if (gateCode === "AUT_BANCARIA_CAMBIOS") return c.autBancariaCambios;
  if (gateCode === "NUMERO_SERIE") return serialByBankAndFv;
  if (gateCode === "SOLICITUD_VT_SOLUCIONES") return true;
  if (gateCode === "TIPO_INTEGRACION_OK") return true;
  if (gateCode === "VT_PRODUCTO_OK") return true;
  if (gateCode === "SOLICITUD_INSTALACIONES") return true;
  if (gateCode === "CITA_INSTALACION_AGENDADA") return true;
  if (gateCode === "VT_INSTALACIONES_OK") return true;
  if (gateCode === "INSTALACION_OK") return true;
  return true;
}

export function fvBankWarning(c: Pick<Case, "banco" | "fv">) {
  if (!c.fv) return null;
  if (c.banco === "Santander" || c.banco === "BBVA") {
    return "Santander y BBVA no emiten FV. AUT_BANCARIA_FV debe quedar N/A o KO justificado.";
  }
  return null;
}

export function unresolvedHardStops(
  c: Pick<Case, "lvge" | "fv" | "integrationRequired" | "installationRequired" | "numeroSerieRequired" | "banco" | "autBancariaCambios" | "integrationType">,
  caseGates: Array<CaseGate & { gate: { code: string } }>,
) {
  const unresolved: string[] = [];

  for (const code of HARD_STOP_CODES) {
    if (!gateApplies(code, c)) continue;
    const g = caseGates.find((x) => x.gate.code === code);
    if (!g || g.status === GateStatus.PENDIENTE || g.status === GateStatus.KO) {
      unresolved.push(code);
    }
  }

  return unresolved;
}

export function computeProgress(
  c: Pick<Case, "etapa" | "lvge" | "fv" | "integrationRequired" | "installationRequired" | "numeroSerieRequired" | "banco" | "autBancariaCambios" | "integrationType">,
  caseGates: Array<CaseGate & { gate: { code: string } }>,
  docs: Pick<Document, "gateCode" | "requirementKey">[] = [],
) {
  const stageWeight = ((stageIndex(c.etapa) + 1) / STAGE_ORDER.length) * 60;
  const applicable = caseGates.filter((g) => gateApplies(g.gate.code, c));
  const completedGates = applicable.filter((g) => {
    if (g.status === GateStatus.OK) return true;
    if (g.status !== GateStatus.NA) return false;
    return isGateNaAllowedForProgress(g.gate.code, c);
  }).length;
  const gateWeight = applicable.length
    ? (completedGates / applicable.length) * 30
    : 30;

  const requiredDocGates = GATE_DOC_REQUIREMENTS.filter((gateCode) => {
    if (!gateApplies(gateCode, c)) return false;
    const gate = caseGates.find((g) => g.gate.code === gateCode);
    if (gate?.status === GateStatus.NA && isGateNaAllowedForProgress(gateCode, c)) {
      return false;
    }
    return true;
  });
  const completedDocs = requiredDocGates.filter((gateCode) =>
    docs.some((d) => d.gateCode === gateCode || d.requirementKey === gateCode),
  ).length;
  const docWeight = requiredDocGates.length
    ? (completedDocs / requiredDocGates.length) * 10
    : 10;

  return Math.min(100, Math.round(stageWeight + gateWeight + docWeight));
}

export function inferSlaRisk(c: Pick<Case, "createdAt">, blocked: boolean, tasks: Task[]) {
  if (blocked) return SlaRisk.ALTO;

  const overdue = tasks.filter((t) =>
    t.dueDate ? new Date(t.dueDate).getTime() < Date.now() && t.status !== TaskStatus.COMPLETADA : false,
  ).length;

  if (overdue > 0) return SlaRisk.ALTO;

  const ageDays = differenceInDays(new Date(), new Date(c.createdAt));
  if (ageDays >= 15) return SlaRisk.ALTO;
  if (ageDays >= 7) return SlaRisk.MEDIO;
  return SlaRisk.BAJO;
}

export function resolveCaseStatus(
  c: Pick<Case, "etapa" | "lvge" | "fv" | "integrationRequired" | "installationRequired" | "numeroSerieRequired" | "banco" | "autBancariaCambios" | "integrationType">,
  caseGates: Array<CaseGate & { gate: { code: string } }>,
) {
  const blocked = unresolvedHardStops(c, caseGates).length > 0;
  if (blocked) return CaseStatus.BLOQUEADO;

  const prod = caseGates.find((g) => g.gate.code === "PRODUCCION_OK");
  if (c.etapa === StageCode.L && prod?.status === GateStatus.OK) {
    return CaseStatus.COMPLETADO;
  }

  return CaseStatus.EN_CURSO;
}

export function checkDoD(
  c: Pick<Case, "etapa" | "lvge" | "fv" | "integrationRequired" | "installationRequired" | "numeroSerieRequired" | "banco" | "autBancariaCambios" | "integrationType">,
  caseGates: Array<CaseGate & { gate: { code: string } }>,
  docs: Document[],
  tasks: Task[],
) {
  const requiredGates = STAGE_GATE_REQUIREMENTS[c.etapa] ?? [];
  const missing: string[] = [];

  for (const gateCode of requiredGates) {
    if (!gateApplies(gateCode, c)) continue;
    const gate = caseGates.find((g) => g.gate.code === gateCode);
    if (!gate || (gate.status !== GateStatus.OK && gate.status !== GateStatus.NA)) {
      missing.push(`Gate ${gateCode}`);
    }
  }

  const requiredDocs = requiredGates.filter((gateCode) => GATE_DOC_REQUIREMENTS.includes(gateCode));
  for (const gateCode of requiredDocs) {
    if (!gateApplies(gateCode, c)) continue;
    const gate = caseGates.find((g) => g.gate.code === gateCode);
    if (gate?.status === GateStatus.NA) continue;
    const hasDoc = docs.some((d) => d.gateCode === gateCode);
    if (!hasDoc) {
      missing.push(`Documento obligatorio ${gateCode}`);
    }
  }

  if (c.etapa === StageCode.D && c.autBancariaCambios) {
    const hasChangesDoc = docs.some((d) => d.gateCode === "AUT_BANCARIA_CAMBIOS" || d.requirementKey === "AUT_BANCARIA_CAMBIOS");
    if (!hasChangesDoc) {
      missing.push("Documento obligatorio AUT_BANCARIA_CAMBIOS");
    }
  }

  if (c.etapa === StageCode.H && c.integrationRequired && !c.integrationType) {
    missing.push("Tipo de integración no definido");
  }

  // Validaciones críticas antes de instalación.
  if (c.etapa === StageCode.J && c.installationRequired) {
    const preInstallGates = [
      "UPBC",
      "SIP2000_CODIGO_SIP",
      "AUT_BANCARIA_LVGE",
      "AUT_BANCARIA_FV",
      "AUT_BANCARIA_CAMBIOS",
      "NUMERO_SERIE",
      "KYC_OK",
      "SOLICITUD_VT_SOLUCIONES",
      "TIPO_INTEGRACION_OK",
      "VT_PRODUCTO_OK",
      "SOLICITUD_INSTALACIONES",
      "CITA_INSTALACION_AGENDADA",
      "VT_INSTALACIONES_OK",
    ];
    for (const gateCode of preInstallGates) {
      if (!gateApplies(gateCode, c)) continue;
      const gate = caseGates.find((g) => g.gate.code === gateCode);
      if (!gate || (gate.status !== GateStatus.OK && gate.status !== GateStatus.NA)) {
        missing.push(`Pre-instalación ${gateCode}`);
      }
    }
  }

  const minTasks = STAGE_TASK_MIN[c.etapa] ?? 0;
  const completedTasks = tasks.filter((t) => t.status === TaskStatus.COMPLETADA).length;
  if (completedTasks < minTasks) {
    missing.push(`Tareas completadas (${completedTasks}/${minTasks})`);
  }

  return {
    ok: missing.length === 0,
    missing,
  };
}
