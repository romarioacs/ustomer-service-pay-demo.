export const STAGES = [
  { code: "A", name: "Entrada lead + alta obligatoria en CRM" },
  { code: "B", name: "QA documental" },
  { code: "C", name: "Decisión LVGE/FV" },
  { code: "D", name: "UPBC + autorizaciones bancarias" },
  { code: "E", name: "Contrato/Firma + marcar Ganada" },
  { code: "F", name: "SIP2000 + Código SIP" },
  { code: "G", name: "KYC OK" },
  { code: "H", name: "VT Producto/Integración" },
  { code: "I", name: "VT Instalaciones" },
  { code: "J", name: "TTM completa + SM lanzado" },
  { code: "K", name: "Instalación + puesta en marcha" },
  { code: "L", name: "Postventa" },
] as const;

export const ROLE_LABELS = {
  CSD: "Customer Service Delivery",
  CSM: "Customer Service Manager",
  SUP: "Dirección",
  CLIENT: "Portal Cliente",
} as const;

export const GATES = [
  { code: "TRAZABILIDAD_CRM", hardStop: true },
  { code: "QA_DOCUMENTAL", hardStop: false },
  { code: "DECISION_LVGE_FV", hardStop: false },
  { code: "UPBC", hardStop: true },
  { code: "AUT_BANCARIA_LVGE", hardStop: false },
  { code: "AUT_BANCARIA_FV", hardStop: false },
  { code: "AUT_BANCARIA_CAMBIOS", hardStop: false },
  { code: "NUMERO_SERIE", hardStop: false },
  { code: "CONTRATO_FIRMADO", hardStop: false },
  { code: "SIP2000_CODIGO_SIP", hardStop: false },
  { code: "KYC_OK", hardStop: true },
  { code: "SOLICITUD_VT_SOLUCIONES", hardStop: false },
  { code: "TIPO_INTEGRACION_OK", hardStop: false },
  { code: "VT_PRODUCTO_OK", hardStop: false },
  { code: "SOLICITUD_INSTALACIONES", hardStop: false },
  { code: "CITA_INSTALACION_AGENDADA", hardStop: false },
  { code: "VT_INSTALACIONES_OK", hardStop: false },
  { code: "TTM_COMPLETA", hardStop: false },
  { code: "SM_LANZADO", hardStop: false },
  { code: "INSTALACION_OK", hardStop: false },
  { code: "PRODUCCION_OK", hardStop: false },
] as const;

export const SLA_DEFAULTS = [
  { code: "D0_VT_PRODUCTO", label: "D0 solicitar VT producto", dayOffset: 0 },
  { code: "D1_VT_RESPUESTA", label: "D1 respuesta VT OK/KO", dayOffset: 1 },
  { code: "D4_KYC", label: "D4 KYC OK objetivo", dayOffset: 4 },
  { code: "D6_VT_FISICA", label: "D6 VT física", dayOffset: 6 },
  { code: "D7_INFORME_VT", label: "D7 informe VT", dayOffset: 7 },
  { code: "D8_TTM_SM", label: "D8 TTM + SM", dayOffset: 8 },
  { code: "D15_INSTALACION", label: "D15 instalación + mail fin instalación", dayOffset: 15 },
] as const;

export const EMAIL_TEMPLATES = {
  KYC_PENDIENTE: {
    subject: "Recordatorio KYC pendiente",
    body: "Hola, seguimos pendientes de tu validación KYC para continuar con el alta operativa.",
  },
  UPBC_PENDIENTE: {
    subject: "UPBC pendiente",
    body: "Se requiere UPBC para continuar con el proceso. Por favor comparte la autorización.",
  },
  VT_KO: {
    subject: "VT Instalaciones KO - acciones correctivas",
    body: "La VT de instalaciones quedó KO. Adjuntamos acciones correctivas requeridas.",
  },
  TAREA_VENCIDA: {
    subject: "Tarea vencida",
    body: "Tienes tareas vencidas asociadas al caso. Revisa la bandeja de pendientes.",
  },
  FIN_INSTALACION: {
    subject: "Instalación finalizada",
    body: "La instalación ha finalizado con éxito. Seguimos con seguimiento postventa.",
  },
} as const;
