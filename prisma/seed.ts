import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  CaseStatus,
  GateStatus,
  InteractionChannel,
  MessageDirection,
  OutboxStatus,
  Priority,
  PrismaClient,
  RoleCode,
  Severity,
  SlaRisk,
  StageCode,
  TaskStatus,
} from "@prisma/client";
import { GATES, SLA_DEFAULTS } from "../lib/constants";
import { rolePermissions } from "../lib/rbac";
import { computeProgress } from "../lib/domain";

const prisma = new PrismaClient();

type SeedCase = {
  code: string;
  cliente: string;
  banco: string;
  modalidad: string;
  ownerEmail: string;
  clientEmail?: string;
  lvge: boolean;
  fv: boolean;
  integrationRequired: boolean;
  integrationType?: string;
  installationRequired: boolean;
  numeroSerieRequired: boolean;
  autBancariaCambios?: boolean;
  etapa: StageCode;
  status: CaseStatus;
  prioridad: Priority;
  slaRisk: SlaRisk;
  nextAction: string;
  createdAt: string;
  gates: Partial<Record<string, GateStatus>>;
  tasks: Array<{ title: string; area: string; dueOffsetDays: number; status?: TaskStatus; priority?: Priority }>;
  alerts: Array<{ severity: Severity; type: string; title: string; description: string; recommendation?: string }>;
  docs: Array<{ stage: StageCode; type: string; fileName: string; comment?: string; requirementKey?: string; gateCode?: string }>;
  interactions: Array<{ summary: string; outcome?: string; nextAction?: string; channel?: InteractionChannel }>;
  messages?: Array<{ body: string; internal: boolean }>;
  outbox?: Array<{ to: string; subject: string; body: string; template?: string }>;
};

const CASES: SeedCase[] = [
  {
    code: "C-001",
    cliente: "Clínica Aurora",
    banco: "CaixaBank",
    modalidad: "Integración API",
    ownerEmail: "romario.csd@demo.local",
    clientEmail: "cliente1@demo.local",
    lvge: true,
    fv: false,
    integrationRequired: true,
    integrationType: "INTEGRACION_SIN_PERIFERICOS",
    installationRequired: false,
    numeroSerieRequired: true,
    etapa: StageCode.G,
    status: CaseStatus.BLOQUEADO,
    prioridad: Priority.ALTA,
    slaRisk: SlaRisk.ALTO,
    nextAction: "Solicitar KYC urgente",
    createdAt: "2026-01-10",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.OK,
      DECISION_LVGE_FV: GateStatus.OK,
      UPBC: GateStatus.OK,
      AUT_BANCARIA_LVGE: GateStatus.OK,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.OK,
      CONTRATO_FIRMADO: GateStatus.OK,
      SIP2000_CODIGO_SIP: GateStatus.OK,
      KYC_OK: GateStatus.PENDIENTE,
      SOLICITUD_VT_SOLUCIONES: GateStatus.PENDIENTE,
      TIPO_INTEGRACION_OK: GateStatus.OK,
      VT_PRODUCTO_OK: GateStatus.PENDIENTE,
      SOLICITUD_INSTALACIONES: GateStatus.PENDIENTE,
      CITA_INSTALACION_AGENDADA: GateStatus.PENDIENTE,
      VT_INSTALACIONES_OK: GateStatus.PENDIENTE,
      TTM_COMPLETA: GateStatus.PENDIENTE,
      SM_LANZADO: GateStatus.PENDIENTE,
      INSTALACION_OK: GateStatus.PENDIENTE,
      PRODUCCION_OK: GateStatus.PENDIENTE,
    },
    tasks: [
      { title: "Solicitar KYC pendiente", area: "COM", dueOffsetDays: -1, priority: Priority.ALTA },
      { title: "Revisar UPBC y evidencias", area: "DEL", dueOffsetDays: 1 },
    ],
    alerts: [
      {
        severity: Severity.HIGH,
        type: "KYC_OK",
        title: "KYC pendiente bloqueante",
        description: "KYC pendiente impide la operación.",
        recommendation: "Enviar recordatorio KYC y escalar si >48h.",
      },
    ],
    docs: [
      { stage: StageCode.B, type: "CIF", fileName: "cif_clinica_aurora.pdf", requirementKey: "QA_DOCUMENTAL", gateCode: "QA_DOCUMENTAL" },
      { stage: StageCode.E, type: "Contrato", fileName: "contrato_mock.pdf", requirementKey: "CONTRATO_FIRMADO", gateCode: "CONTRATO_FIRMADO" },
      { stage: StageCode.F, type: "SIP", fileName: "KYC_link.txt", requirementKey: "SIP2000_CODIGO_SIP", gateCode: "SIP2000_CODIGO_SIP" },
    ],
    interactions: [
      {
        summary: "Llamada con cliente para validar datos KYC",
        outcome: "Pendiente envío de documentación",
        nextAction: "Reintentar mañana",
      },
    ],
    outbox: [
      {
        to: "cliente1@demo.local",
        subject: "Recordatorio KYC pendiente",
        body: "Por favor completar KYC para evitar bloqueo de operación.",
        template: "KYC_PENDIENTE",
      },
    ],
  },
  {
    code: "C-002",
    cliente: "Retail Nova",
    banco: "BBVA",
    modalidad: "Tabla calculadora",
    ownerEmail: "maria.csd@demo.local",
    clientEmail: "cliente2@demo.local",
    lvge: false,
    fv: true,
    integrationRequired: false,
    installationRequired: false,
    numeroSerieRequired: false,
    etapa: StageCode.D,
    status: CaseStatus.EN_CURSO,
    prioridad: Priority.MEDIA,
    slaRisk: SlaRisk.MEDIO,
    nextAction: "Confirmar FV con banco",
    createdAt: "2026-01-15",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.OK,
      DECISION_LVGE_FV: GateStatus.OK,
      UPBC: GateStatus.OK,
      AUT_BANCARIA_LVGE: GateStatus.NA,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.NA,
      CONTRATO_FIRMADO: GateStatus.PENDIENTE,
      SIP2000_CODIGO_SIP: GateStatus.PENDIENTE,
      KYC_OK: GateStatus.PENDIENTE,
      VT_PRODUCTO_OK: GateStatus.PENDIENTE,
      VT_INSTALACIONES_OK: GateStatus.PENDIENTE,
      TTM_COMPLETA: GateStatus.PENDIENTE,
      SM_LANZADO: GateStatus.PENDIENTE,
      INSTALACION_OK: GateStatus.PENDIENTE,
      PRODUCCION_OK: GateStatus.PENDIENTE,
    },
    tasks: [{ title: "Alinear excepción FV en BBVA", area: "BO", dueOffsetDays: 2 }],
    alerts: [
      {
        severity: Severity.MED,
        type: "AUT_BANCARIA_FV_WARNING",
        title: "Warning banco FV",
        description: "BBVA no emite FV; mantener AUT_BANCARIA_FV en N/A con justificación.",
      },
    ],
    docs: [{ stage: StageCode.B, type: "Ficha cliente", fileName: "ficha_cliente_nova.pdf", requirementKey: "QA_DOCUMENTAL", gateCode: "QA_DOCUMENTAL" }],
    interactions: [{ summary: "Email a banco para confirmación de excepción FV", channel: InteractionChannel.EMAIL }],
  },
  {
    code: "C-003",
    cliente: "Hotel Mirador",
    banco: "Santander",
    modalidad: "Instalación física",
    ownerEmail: "romario.csd@demo.local",
    clientEmail: "cliente3@demo.local",
    lvge: true,
    fv: false,
    integrationRequired: false,
    installationRequired: true,
    numeroSerieRequired: false,
    etapa: StageCode.I,
    status: CaseStatus.BLOQUEADO,
    prioridad: Priority.ALTA,
    slaRisk: SlaRisk.ALTO,
    nextAction: "Replanificar VT instalaciones",
    createdAt: "2026-01-05",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.OK,
      DECISION_LVGE_FV: GateStatus.OK,
      UPBC: GateStatus.OK,
      AUT_BANCARIA_LVGE: GateStatus.OK,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.NA,
      CONTRATO_FIRMADO: GateStatus.OK,
      SIP2000_CODIGO_SIP: GateStatus.OK,
      KYC_OK: GateStatus.OK,
      SOLICITUD_VT_SOLUCIONES: GateStatus.PENDIENTE,
      TIPO_INTEGRACION_OK: GateStatus.PENDIENTE,
      VT_PRODUCTO_OK: GateStatus.PENDIENTE,
      SOLICITUD_INSTALACIONES: GateStatus.OK,
      CITA_INSTALACION_AGENDADA: GateStatus.OK,
      VT_INSTALACIONES_OK: GateStatus.KO,
      TTM_COMPLETA: GateStatus.PENDIENTE,
      SM_LANZADO: GateStatus.PENDIENTE,
      INSTALACION_OK: GateStatus.PENDIENTE,
      PRODUCCION_OK: GateStatus.PENDIENTE,
    },
    tasks: [
      { title: "Definir acciones correctivas VT", area: "INST", dueOffsetDays: 1, priority: Priority.ALTA },
      { title: "Coordinar nueva visita técnica", area: "DEL", dueOffsetDays: 2 },
    ],
    alerts: [
      {
        severity: Severity.HIGH,
        type: "VT_INSTALACIONES_OK",
        title: "VT Instalaciones KO",
        description: "VT KO requiere correcciones antes de continuar.",
        recommendation: "Generar informe KO y plan de acción.",
      },
    ],
    docs: [{ stage: StageCode.I, type: "Informe VT KO", fileName: "informe_VT_KO.pdf", requirementKey: "VT_INSTALACIONES_OK", gateCode: "VT_INSTALACIONES_OK" }],
    interactions: [{ summary: "Reunión técnica con instalador", channel: InteractionChannel.REUNION }],
  },
  {
    code: "C-004",
    cliente: "Tech Orion",
    banco: "Sabadell",
    modalidad: "Integración API",
    ownerEmail: "maria.csd@demo.local",
    lvge: false,
    fv: false,
    integrationRequired: true,
    integrationType: "INTEGRACION_CON_PERIFERICOS",
    installationRequired: false,
    numeroSerieRequired: true,
    etapa: StageCode.D,
    status: CaseStatus.EN_CURSO,
    prioridad: Priority.MEDIA,
    slaRisk: SlaRisk.MEDIO,
    nextAction: "Solicitar número de serie",
    createdAt: "2026-01-18",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.OK,
      DECISION_LVGE_FV: GateStatus.OK,
      UPBC: GateStatus.NA,
      AUT_BANCARIA_LVGE: GateStatus.NA,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.PENDIENTE,
      CONTRATO_FIRMADO: GateStatus.OK,
      SIP2000_CODIGO_SIP: GateStatus.PENDIENTE,
      KYC_OK: GateStatus.PENDIENTE,
      SOLICITUD_VT_SOLUCIONES: GateStatus.PENDIENTE,
      TIPO_INTEGRACION_OK: GateStatus.OK,
      VT_PRODUCTO_OK: GateStatus.PENDIENTE,
      SOLICITUD_INSTALACIONES: GateStatus.PENDIENTE,
      CITA_INSTALACION_AGENDADA: GateStatus.PENDIENTE,
      VT_INSTALACIONES_OK: GateStatus.PENDIENTE,
      TTM_COMPLETA: GateStatus.PENDIENTE,
      SM_LANZADO: GateStatus.PENDIENTE,
      INSTALACION_OK: GateStatus.PENDIENTE,
      PRODUCCION_OK: GateStatus.PENDIENTE,
    },
    tasks: [{ title: "Pedir número de serie al banco", area: "BO", dueOffsetDays: -1 }],
    alerts: [
      {
        severity: Severity.MED,
        type: "NUMERO_SERIE",
        title: "Número de serie pendiente",
        description: "No se puede continuar sin número de serie.",
      },
    ],
    docs: [{ stage: StageCode.E, type: "Contrato", fileName: "contrato_mock.pdf", requirementKey: "CONTRATO_FIRMADO", gateCode: "CONTRATO_FIRMADO" }],
    interactions: [{ summary: "Email de solicitud de serie", channel: InteractionChannel.EMAIL }],
  },
  {
    code: "C-005",
    cliente: "Colegio Horizonte",
    banco: "CaixaBank",
    modalidad: "Instalación física",
    ownerEmail: "romario.csd@demo.local",
    lvge: true,
    fv: false,
    integrationRequired: false,
    installationRequired: true,
    numeroSerieRequired: true,
    etapa: StageCode.K,
    status: CaseStatus.EN_CURSO,
    prioridad: Priority.MEDIA,
    slaRisk: SlaRisk.BAJO,
    nextAction: "Confirmar fecha de instalación",
    createdAt: "2025-12-20",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.OK,
      DECISION_LVGE_FV: GateStatus.OK,
      UPBC: GateStatus.OK,
      AUT_BANCARIA_LVGE: GateStatus.OK,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.OK,
      CONTRATO_FIRMADO: GateStatus.OK,
      SIP2000_CODIGO_SIP: GateStatus.OK,
      KYC_OK: GateStatus.OK,
      SOLICITUD_VT_SOLUCIONES: GateStatus.PENDIENTE,
      TIPO_INTEGRACION_OK: GateStatus.PENDIENTE,
      VT_PRODUCTO_OK: GateStatus.PENDIENTE,
      SOLICITUD_INSTALACIONES: GateStatus.OK,
      CITA_INSTALACION_AGENDADA: GateStatus.OK,
      VT_INSTALACIONES_OK: GateStatus.OK,
      TTM_COMPLETA: GateStatus.OK,
      SM_LANZADO: GateStatus.OK,
      INSTALACION_OK: GateStatus.PENDIENTE,
      PRODUCCION_OK: GateStatus.PENDIENTE,
    },
    tasks: [{ title: "Agenda instalación final", area: "INST", dueOffsetDays: 2 }],
    alerts: [],
    docs: [{ stage: StageCode.I, type: "Informe VT OK", fileName: "informe_VT_OK.pdf", requirementKey: "VT_INSTALACIONES_OK", gateCode: "VT_INSTALACIONES_OK" }],
    interactions: [{ summary: "Cliente confirma ventana instalación", channel: InteractionChannel.WHATSAPP }],
  },
  {
    code: "C-006",
    cliente: "Farmacia Central",
    banco: "BBVA",
    modalidad: "FV + Postventa",
    ownerEmail: "maria.csd@demo.local",
    lvge: false,
    fv: true,
    integrationRequired: false,
    installationRequired: false,
    numeroSerieRequired: false,
    etapa: StageCode.G,
    status: CaseStatus.BLOQUEADO,
    prioridad: Priority.ALTA,
    slaRisk: SlaRisk.ALTO,
    nextAction: "Escalar KYC",
    createdAt: "2026-01-22",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.OK,
      DECISION_LVGE_FV: GateStatus.OK,
      UPBC: GateStatus.OK,
      AUT_BANCARIA_LVGE: GateStatus.NA,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.NA,
      CONTRATO_FIRMADO: GateStatus.OK,
      SIP2000_CODIGO_SIP: GateStatus.OK,
      KYC_OK: GateStatus.PENDIENTE,
      VT_PRODUCTO_OK: GateStatus.PENDIENTE,
      VT_INSTALACIONES_OK: GateStatus.PENDIENTE,
      TTM_COMPLETA: GateStatus.PENDIENTE,
      SM_LANZADO: GateStatus.PENDIENTE,
      INSTALACION_OK: GateStatus.PENDIENTE,
      PRODUCCION_OK: GateStatus.PENDIENTE,
    },
    tasks: [{ title: "Recordatorio KYC", area: "COM", dueOffsetDays: 0 }],
    alerts: [
      {
        severity: Severity.HIGH,
        type: "KYC_OK",
        title: "Bloqueo KYC",
        description: "Sin KYC aprobado no se puede continuar.",
      },
    ],
    docs: [{ stage: StageCode.G, type: "KYC Link", fileName: "KYC_link.txt", requirementKey: "KYC_OK", gateCode: "KYC_OK" }],
    interactions: [{ summary: "Llamada de seguimiento KYC", channel: InteractionChannel.LLAMADA }],
  },
  {
    code: "C-007",
    cliente: "Logística Andina",
    banco: "Santander",
    modalidad: "LVGE + OT Transporte",
    ownerEmail: "romario.csd@demo.local",
    lvge: true,
    fv: false,
    integrationRequired: false,
    installationRequired: true,
    numeroSerieRequired: false,
    etapa: StageCode.L,
    status: CaseStatus.EN_CURSO,
    prioridad: Priority.MEDIA,
    slaRisk: SlaRisk.MEDIO,
    nextAction: "Cerrar OT Transporte",
    createdAt: "2025-12-05",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.OK,
      DECISION_LVGE_FV: GateStatus.OK,
      UPBC: GateStatus.OK,
      AUT_BANCARIA_LVGE: GateStatus.OK,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.NA,
      CONTRATO_FIRMADO: GateStatus.OK,
      SIP2000_CODIGO_SIP: GateStatus.OK,
      KYC_OK: GateStatus.OK,
      SOLICITUD_VT_SOLUCIONES: GateStatus.PENDIENTE,
      TIPO_INTEGRACION_OK: GateStatus.PENDIENTE,
      VT_PRODUCTO_OK: GateStatus.PENDIENTE,
      SOLICITUD_INSTALACIONES: GateStatus.OK,
      CITA_INSTALACION_AGENDADA: GateStatus.OK,
      VT_INSTALACIONES_OK: GateStatus.OK,
      TTM_COMPLETA: GateStatus.OK,
      SM_LANZADO: GateStatus.OK,
      INSTALACION_OK: GateStatus.OK,
      PRODUCCION_OK: GateStatus.OK,
    },
    tasks: [{ title: "Cerrar OT Transporte", area: "TIM", dueOffsetDays: -2, status: TaskStatus.EN_PROGRESO }],
    alerts: [
      {
        severity: Severity.MED,
        type: "OT_TRANSPORTE",
        title: "OT transporte abierta",
        description: "OT transporte abierta hace más de 5 días.",
      },
    ],
    docs: [{ stage: StageCode.L, type: "OT Transporte", fileName: "ot_transporte_abierta.pdf", requirementKey: "OT_TRANSPORTE", gateCode: "PRODUCCION_OK" }],
    interactions: [{ summary: "Seguimiento cierre OT con TIM", channel: InteractionChannel.REUNION }],
  },
  {
    code: "C-008",
    cliente: "Gimnasio Pulse",
    banco: "Sabadell",
    modalidad: "Calculadora",
    ownerEmail: "maria.csd@demo.local",
    lvge: false,
    fv: false,
    integrationRequired: false,
    installationRequired: false,
    numeroSerieRequired: true,
    etapa: StageCode.B,
    status: CaseStatus.EN_CURSO,
    prioridad: Priority.BAJA,
    slaRisk: SlaRisk.BAJO,
    nextAction: "Completar QA documental",
    createdAt: "2026-02-01",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.PENDIENTE,
      DECISION_LVGE_FV: GateStatus.PENDIENTE,
      UPBC: GateStatus.NA,
      AUT_BANCARIA_LVGE: GateStatus.NA,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.PENDIENTE,
      CONTRATO_FIRMADO: GateStatus.PENDIENTE,
      SIP2000_CODIGO_SIP: GateStatus.PENDIENTE,
      KYC_OK: GateStatus.PENDIENTE,
      VT_PRODUCTO_OK: GateStatus.PENDIENTE,
      VT_INSTALACIONES_OK: GateStatus.PENDIENTE,
      TTM_COMPLETA: GateStatus.PENDIENTE,
      SM_LANZADO: GateStatus.PENDIENTE,
      INSTALACION_OK: GateStatus.PENDIENTE,
      PRODUCCION_OK: GateStatus.PENDIENTE,
    },
    tasks: [{ title: "Recabar documentación faltante", area: "COM", dueOffsetDays: 1 }],
    alerts: [],
    docs: [{ stage: StageCode.B, type: "CIF", fileName: "cif_gimnasio_pulse.pdf", requirementKey: "QA_DOCUMENTAL", gateCode: "QA_DOCUMENTAL" }],
    interactions: [{ summary: "Email inicial de onboarding", channel: InteractionChannel.EMAIL }],
  },
  {
    code: "C-009",
    cliente: "Inmobiliaria Sol",
    banco: "CaixaBank",
    modalidad: "Integración API",
    ownerEmail: "romario.csd@demo.local",
    lvge: true,
    fv: false,
    integrationRequired: true,
    integrationType: "CALCULADORA",
    installationRequired: false,
    numeroSerieRequired: true,
    autBancariaCambios: true,
    etapa: StageCode.J,
    status: CaseStatus.EN_CURSO,
    prioridad: Priority.MEDIA,
    slaRisk: SlaRisk.MEDIO,
    nextAction: "Cerrar TTM y lanzar SM",
    createdAt: "2025-12-28",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.OK,
      DECISION_LVGE_FV: GateStatus.OK,
      UPBC: GateStatus.OK,
      AUT_BANCARIA_LVGE: GateStatus.OK,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.OK,
      CONTRATO_FIRMADO: GateStatus.OK,
      SIP2000_CODIGO_SIP: GateStatus.OK,
      KYC_OK: GateStatus.OK,
      SOLICITUD_VT_SOLUCIONES: GateStatus.OK,
      TIPO_INTEGRACION_OK: GateStatus.OK,
      VT_PRODUCTO_OK: GateStatus.OK,
      SOLICITUD_INSTALACIONES: GateStatus.PENDIENTE,
      CITA_INSTALACION_AGENDADA: GateStatus.PENDIENTE,
      VT_INSTALACIONES_OK: GateStatus.PENDIENTE,
      TTM_COMPLETA: GateStatus.PENDIENTE,
      SM_LANZADO: GateStatus.PENDIENTE,
      INSTALACION_OK: GateStatus.PENDIENTE,
      PRODUCCION_OK: GateStatus.PENDIENTE,
    },
    tasks: [
      { title: "Validar TTM con PROD", area: "PROD", dueOffsetDays: 1 },
      { title: "Lanzar SM", area: "DEL", dueOffsetDays: 1 },
    ],
    alerts: [
      {
        severity: Severity.MED,
        type: "SM_LANZADO",
        title: "SM pendiente",
        description: "Sin SM no se agenda Go-Live.",
      },
    ],
    docs: [{ stage: StageCode.H, type: "Checklist integración", fileName: "checklist_integracion_sol.pdf", requirementKey: "VT_PRODUCTO_OK", gateCode: "VT_PRODUCTO_OK" }],
    interactions: [{ summary: "Comité técnico de readiness", channel: InteractionChannel.REUNION }],
  },
  {
    code: "C-010",
    cliente: "Universidad Atlántica",
    banco: "BBVA",
    modalidad: "FV + Postventa",
    ownerEmail: "romario.csd@demo.local",
    lvge: false,
    fv: true,
    integrationRequired: false,
    installationRequired: false,
    numeroSerieRequired: false,
    etapa: StageCode.L,
    status: CaseStatus.COMPLETADO,
    prioridad: Priority.BAJA,
    slaRisk: SlaRisk.BAJO,
    nextAction: "Cierre",
    createdAt: "2025-11-15",
    gates: {
      TRAZABILIDAD_CRM: GateStatus.OK,
      QA_DOCUMENTAL: GateStatus.OK,
      DECISION_LVGE_FV: GateStatus.OK,
      UPBC: GateStatus.OK,
      AUT_BANCARIA_LVGE: GateStatus.NA,
      AUT_BANCARIA_FV: GateStatus.NA,
      NUMERO_SERIE: GateStatus.NA,
      CONTRATO_FIRMADO: GateStatus.OK,
      SIP2000_CODIGO_SIP: GateStatus.OK,
      KYC_OK: GateStatus.OK,
      SOLICITUD_VT_SOLUCIONES: GateStatus.PENDIENTE,
      TIPO_INTEGRACION_OK: GateStatus.PENDIENTE,
      VT_PRODUCTO_OK: GateStatus.PENDIENTE,
      SOLICITUD_INSTALACIONES: GateStatus.PENDIENTE,
      CITA_INSTALACION_AGENDADA: GateStatus.PENDIENTE,
      VT_INSTALACIONES_OK: GateStatus.PENDIENTE,
      TTM_COMPLETA: GateStatus.OK,
      SM_LANZADO: GateStatus.OK,
      INSTALACION_OK: GateStatus.OK,
      PRODUCCION_OK: GateStatus.OK,
    },
    tasks: [{ title: "Encuesta de satisfacción", area: "DEL", dueOffsetDays: -10, status: TaskStatus.COMPLETADA }],
    alerts: [],
    docs: [{ stage: StageCode.L, type: "Cierre", fileName: "cierre_postventa_universidad.pdf", requirementKey: "PRODUCCION_OK", gateCode: "PRODUCCION_OK" }],
    interactions: [{ summary: "Cierre exitoso comunicado al cliente", channel: InteractionChannel.EMAIL }],
  },
];

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.outboxEmail.deleteMany();
  await prisma.message.deleteMany();
  await prisma.document.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.interaction.deleteMany();
  await prisma.task.deleteMany();
  await prisma.caseGate.deleteMany();
  await prisma.stageHistory.deleteMany();
  await prisma.case.deleteMany();
  await prisma.rolePermission.deleteMany();
  await prisma.permission.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();
  await prisma.gate.deleteMany();
  await prisma.slaConfig.deleteMany();
  await prisma.presentationNote.deleteMany();

  const roleRows = await Promise.all(
    [
      { code: RoleCode.CSD, label: "Customer Service Delivery" },
      { code: RoleCode.CSM, label: "Customer Service Manager" },
      { code: RoleCode.SUP, label: "Dirección" },
      { code: RoleCode.CLIENT, label: "Portal Cliente" },
    ].map((r) => prisma.role.create({ data: r })),
  );

  const roles = Object.fromEntries(roleRows.map((r) => [r.code, r]));

  const permissionSet = new Set<string>();
  for (const role of Object.values(RoleCode)) {
    rolePermissions(role).forEach((p) => permissionSet.add(p));
  }

  const permissionRows = await Promise.all(
    [...permissionSet].map((code) =>
      prisma.permission.create({
        data: {
          code,
          description: code,
        },
      }),
    ),
  );
  const permissionByCode = Object.fromEntries(permissionRows.map((p) => [p.code, p]));

  for (const role of Object.values(RoleCode)) {
    const r = roles[role];
    const perms = rolePermissions(role);
    for (const perm of perms) {
      await prisma.rolePermission.create({
        data: {
          roleId: r.id,
          permissionId: permissionByCode[perm].id,
        },
      });
    }
  }

  const users = await Promise.all([
    prisma.user.create({ data: { name: "Romario SEDS", email: "romario.seds@prosegurpay.local", password: "demo123", roleId: roles.CSM.id } }),
    prisma.user.create({ data: { name: "Romario CSD", email: "romario.csd@demo.local", password: "demo123", roleId: roles.CSD.id } }),
    prisma.user.create({ data: { name: "Maria CSD", email: "maria.csd@demo.local", password: "demo123", roleId: roles.CSD.id } }),
    prisma.user.create({ data: { name: "Alan CSM", email: "alan.csm@demo.local", password: "demo123", roleId: roles.CSM.id } }),
    prisma.user.create({ data: { name: "Bea CSM", email: "bea.csm@demo.local", password: "demo123", roleId: roles.CSM.id } }),
    prisma.user.create({ data: { name: "Dirección SUP", email: "director.sup@demo.local", password: "demo123", roleId: roles.SUP.id } }),
    prisma.user.create({ data: { name: "Cliente Uno", email: "cliente1@demo.local", password: "demo123", roleId: roles.CLIENT.id } }),
    prisma.user.create({ data: { name: "Cliente Dos", email: "cliente2@demo.local", password: "demo123", roleId: roles.CLIENT.id } }),
    prisma.user.create({ data: { name: "Cliente Tres", email: "cliente3@demo.local", password: "demo123", roleId: roles.CLIENT.id } }),
  ]);

  const userByEmail = Object.fromEntries(users.map((u) => [u.email, u]));

  const gateRows = await Promise.all(
    GATES.map((g) =>
      prisma.gate.create({
        data: {
          code: g.code,
          name: g.code,
          hardStop: g.hardStop,
          description: g.code,
        },
      }),
    ),
  );
  await Promise.all(
    SLA_DEFAULTS.map((cfg) =>
      prisma.slaConfig.create({
        data: {
          code: cfg.code,
          label: cfg.label,
          dayOffset: cfg.dayOffset,
        },
      }),
    ),
  );

  const uploadsPath = join(process.cwd(), "uploads", "templates");
  mkdirSync(uploadsPath, { recursive: true });
  const templates = [
    ["contrato_mock.pdf", "PDF DEMO - Contrato"],
    ["informe_VT_OK.pdf", "PDF DEMO - Informe VT OK"],
    ["informe_VT_KO.pdf", "PDF DEMO - Informe VT KO"],
    ["KYC_link.txt", "https://kyc.demo.local/form"],
    ["ot_transporte_abierta.pdf", "PDF DEMO - OT Transporte"],
  ];
  for (const [file, content] of templates) {
    writeFileSync(join(uploadsPath, file), content, "utf8");
  }

  for (const item of CASES) {
    const owner = userByEmail[item.ownerEmail];
    const client = item.clientEmail ? userByEmail[item.clientEmail] : null;
    const createdAt = new Date(item.createdAt);

    const newCase = await prisma.case.create({
      data: {
        code: item.code,
        cliente: item.cliente,
        banco: item.banco,
        modalidad: item.modalidad,
        ownerId: owner.id,
        clientUserId: client?.id,
        lvge: item.lvge,
        fv: item.fv,
        upbcAplica: item.lvge || item.fv || Boolean(item.autBancariaCambios),
        integrationRequired: item.integrationRequired,
        integrationType: item.integrationType,
        installationRequired: item.installationRequired,
        numeroSerieRequired: item.numeroSerieRequired,
        autBancariaCambios: item.autBancariaCambios ?? false,
        etapa: item.etapa,
        status: item.status,
        prioridad: item.prioridad,
        slaRisk: item.slaRisk,
        nextAction: item.nextAction,
        createdAt,
        updatedAt: createdAt,
        progress: Math.round((("ABCDEFGHIJKL".indexOf(item.etapa) + 1) / 12) * 100),
      },
    });

    for (const gate of gateRows) {
      await prisma.caseGate.create({
        data: {
          caseId: newCase.id,
          gateId: gate.id,
          status: item.gates[gate.code] ?? GateStatus.PENDIENTE,
          updatedById: owner.id,
        },
      });
    }

    for (const task of item.tasks) {
      await prisma.task.create({
        data: {
          caseId: newCase.id,
          title: task.title,
          area: task.area,
          assigneeId: owner.id,
          dueDate: new Date(Date.now() + task.dueOffsetDays * 24 * 3600 * 1000),
          status: task.status ?? TaskStatus.PENDIENTE,
          priority: task.priority ?? Priority.MEDIA,
          autoGenerated: false,
        },
      });
    }

    for (const alert of item.alerts) {
      await prisma.alert.create({
        data: {
          caseId: newCase.id,
          severity: alert.severity,
          type: alert.type,
          title: alert.title,
          description: alert.description,
          recommendation: alert.recommendation,
        },
      });
    }

    for (const doc of item.docs) {
      await prisma.document.create({
        data: {
          caseId: newCase.id,
          stage: doc.stage,
          requirementKey: doc.requirementKey,
          gateCode: doc.gateCode,
          type: doc.type,
          fileName: doc.fileName,
          filePath: join("uploads", "templates", doc.fileName),
          uploadedById: owner.id,
          comment: doc.comment,
        },
      });
    }

    for (const interaction of item.interactions) {
      await prisma.interaction.create({
        data: {
          caseId: newCase.id,
          authorId: owner.id,
          summary: interaction.summary,
          outcome: interaction.outcome,
          nextAction: interaction.nextAction,
          channel: interaction.channel ?? InteractionChannel.LLAMADA,
        },
      });
    }

    for (const message of item.messages ?? []) {
      await prisma.message.create({
        data: {
          caseId: newCase.id,
          authorId: owner.id,
          direction: message.internal ? MessageDirection.INTERNO : MessageDirection.EXTERNO,
          body: message.body,
          internal: message.internal,
        },
      });
    }

    for (const mail of item.outbox ?? []) {
      await prisma.outboxEmail.create({
        data: {
          caseId: newCase.id,
          createdById: owner.id,
          to: mail.to,
          subject: mail.subject,
          body: mail.body,
          template: mail.template,
          status: OutboxStatus.QUEUED,
          createdAt,
        },
      });
    }

    await prisma.stageHistory.create({
      data: {
        caseId: newCase.id,
        fromStage: StageCode.A,
        toStage: item.etapa,
        changedById: owner.id,
        note: "Carga inicial de demo",
        createdAt,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: owner.id,
        caseId: newCase.id,
        entity: "case",
        action: "seed_create",
        payload: JSON.stringify({ code: item.code }),
        createdAt,
      },
    });

    await prisma.notification.create({
      data: {
        userId: owner.id,
        title: "Caso cargado en demo",
        body: `${item.code} - ${item.cliente}`,
        link: `/dashboard?case=${newCase.id}`,
        createdAt,
      },
    });

    const seededCase = await prisma.case.findUnique({
      where: { id: newCase.id },
      include: {
        caseGates: { include: { gate: true } },
        documents: true,
      },
    });
    if (seededCase) {
      await prisma.case.update({
        where: { id: seededCase.id },
        data: {
          progress: computeProgress(seededCase, seededCase.caseGates, seededCase.documents),
        },
      });
    }
  }

  await prisma.presentationNote.createMany({
    data: [
      {
        title: "Guion demo",
        content: "Narrativa Dirección: KPIs > Alertas > Caso bloqueado > Outbox > One-Pager > Portal Cliente.",
      },
      {
        title: "Mensajes clave",
        content: "Hard-stops, trazabilidad completa y foco en SLA por prioridad.",
      },
    ],
  });

  console.log("Seed completado: usuarios, permisos, 10 casos y artefactos demo.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
