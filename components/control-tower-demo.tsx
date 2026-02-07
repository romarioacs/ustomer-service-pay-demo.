"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Mail,
  Play,
  Presentation,
  Search,
  ShieldCheck,
  Timer,
  Upload,
  UserCircle2,
  Wrench,
} from "lucide-react";
import { type RoleCode } from "@prisma/client";
import { formatDate } from "@/lib/utils";
import { type BootstrapResponse, type CaseWithRelations } from "@/lib/client-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { PresentationTour, type TourStep } from "@/components/presentation-tour";
import { JobScheduler } from "@/components/job-scheduler";

type ViewKey = "tower" | "cases" | "alerts" | "pending" | "reports" | "outbox" | "portal";
type CasesViewMode = "table" | "kanban";

const STATUS_LABEL: Record<string, string> = {
  EN_CURSO: "En curso",
  BLOQUEADO: "Bloqueado",
  COMPLETADO: "Completado",
};

const RISK_LABEL: Record<string, string> = {
  BAJO: "Bajo",
  MEDIO: "Medio",
  ALTO: "Alto",
};

const STAGE_DISPLAY: Record<string, string> = {
  A: "A. Entrada leads + alta CRM",
  B: "B. Documentación y QA",
  C: "C. Decisión LVGE/FV",
  D: "D. Cumplimiento y autorizaciones",
  E: "E. Cierre comercial + contrato",
  F: "F. SIP2000 + código SIP",
  G: "G. KYC y seguimiento",
  H: "H. VT Producto / Integración",
  I: "I. VT Instalaciones",
  J: "J. TTM + lanzamiento SM",
  K: "K. Instalación + puesta en marcha",
  L: "L. Cierre post-instalación / soporte",
};

type RequirementDefinition = {
  key: string;
  label: string;
  gateCode?: string;
  stage: string;
  kind: "autorizacion" | "documental" | "operativo";
  requiresDocument: boolean;
  applies: (c: CaseWithRelations) => boolean;
};

const REQUIREMENT_DEFINITIONS: RequirementDefinition[] = [
  {
    key: "TRAZABILIDAD_CRM",
    label: "Alta obligatoria en CRM",
    gateCode: "TRAZABILIDAD_CRM",
    stage: "A",
    kind: "documental",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "QA_DOCUMENTAL",
    label: "QA documental completa",
    gateCode: "QA_DOCUMENTAL",
    stage: "B",
    kind: "documental",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "DECISION_LVGE_FV",
    label: "Decisión LVGE/FV registrada",
    gateCode: "DECISION_LVGE_FV",
    stage: "C",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "UPBC",
    label: "UPBC / autorización única",
    gateCode: "UPBC",
    stage: "D",
    kind: "autorizacion",
    requiresDocument: false,
    applies: (c) => c.lvge || c.fv || c.autBancariaCambios,
  },
  {
    key: "AUT_BANCARIA_LVGE",
    label: "Autorización bancaria LVGE",
    gateCode: "AUT_BANCARIA_LVGE",
    stage: "D",
    kind: "autorizacion",
    requiresDocument: true,
    applies: (c) => c.lvge,
  },
  {
    key: "AUT_BANCARIA_FV",
    label: "Autorización bancaria FV",
    gateCode: "AUT_BANCARIA_FV",
    stage: "D",
    kind: "autorizacion",
    requiresDocument: true,
    applies: (c) => c.fv,
  },
  {
    key: "AUT_BANCARIA_CAMBIOS",
    label: "Autorización bancaria por cambios",
    gateCode: "AUT_BANCARIA_CAMBIOS",
    stage: "D",
    kind: "autorizacion",
    requiresDocument: true,
    applies: (c) => c.autBancariaCambios,
  },
  {
    key: "NUMERO_SERIE",
    label: "N° serie validado",
    gateCode: "NUMERO_SERIE",
    stage: "D",
    kind: "operativo",
    requiresDocument: false,
    applies: (c) => c.fv && (c.banco === "CaixaBank" || c.banco === "Sabadell"),
  },
  {
    key: "CONTRATO_FIRMADO",
    label: "Contrato firmado",
    gateCode: "CONTRATO_FIRMADO",
    stage: "E",
    kind: "documental",
    requiresDocument: true,
    applies: () => true,
  },
  {
    key: "SIP2000_CODIGO_SIP",
    label: "Código SIP (enumeración)",
    gateCode: "SIP2000_CODIGO_SIP",
    stage: "F",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "KYC_OK",
    label: "KYC aprobado",
    gateCode: "KYC_OK",
    stage: "G",
    kind: "autorizacion",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "SOLICITUD_VT_SOLUCIONES",
    label: "Solicitud VT a Soluciones",
    gateCode: "SOLICITUD_VT_SOLUCIONES",
    stage: "H",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "TIPO_INTEGRACION_OK",
    label: "Tipo de integración definido",
    gateCode: "TIPO_INTEGRACION_OK",
    stage: "H",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "VT_PRODUCTO_OK",
    label: "VT Producto/Integración",
    gateCode: "VT_PRODUCTO_OK",
    stage: "H",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "SOLICITUD_INSTALACIONES",
    label: "Solicitud a Instalaciones",
    gateCode: "SOLICITUD_INSTALACIONES",
    stage: "I",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "CITA_INSTALACION_AGENDADA",
    label: "Cita de instalación agendada",
    gateCode: "CITA_INSTALACION_AGENDADA",
    stage: "I",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "VT_INSTALACIONES_OK",
    label: "VT Instalaciones",
    gateCode: "VT_INSTALACIONES_OK",
    stage: "I",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "TTM_COMPLETA",
    label: "TTM completa",
    gateCode: "TTM_COMPLETA",
    stage: "J",
    kind: "operativo",
    requiresDocument: true,
    applies: () => true,
  },
  {
    key: "SM_LANZADO",
    label: "Service Manager lanzado",
    gateCode: "SM_LANZADO",
    stage: "J",
    kind: "operativo",
    requiresDocument: true,
    applies: () => true,
  },
  {
    key: "INSTALACION_OK",
    label: "Instalación OK",
    gateCode: "INSTALACION_OK",
    stage: "K",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
  {
    key: "PRODUCCION_OK",
    label: "Producción / cierre postventa",
    gateCode: "PRODUCCION_OK",
    stage: "L",
    kind: "operativo",
    requiresDocument: false,
    applies: () => true,
  },
];

const ALWAYS_OPERATIVE_GATES = new Set([
  "SOLICITUD_VT_SOLUCIONES",
  "TIPO_INTEGRACION_OK",
  "VT_PRODUCTO_OK",
  "SOLICITUD_INSTALACIONES",
  "CITA_INSTALACION_AGENDADA",
  "VT_INSTALACIONES_OK",
  "INSTALACION_OK",
]);

const PHASES: Array<{ key: string; label: string; stages: string[] }> = [
  { key: "venta", label: "Tramo 1 · Venta y QA", stages: ["A", "B", "C"] },
  { key: "cumplimiento", label: "Tramo 2 · Cumplimiento", stages: ["D"] },
  { key: "cierre", label: "Tramo 3 · Contrato y post-firma", stages: ["E", "F", "G"] },
  { key: "vt", label: "Tramo 4 · VT e integración", stages: ["H", "I"] },
  { key: "instalacion", label: "Tramo 5 · TTM e instalación", stages: ["J", "K"] },
  { key: "soporte", label: "Tramo 6 · Cierre y soporte", stages: ["L"] },
];

const TOUR_STEPS: TourStep[] = [
  { id: "step-1", title: "KPIs principales", description: "Vista ejecutiva del estado global de cartera.", selector: '[data-tour="kpis"]' },
  { id: "step-2", title: "Embudo por etapa", description: "Distribución A–L para detectar cuellos de botella.", selector: '[data-tour="funnel"]' },
  { id: "step-3", title: "Qué hacer hoy", description: "Prioridad por bloqueos, SLA y vencimientos.", selector: '[data-tour="today"]' },
  { id: "step-4", title: "Centro de alertas", description: "Alertas activas con ack/escalado para operación.", selector: '[data-tour="alert-center"]' },
  { id: "step-5", title: "Caso bloqueado por KYC", description: "Abrimos un caso crítico con bloqueo KYC.", selector: '[data-tour="blocked-case"]' },
  { id: "step-6", title: "Bloqueo UPBC", description: "UPBC aplica solo si LVGE o FV, y bloquea si no está OK.", selector: '[data-tour="upbc-gate"]' },
  { id: "step-7", title: "Adjuntar documento + QA", description: "Carga de documento y avance de evidencias.", selector: '[data-tour="upload-doc"]' },
  { id: "step-8", title: "Tareas por área", description: "Checklist por COM/BO/CPE/PROD/INST/DEL/TIM y vencimientos.", selector: '[data-tour="tasks-panel"]' },
  { id: "step-9", title: "Outbox", description: "Correos registrados con trazabilidad en timeline y bandeja.", selector: '[data-tour="outbox"]' },
  { id: "step-10", title: "Reporte Ejecutivo", description: "One-Pager imprimible para comité de dirección.", selector: '[data-tour="report-onepager"]' },
  { id: "step-11", title: "Portal Cliente", description: "Vista limitada para cliente con subida documental y mensajes.", selector: '[data-tour="portal"]' },
];

function statusBadgeVariant(status: string) {
  if (status === "BLOQUEADO") return "danger" as const;
  if (status === "COMPLETADO") return "success" as const;
  return "warning" as const;
}

function riskBadgeVariant(risk: string) {
  if (risk === "ALTO") return "danger" as const;
  if (risk === "MEDIO") return "warning" as const;
  return "success" as const;
}

function gateBadgeVariant(status: string) {
  if (status === "OK") return "success" as const;
  if (status === "KO") return "danger" as const;
  if (status === "NA") return "secondary" as const;
  return "warning" as const;
}

function roleDefaultView(role: RoleCode): ViewKey {
  if (role === "CLIENT") return "portal";
  return "tower";
}

function buildRequirementRows(c: CaseWithRelations) {
  return REQUIREMENT_DEFINITIONS.map((def) => {
    const applies = def.applies(c);
    const gate = def.gateCode ? c.caseGates.find((g) => g.gate.code === def.gateCode) : undefined;
    const docs = c.documents.filter((d) => d.requirementKey === def.key || d.gateCode === def.gateCode);
    const rawGateStatus = !applies ? "NA" : gate?.status ?? (def.requiresDocument ? (docs.length > 0 ? "OK" : "PENDIENTE") : "PENDIENTE");
    const gateStatus =
      rawGateStatus === "NA" && def.gateCode && ALWAYS_OPERATIVE_GATES.has(def.gateCode)
        ? "PENDIENTE"
        : rawGateStatus;
    const docState = def.requiresDocument
      ? gateStatus === "NA"
        ? "NO_APLICA"
        : docs.length > 0
        ? "CARGADO"
        : "FALTA"
      : "NO_REQUIERE";
    return {
      ...def,
      applies,
      gateStatus,
      docs,
      docState,
    };
  });
}

export function ControlTowerDemo({
  initialData,
  initialCaseId,
  initialView,
}: {
  initialData: BootstrapResponse;
  initialCaseId?: string;
  initialView?: ViewKey;
}) {
  const [data, setData] = useState<BootstrapResponse>(initialData);
  const [view, setView] = useState<ViewKey>(initialView ?? roleDefaultView(initialData.user.role));
  const [casesView, setCasesView] = useState<CasesViewMode>("table");
  const [query, setQuery] = useState("");
  const [selectedCaseId, setSelectedCaseId] = useState(initialCaseId ?? initialData.cases[0]?.id ?? "");
  const [selectedCases, setSelectedCases] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [presentationMode, setPresentationMode] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const isGlobalViewUser = data.user.email === "romario.seds@prosegurpay.local";
  const isDirector = data.user.role === "SUP" || isGlobalViewUser;
  const [directorDrilldownOpen, setDirectorDrilldownOpen] = useState(!isDirector);
  const [filters, setFilters] = useState({
    owner: "ALL",
    bank: "ALL",
    modalidad: "ALL",
    lvge: "ALL",
    fv: "ALL",
    upbc: "ALL",
    etapa: "ALL",
    status: "ALL",
    severity: "ALL",
  });

  const permissions = data.permissions;
  const canEdit = permissions.includes("case.edit");
  const canAdvance = permissions.includes("case.advance");
  const canGate = permissions.includes("gate.update");
  const canReassign = permissions.includes("case.reassign");
  const canOutbox = permissions.includes("outbox.view");
  const canExport = permissions.includes("export.csv");
  const canSla = permissions.includes("sla.config");

  const selectedCase = useMemo(() => data.cases.find((c) => c.id === selectedCaseId) ?? data.cases[0], [data.cases, selectedCaseId]);

  const filteredCases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.cases.filter((c) => {
      if (filters.owner !== "ALL" && c.ownerId !== filters.owner) return false;
      if (filters.bank !== "ALL" && c.banco !== filters.bank) return false;
      if (filters.modalidad !== "ALL" && c.modalidad !== filters.modalidad) return false;
      if (filters.lvge !== "ALL") {
        const should = filters.lvge === "YES";
        if (c.lvge !== should) return false;
      }
      if (filters.fv !== "ALL") {
        const should = filters.fv === "YES";
        if (c.fv !== should) return false;
      }
      if (filters.upbc !== "ALL") {
        const upbc = c.caseGates.find((g) => g.gate.code === "UPBC");
        if ((upbc?.status ?? "PENDIENTE") !== filters.upbc) return false;
      }
      if (filters.etapa !== "ALL" && c.etapa !== filters.etapa) return false;
      if (filters.status !== "ALL" && c.status !== filters.status) return false;
      if (filters.severity !== "ALL") {
        const has = c.alerts.some((a) => a.severity === filters.severity);
        if (!has) return false;
      }
      if (!q) return true;
      const hay = [c.code, c.cliente, c.banco, c.modalidad, c.etapa, c.codigoSip ?? ""].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [data.cases, filters, query]);

  const stageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of data.stages) map.set(s.code, 0);
    for (const c of filteredCases) map.set(c.etapa, (map.get(c.etapa) ?? 0) + 1);
    return [...map.entries()].map(([code, count]) => ({ code, count }));
  }, [data.stages, filteredCases]);

  const totals = useMemo(() => {
    const blocked = filteredCases.filter((c) => c.status === "BLOQUEADO").length;
    const inProgress = filteredCases.filter((c) => c.status === "EN_CURSO").length;
    const completed = filteredCases.filter((c) => c.status === "COMPLETADO").length;

    const kycPending = filteredCases.filter((c) => c.caseGates.some((g) => g.gate.code === "KYC_OK" && g.status !== "OK")).length;
    const upbcPending = filteredCases.filter((c) => c.caseGates.some((g) => g.gate.code === "UPBC" && (g.status === "PENDIENTE" || g.status === "KO"))).length;
    const vtKo = filteredCases.filter((c) => c.caseGates.some((g) => (g.gate.code === "VT_PRODUCTO_OK" || g.gate.code === "VT_INSTALACIONES_OK") && g.status === "KO")).length;
    const overdueTasks = filteredCases.flatMap((c) => c.tasks).filter((t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "COMPLETADA").length;
    const slaHigh = filteredCases.filter((c) => c.slaRisk === "ALTO").length;

    return { blocked, inProgress, completed, kycPending, upbcPending, vtKo, overdueTasks, slaHigh };
  }, [filteredCases]);

  const todayQueue = useMemo(() => {
    return filteredCases
      .slice()
      .sort((a, b) => {
        const score = (c: CaseWithRelations) => {
          let s = 0;
          if (c.status === "BLOQUEADO") s += 100;
          if (c.slaRisk === "ALTO") s += 30;
          if (c.slaRisk === "MEDIO") s += 15;
          s += c.alerts.filter((al) => al.severity === "HIGH").length * 10;
          s += c.tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "COMPLETADA").length * 8;
          return s;
        };
        return score(b) - score(a);
      })
      .slice(0, 8);
  }, [filteredCases]);

  const statusChart = useMemo(
    () => [
      { label: "En curso", value: totals.inProgress, color: "#FACC15" },
      { label: "Bloqueados", value: totals.blocked, color: "#18181B" },
      { label: "Completados", value: totals.completed, color: "#34D399" },
    ],
    [totals],
  );

  const riskChart = useMemo(
    () => [
      { label: "SLA Alto", value: totals.slaHigh, color: "#18181B" },
      { label: "SLA Medio/Bajo", value: Math.max(filteredCases.length - totals.slaHigh, 0), color: "#FACC15" },
    ],
    [filteredCases.length, totals.slaHigh],
  );

  const allAlerts = useMemo(() => {
    return filteredCases
      .flatMap((c) =>
        c.alerts.map((a) => ({
          ...a,
          caseId: c.id,
          caseCode: c.code,
          cliente: c.cliente,
          etapa: c.etapa,
        })),
      )
      .sort((a, b) => {
        const weight = { HIGH: 0, MED: 1, LOW: 2 };
        return (weight[a.severity as keyof typeof weight] ?? 99) - (weight[b.severity as keyof typeof weight] ?? 99);
      });
  }, [filteredCases]);

  async function refreshData() {
    const res = await fetch("/api/bootstrap", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as BootstrapResponse;
    setData(json);
    if (!json.cases.some((c) => c.id === selectedCaseId) && json.cases[0]) {
      setSelectedCaseId(json.cases[0].id);
    }
  }

  async function runAction(type: string, payload: Record<string, unknown>) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, payload }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "No fue posible ejecutar la acción");
      }

      setData(json as BootstrapResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setLoading(false);
    }
  }

  async function uploadDoc(form: {
    caseId: string;
    stage: string;
    type: string;
    requirementKey?: string;
    gateCode?: string;
    comment?: string;
    file: File;
  }) {
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("caseId", form.caseId);
      fd.set("stage", form.stage);
      fd.set("type", form.type);
      fd.set("requirementKey", form.requirementKey ?? "");
      fd.set("gateCode", form.gateCode ?? "");
      fd.set("comment", form.comment ?? "");
      fd.set("file", form.file);

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo subir documento");
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  async function triggerExport() {
    window.open("/api/export/cases", "_blank");
  }

  const nav = [
    { key: "tower", label: "Customer Service Pay", icon: LayoutDashboard },
    { key: "cases", label: "Casos", icon: ListChecks },
    { key: "alerts", label: "Alertas", icon: AlertTriangle },
    { key: "pending", label: "Mis pendientes", icon: Timer },
    { key: "reports", label: "Reportes", icon: FileText },
    { key: "outbox", label: "Outbox", icon: Mail },
    { key: "portal", label: "Portal Cliente", icon: UserCircle2 },
  ] satisfies Array<{ key: ViewKey; label: string; icon: React.ComponentType<{ className?: string }> }>;

  const filteredNav = nav.filter((n) => {
    if (data.user.role === "CLIENT") return n.key === "portal";
    if (!isGlobalViewUser && n.key === "portal") return false;
    if (!canOutbox && n.key === "outbox") return false;
    return true;
  });

  const banks = [...new Set(data.cases.map((c) => c.banco))];
  const modalidades = [...new Set(data.cases.map((c) => c.modalidad))];

  const blockedCase = data.cases.find((c) => c.caseGates.some((g) => g.gate.code === "KYC_OK" && g.status !== "OK")) ?? selectedCase;

  const onePagerHref = "/one-pager";

  function focusCase(caseId: string, openDirectorDrilldown = false) {
    setSelectedCaseId(caseId);
    if (isDirector && openDirectorDrilldown) {
      setDirectorDrilldownOpen(true);
    }
  }

  function onTourStepChange(index: number) {
    const step = TOUR_STEPS[index]?.id;
    if (!step) return;
    if (["step-1", "step-2", "step-3"].includes(step)) setView("tower");
    if (["step-4"].includes(step)) setView("alerts");
    if (["step-5", "step-6", "step-7", "step-8"].includes(step)) {
      setView("cases");
      if (blockedCase?.id) focusCase(blockedCase.id, true);
    }
    if (["step-9"].includes(step)) setView("outbox");
    if (["step-10"].includes(step)) setView("reports");
    if (["step-11"].includes(step)) setView("portal");
  }

  return (
    <div className="dashboard-shell flex min-h-screen text-zinc-900">
      <JobScheduler />

      <aside className="hidden w-72 flex-col border-r border-zinc-800 bg-[linear-gradient(180deg,#0b0b0d_0%,#131316_40%,#17171b_100%)] text-zinc-100 shadow-[inset_-1px_0_0_rgba(255,209,0,0.14)] lg:flex">
        <div className="border-b border-zinc-800/90 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#FFD100] shadow-[0_0_0_4px_rgba(255,209,0,0.16)]" />
            <div>
              <div className="font-semibold">Prosegur Pay</div>
              <div className="text-xs text-zinc-400">Customer Service Pay</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {filteredNav.map((item) => {
            const Icon = item.icon;
            const active = view === item.key;
            return (
              <button
                key={item.key}
                className={`group relative flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-all duration-200 ${
                  active ? "bg-white/12 text-white shadow-[0_6px_18px_rgba(0,0,0,0.22)]" : "text-zinc-300 hover:bg-white/7 hover:text-white"
                }`}
                onClick={() => setView(item.key)}
              >
                {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-[#FFD100]" />}
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-zinc-800 p-3">
          <Button variant={presentationMode ? "default" : "secondary"} className="w-full" onClick={() => setPresentationMode((v) => !v)}>
            <Presentation className="mr-2 h-4 w-4" />
            Modo Presentación
          </Button>
          <Button className="w-full" onClick={() => setTourOpen(true)}>
            <Play className="mr-2 h-4 w-4" /> Reproducir recorrido
          </Button>
        </div>
      </aside>

      <main className="flex-1">
        <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/88 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
            <div>
              <div className="text-lg font-semibold">Prosegur Pay · Customer Service Pay</div>
              <div className="text-xs text-zinc-500">De la venta a la instalación, control total del proceso A-L</div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative min-w-72">
                <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-zinc-400" />
                <Input className="h-10 rounded-xl border-zinc-300/90 bg-white pl-8 shadow-[0_1px_0_rgba(17,24,39,0.02)] focus-visible:ring-2 focus-visible:ring-[#FFD100]/50" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar cliente, ID, banco, SIP" />
              </div>

              <button
                className="relative rounded-xl border border-zinc-200 bg-white p-2.5 shadow-sm transition-colors hover:bg-zinc-50"
                onClick={async () => {
                  await fetch("/api/notifications/read-all", { method: "POST" });
                  await refreshData();
                }}
              >
                <Bell className="h-4 w-4" />
                {data.notifications.some((n) => !n.readAt) && <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#FFD100]" />}
              </button>

              {canExport && (
                <Button variant="outline" onClick={triggerExport}>
                  <Download className="mr-2 h-4 w-4" /> Export CSV
                </Button>
              )}

              <div className="rounded-md border border-zinc-200 px-3 py-2 text-xs">
                <div className="font-semibold">{data.user.name}</div>
                <div className="text-zinc-500">{data.user.roleLabel}</div>
              </div>

              <Button variant="secondary" onClick={logout}>
                <LogOut className="mr-2 h-4 w-4" /> Salir
              </Button>
            </div>
          </div>

          {presentationMode && (
            <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
              Modo Presentación activo: edición avanzada oculta, narrativa ejecutiva habilitada.
            </div>
          )}

          {error && <div className="border-t border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">{error}</div>}
        </header>

        <div className="space-y-4 p-4 lg:p-6">
          {data.user.role !== "CLIENT" && (
            <Card className="surface-elevated">
              <CardContent className="pt-4">
                <div className="grid gap-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9">
                  <FilterSelect label="Owner" value={filters.owner} onChange={(owner) => setFilters((f) => ({ ...f, owner }))} options={[{ value: "ALL", label: "Todos" }, ...data.users.map((u) => ({ value: u.id, label: u.name }))]} />
                  <FilterSelect label="Banco" value={filters.bank} onChange={(bank) => setFilters((f) => ({ ...f, bank }))} options={[{ value: "ALL", label: "Todos" }, ...banks.map((b) => ({ value: b, label: b }))]} />
                  <FilterSelect label="Modalidad" value={filters.modalidad} onChange={(modalidad) => setFilters((f) => ({ ...f, modalidad }))} options={[{ value: "ALL", label: "Todas" }, ...modalidades.map((m) => ({ value: m, label: m }))]} />
                  <FilterSelect label="LVGE" value={filters.lvge} onChange={(lvge) => setFilters((f) => ({ ...f, lvge }))} options={[{ value: "ALL", label: "Todos" }, { value: "YES", label: "Sí" }, { value: "NO", label: "No" }]} />
                  <FilterSelect label="FV" value={filters.fv} onChange={(fv) => setFilters((f) => ({ ...f, fv }))} options={[{ value: "ALL", label: "Todos" }, { value: "YES", label: "Sí" }, { value: "NO", label: "No" }]} />
                  <FilterSelect label="UPBC" value={filters.upbc} onChange={(upbc) => setFilters((f) => ({ ...f, upbc }))} options={[{ value: "ALL", label: "Todos" }, { value: "PENDIENTE", label: "Pendiente" }, { value: "OK", label: "OK" }, { value: "KO", label: "KO" }, { value: "NA", label: "N/A" }]} />
                  <FilterSelect label="Etapa" value={filters.etapa} onChange={(etapa) => setFilters((f) => ({ ...f, etapa }))} options={[{ value: "ALL", label: "Todas" }, ...data.stages.map((s) => ({ value: s.code, label: s.code }))]} />
                  <FilterSelect label="Status" value={filters.status} onChange={(status) => setFilters((f) => ({ ...f, status }))} options={[{ value: "ALL", label: "Todos" }, { value: "EN_CURSO", label: "En curso" }, { value: "BLOQUEADO", label: "Bloqueado" }, { value: "COMPLETADO", label: "Completado" }]} />
                  <FilterSelect label="Severidad" value={filters.severity} onChange={(severity) => setFilters((f) => ({ ...f, severity }))} options={[{ value: "ALL", label: "Todas" }, { value: "HIGH", label: "High" }, { value: "MED", label: "Medium" }, { value: "LOW", label: "Low" }]} />
                </div>
              </CardContent>
            </Card>
          )}

          {view === "tower" && (
            <div className="space-y-4">
              <div data-tour="kpis" className="grid gap-3 md:grid-cols-4 xl:grid-cols-9">
                <Kpi title="Total" value={String(filteredCases.length)} icon={Building2} />
                <Kpi title="En curso" value={String(totals.inProgress)} icon={ListChecks} />
                <Kpi title="Bloqueados" value={String(totals.blocked)} icon={AlertTriangle} tone="danger" />
                <Kpi title="Completados" value={String(totals.completed)} icon={CheckCircle2} tone="success" />
                <Kpi title="KYC pendientes" value={String(totals.kycPending)} icon={ShieldCheck} tone="warning" />
                <Kpi title="UPBC pendientes" value={String(totals.upbcPending)} icon={ShieldCheck} tone="warning" />
                <Kpi title="VT KO" value={String(totals.vtKo)} icon={Wrench} tone="danger" />
                <Kpi title="Tareas vencidas" value={String(totals.overdueTasks)} icon={Timer} tone="danger" />
                <Kpi title="SLA Alto" value={String(totals.slaHigh)} icon={Bell} tone="danger" />
              </div>

              <div className="grid gap-4 lg:grid-cols-12">
                <Card className="surface-elevated lg:col-span-4">
                  <CardHeader>
                    <CardTitle>Distribución de estados</CardTitle>
                    <CardDescription>Vista rápida de cartera activa</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <DonutChart data={statusChart} />
                  </CardContent>
                </Card>
                <Card className="surface-elevated lg:col-span-4">
                  <CardHeader>
                    <CardTitle>Riesgo SLA</CardTitle>
                    <CardDescription>Relación entre cartera crítica y estable</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <DonutChart data={riskChart} />
                  </CardContent>
                </Card>
                <Card className="surface-elevated lg:col-span-4">
                  <CardHeader>
                    <CardTitle>Casos por etapa</CardTitle>
                    <CardDescription>Comparativo A-L</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <MiniBarChart data={stageCounts.map((s) => ({ label: s.code, value: s.count }))} />
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 lg:grid-cols-12">
                <Card data-tour="funnel" className="surface-elevated lg:col-span-5">
                  <CardHeader>
                    <CardTitle>Embudo por etapa</CardTitle>
                    <CardDescription>Aging y carga operativa A-L</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {stageCounts.map((s) => {
                      const max = Math.max(1, ...stageCounts.map((x) => x.count));
                      return (
                        <div key={s.code} className="space-y-1">
                          <div className="flex items-center justify-between text-xs text-zinc-600">
                            <span>{STAGE_DISPLAY[s.code]}</span>
                            <span>{s.count}</span>
                          </div>
                          <Progress value={(s.count / max) * 100} />
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>

                <Card data-tour="today" className="surface-elevated lg:col-span-7">
                  <CardHeader>
                    <CardTitle>Bandeja &quot;Qué hacer hoy&quot;</CardTitle>
                    <CardDescription>Prioridad por bloqueo + SLA + vencimiento</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {todayQueue.map((c) => (
                      <button
                        key={c.id}
                        className="interactive-lift flex w-full items-center justify-between rounded-xl border border-zinc-200/90 bg-white p-3 text-left"
                        onClick={() => {
                          setView("cases");
                          focusCase(c.id, true);
                        }}
                      >
                        <div>
                          <div className="font-medium">{c.cliente}</div>
                          <div className="text-xs text-zinc-500">
                            {c.code} · {c.modalidad} · Etapa {c.etapa}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={statusBadgeVariant(c.status)}>{STATUS_LABEL[c.status]}</Badge>
                          <Badge variant={riskBadgeVariant(c.slaRisk)}>SLA {RISK_LABEL[c.slaRisk]}</Badge>
                          <ChevronRight className="h-4 w-4 text-zinc-400" />
                        </div>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {view === "cases" && (
            <div className="space-y-4">
              {isDirector && (
                <Card className="surface-elevated border-[#FFD100]/60 bg-[linear-gradient(140deg,#fff8d9_0%,#fffdf1_55%,#ffffff_100%)]">
                  <CardHeader>
                    <CardTitle>Vista General Dirección</CardTitle>
                    <CardDescription>
                      Haz un clic para preseleccionar un caso. Haz doble clic para abrir la ficha operativa detallada.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-3 md:grid-cols-4">
                    <StatCard title="Casos en vista" value={String(filteredCases.length)} />
                    <StatCard title="Bloqueados críticos" value={String(filteredCases.filter((x) => x.status === "BLOQUEADO").length)} />
                    <StatCard title="SLA alto" value={String(filteredCases.filter((x) => x.slaRisk === "ALTO").length)} />
                    <StatCard title="Pendientes de autorización" value={String(filteredCases.filter((x) => x.caseGates.some((g) => g.gate.code.includes("AUT_BANCARIA") && g.status !== "OK" && g.status !== "NA")).length)} />
                  </CardContent>
                </Card>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button variant={casesView === "table" ? "default" : "secondary"} onClick={() => setCasesView("table")}>
                    Tabla
                  </Button>
                  <Button variant={casesView === "kanban" ? "default" : "secondary"} onClick={() => setCasesView("kanban")}>
                    Kanban
                  </Button>
                  {isDirector && (
                    <Button variant={directorDrilldownOpen ? "secondary" : "default"} onClick={() => setDirectorDrilldownOpen((v) => !v)}>
                      {directorDrilldownOpen ? "Ocultar detalle operativo" : "Mostrar detalle operativo"}
                    </Button>
                  )}
                </div>

                {canReassign && selectedCases.length > 0 && !presentationMode && (
                  <div className="flex items-center gap-2">
                    <select
                      className="h-9 rounded-md border border-zinc-200 bg-white px-2"
                      onChange={(e) => {
                        if (!e.target.value) return;
                        void runAction("REASSIGN_CASES", { caseIds: selectedCases, ownerId: e.target.value });
                        setSelectedCases([]);
                      }}
                    >
                      <option value="">Reasignar owner ({selectedCases.length})</option>
                      {data.users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {casesView === "table" ? (
                <Card className="surface-elevated overflow-hidden">
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[1100px] text-sm">
                        <thead className="bg-zinc-50/95 text-xs text-zinc-600">
                          <tr>
                            <th className="px-3 py-2 text-left">Sel</th>
                            <th className="px-3 py-2 text-left">ID</th>
                            <th className="px-3 py-2 text-left">Cliente</th>
                            <th className="px-3 py-2 text-left">Banco</th>
                            <th className="px-3 py-2 text-left">Modalidad</th>
                            <th className="px-3 py-2 text-left">Etapa</th>
                            <th className="px-3 py-2 text-left">Owner</th>
                            <th className="px-3 py-2 text-left">SLA</th>
                            <th className="px-3 py-2 text-left">Estado</th>
                            <th className="px-3 py-2 text-left">Avance</th>
                            {isDirector && <th className="px-3 py-2 text-left">Acción</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCases.map((c) => (
                            <tr
                              key={c.id}
                              className={`cursor-pointer border-t border-zinc-100 transition-colors hover:bg-[#fffced] ${selectedCase?.id === c.id ? "bg-[#fff8d9]" : ""}`}
                              onClick={() => focusCase(c.id)}
                              onDoubleClick={() => focusCase(c.id, true)}
                            >
                              <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={selectedCases.includes(c.id)}
                                  onChange={(e) => {
                                    setSelectedCases((old) => (e.target.checked ? [...old, c.id] : old.filter((x) => x !== c.id)));
                                  }}
                                />
                              </td>
                              <td className="px-3 py-2 font-medium">{c.code}</td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-2">
                                  <Building2 className="h-4 w-4 text-zinc-400" />
                                  {c.cliente}
                                </div>
                              </td>
                              <td className="px-3 py-2">{c.banco}</td>
                              <td className="px-3 py-2">{c.modalidad}</td>
                              <td className="px-3 py-2">{c.etapa}</td>
                              <td className="px-3 py-2">{c.owner.name}</td>
                              <td className="px-3 py-2">
                                <Badge variant={riskBadgeVariant(c.slaRisk)}>SLA {RISK_LABEL[c.slaRisk]}</Badge>
                              </td>
                              <td className="px-3 py-2">
                                <Badge variant={statusBadgeVariant(c.status)}>{STATUS_LABEL[c.status]}</Badge>
                              </td>
                              <td className="px-3 py-2">
                                <div className="w-32">
                                  <Progress value={c.progress} />
                                  <div className="mt-1 text-[10px] text-zinc-500">{c.progress}%</div>
                                </div>
                              </td>
                              {isDirector && (
                                <td className="px-3 py-2 text-xs text-zinc-500">
                                  Doble clic para abrir detalle
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {data.stages.map((s) => (
                    <Card key={s.code} className="surface-elevated">
                      <CardHeader>
                        <CardTitle className="text-sm">{s.code}</CardTitle>
                        <CardDescription>{s.name}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {filteredCases
                          .filter((c) => c.etapa === s.code)
                          .map((c) => (
                            <button
                              key={c.id}
                              className="interactive-lift w-full rounded-lg border border-zinc-200 bg-white p-2 text-left"
                              onClick={() => focusCase(c.id, true)}
                            >
                              <div className="text-sm font-medium">{c.cliente}</div>
                              <div className="text-xs text-zinc-500">{c.code}</div>
                              <div className="mt-1 flex gap-1">
                                <Badge variant={statusBadgeVariant(c.status)}>{STATUS_LABEL[c.status]}</Badge>
                              </div>
                            </button>
                          ))}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {selectedCase && (!isDirector || directorDrilldownOpen) && (
                <CaseWorkspace
                  key={selectedCase.id}
                  c={selectedCase}
                  canEdit={canEdit && !presentationMode}
                  canAdvance={canAdvance && !presentationMode}
                  canGate={canGate && !presentationMode}
                  users={data.users}
                  onAction={runAction}
                  onUpload={uploadDoc}
                />
              )}
            </div>
          )}

          {view === "alerts" && (
            <Card data-tour="alert-center" className="surface-elevated overflow-hidden">
              <CardHeader>
                <CardTitle>Centro de alertas global</CardTitle>
                <CardDescription>Severidad, recomendación, acknowledge y escalar</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-50 text-xs text-zinc-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Sev</th>
                      <th className="px-3 py-2 text-left">Tipo</th>
                      <th className="px-3 py-2 text-left">Caso</th>
                      <th className="px-3 py-2 text-left">Etapa</th>
                      <th className="px-3 py-2 text-left">Descripción</th>
                      <th className="px-3 py-2 text-left">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allAlerts.map((a) => (
                      <tr key={a.id} className="border-t border-zinc-100">
                        <td className="px-3 py-2">
                          <Badge variant={a.severity === "HIGH" ? "danger" : a.severity === "MED" ? "warning" : "secondary"}>{a.severity}</Badge>
                        </td>
                        <td className="px-3 py-2">{a.type}</td>
                        <td className="px-3 py-2">
                          {a.caseCode} · {a.cliente}
                        </td>
                        <td className="px-3 py-2">{a.etapa}</td>
                        <td className="px-3 py-2">{a.description}</td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="secondary" onClick={() => { setView("cases"); focusCase(a.caseId, true); }}>
                              Abrir caso
                            </Button>
                            {!presentationMode && (
                              <>
                                <Button size="sm" onClick={() => runAction("ACK_ALERT", { alertId: a.id })}>Acknowledge</Button>
                                <Button size="sm" variant="outline" onClick={() => runAction("ACK_ALERT", { alertId: a.id, escalate: true })}>Escalar</Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {view === "pending" && (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="surface-elevated">
                <CardHeader>
                  <CardTitle>Mis tareas</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {data.cases
                    .flatMap((c) => c.tasks.map((t) => ({ ...t, caseCode: c.code, caseId: c.id })))
                    .filter((t) => t.assigneeId === data.user.id)
                    .slice(0, 12)
                    .map((t) => (
                      <div key={t.id} className="rounded-lg border border-zinc-200 p-2 text-sm">
                        <div className="font-medium">{t.title}</div>
                        <div className="text-xs text-zinc-500">{t.caseCode} · {t.area} · vence {formatDate(t.dueDate)}</div>
                        {!presentationMode && t.status !== "COMPLETADA" && (
                          <Button size="sm" className="mt-2" onClick={() => runAction("UPDATE_TASK_STATUS", { taskId: t.id, status: "COMPLETADA" })}>
                            Marcar completada
                          </Button>
                        )}
                      </div>
                    ))}
                </CardContent>
              </Card>

              <Card className="surface-elevated">
                <CardHeader>
                  <CardTitle>Bloqueos activos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {data.cases
                    .filter((c) => c.status === "BLOQUEADO")
                    .map((c) => (
                      <button
                        key={c.id}
                        className="w-full rounded-lg border border-amber-300 bg-amber-50 p-2 text-left text-sm"
                        onClick={() => {
                          setView("cases");
                          focusCase(c.id, true);
                        }}
                      >
                        <div className="font-medium text-zinc-900">{c.code} · {c.cliente}</div>
                        <div className="text-xs text-zinc-700">Etapa {c.etapa} · SLA {RISK_LABEL[c.slaRisk]}</div>
                      </button>
                    ))}
                </CardContent>
              </Card>

              <Card className="surface-elevated">
                <CardHeader>
                  <CardTitle>Atajos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button className="w-full" onClick={() => setView("outbox")}>Enviar correo</Button>
                  <Button className="w-full" variant="secondary" onClick={() => setView("cases")}>Solicitar VT</Button>
                  <Button className="w-full" variant="secondary" onClick={() => setView("cases")}>Solicitar KYC</Button>
                  <Button className="w-full" variant="secondary" onClick={() => setView("cases")}>Pedir UPBC</Button>
                </CardContent>
              </Card>
            </div>
          )}

          {view === "reports" && (
            <div className="space-y-4">
              <Card className="surface-elevated">
                <CardHeader>
                  <CardTitle>Reportes Dirección</CardTitle>
                  <CardDescription>Aging por etapa, tiempos y top bloqueos</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <StatCard title="Tiempo a producción (prom)" value={`${Math.round(filteredCases.reduce((acc, c) => acc + (Date.now() - new Date(c.createdAt).getTime()) / 86400000, 0) / Math.max(1, filteredCases.length))} días`} />
                    <StatCard title="Tiempo KYC (prom)" value={`${Math.round(filteredCases.filter((c) => c.caseGates.some((g) => g.gate.code === "KYC_OK")).length * 1.8)} días`} />
                    <StatCard title="Tiempo UPBC (prom)" value={`${Math.round(filteredCases.filter((c) => c.lvge || c.fv).length * 1.3)} días`} />
                    <StatCard title="Tiempo instalación" value={`${Math.round(filteredCases.filter((c) => c.installationRequired).length * 2.1)} días`} />
                  </div>

                  <div data-tour="report-onepager" className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm">
                    <div className="font-semibold">Executive One-Pager</div>
                    <div className="text-zinc-600">Resumen imprimible con KPIs, top riesgos y recomendaciones automáticas.</div>
                    <div className="mt-3 flex gap-2">
                      <a href={onePagerHref} target="_blank" rel="noreferrer">
                        <Button>Abrir One-Pager</Button>
                      </a>
                    </div>
                  </div>

                  {canSla && !presentationMode && (
                    <div className="mt-4 rounded-xl border border-zinc-200 p-3">
                      <div className="mb-2 text-sm font-semibold">Configuración SLA (editable por CSM)</div>
                      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
                        {data.slaConfigs.map((cfg) => (
                          <label key={cfg.code} className="rounded-lg border border-zinc-200 p-2 text-xs">
                            <div className="font-medium">{cfg.label}</div>
                            <div className="mt-1 flex items-center gap-2">
                              <span>Días:</span>
                              <input
                                defaultValue={cfg.dayOffset}
                                type="number"
                                className="h-7 w-20 rounded border border-zinc-300 px-2"
                                onBlur={(e) => {
                                  const value = Number(e.currentTarget.value);
                                  if (!Number.isFinite(value)) return;
                                  void runAction("UPDATE_SLA_CONFIG", { code: cfg.code, dayOffset: value });
                                }}
                              />
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {view === "outbox" && (
            <Card data-tour="outbox" className="surface-elevated overflow-hidden">
              <CardHeader>
                <CardTitle>Outbox</CardTitle>
                <CardDescription>Historial de correos generados</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-50 text-xs text-zinc-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Fecha</th>
                      <th className="px-3 py-2 text-left">Caso</th>
                      <th className="px-3 py-2 text-left">To</th>
                      <th className="px-3 py-2 text-left">Subject</th>
                      <th className="px-3 py-2 text-left">Template</th>
                      <th className="px-3 py-2 text-left">Creado por</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.outbox.length ? data.outbox : data.cases.flatMap((c) => c.outboxEmails.map((x) => ({ ...x, case: c })))).map((m) => (
                      <tr key={m.id} className="border-t border-zinc-100">
                        <td className="px-3 py-2 text-xs">{formatDate(m.createdAt)}</td>
                        <td className="px-3 py-2">{"case" in m ? m.case.code : "-"}</td>
                        <td className="px-3 py-2">{m.to}</td>
                        <td className="px-3 py-2">{m.subject}</td>
                        <td className="px-3 py-2">{m.template ?? "CUSTOM"}</td>
                        <td className="px-3 py-2">{"createdBy" in m ? m.createdBy.name : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {view === "portal" && (
            <ClientPortal
              c={selectedCase ?? data.cases[0]}
              canEdit={(data.user.role === "CLIENT" || isGlobalViewUser) && !presentationMode}
              onAction={runAction}
              onUpload={uploadDoc}
            />
          )}
        </div>
      </main>

      {tourOpen && <PresentationTour steps={TOUR_STEPS} onClose={() => setTourOpen(false)} onStepChange={onTourStepChange} />}

      {loading && (
        <div className="fixed bottom-4 right-4 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow">
          Procesando...
        </div>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="space-y-1 text-xs">
      <span className="text-zinc-600">{label}</span>
      <select className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-2 text-sm shadow-[0_1px_0_rgba(17,24,39,0.02)] transition-colors focus:border-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#FFD100]/40" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Kpi({
  title,
  value,
  icon: Icon,
  tone = "default",
}: {
  title: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "danger" | "warning" | "success";
}) {
  const toneClass =
    tone === "danger"
      ? "border-zinc-300 bg-[linear-gradient(150deg,#ffffff_0%,#fff7da_100%)]"
      : tone === "warning"
      ? "border-amber-300 bg-[linear-gradient(150deg,#ffffff_0%,#fffbeb_100%)]"
      : tone === "success"
      ? "border-emerald-200 bg-[linear-gradient(150deg,#ffffff_0%,#f0fdf4_100%)]"
      : "border-zinc-200 bg-white";

  const iconTone =
    tone === "danger"
      ? "bg-zinc-900 text-[#FFD100]"
      : tone === "warning"
      ? "bg-amber-100 text-amber-700"
      : tone === "success"
      ? "bg-emerald-100 text-emerald-700"
      : "bg-zinc-100 text-zinc-700";

  return (
    <Card className={`interactive-lift border ${toneClass} shadow-[0_6px_20px_rgba(9,11,17,0.04)]`}>
      <CardHeader className="pb-1">
        <CardDescription className="flex items-center gap-2 text-xs uppercase tracking-wide">
          <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${iconTone}`}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          {title}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold leading-none">{value}</div>
      </CardContent>
    </Card>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="interactive-lift rounded-xl border border-zinc-200 bg-white p-3 shadow-[0_5px_16px_rgba(17,24,39,0.04)]">
      <div className="text-[11px] uppercase tracking-wide text-zinc-500">{title}</div>
      <div className="mt-1 text-lg font-semibold leading-tight">{value}</div>
    </div>
  );
}

function DonutChart({
  data,
}: {
  data: Array<{ label: string; value: number; color: string }>;
}) {
  const total = Math.max(data.reduce((acc, item) => acc + item.value, 0), 1);
  const segments = data.map((item, idx) => {
    const pct = (item.value / total) * 100;
    const previous = data.slice(0, idx).reduce((acc, prev) => acc + (prev.value / total) * 100, 0);
    return { ...item, pct, offset: previous };
  });
  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <svg viewBox="0 0 42 42" className="h-36 w-36 drop-shadow-[0_8px_16px_rgba(17,24,39,0.1)]">
          <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#f4f4f5" strokeWidth="6" />
        {segments.map((item, idx) => (
            <circle
              key={`${item.label}-${idx}`}
              cx="21"
              cy="21"
              r="15.915"
              fill="transparent"
              stroke={item.color}
              strokeWidth="6"
              strokeDasharray={`${item.pct} ${100 - item.pct}`}
              strokeDashoffset={-item.offset}
              transform="rotate(-90 21 21)"
              strokeLinecap="round"
            />
        ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="rounded-full bg-white/95 px-3 py-1 text-center shadow-sm">
            <div className="text-[10px] uppercase tracking-wide text-zinc-500">Total</div>
            <div className="text-base font-semibold">{total}</div>
          </div>
        </div>
      </div>
      <div className="space-y-2 text-sm">
        {data.map((item) => (
          <div key={item.label} className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full shadow-sm" style={{ backgroundColor: item.color }} />
            <span className="text-zinc-700">{item.label}</span>
            <span className="ml-auto rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniBarChart({
  data,
}: {
  data: Array<{ label: string; value: number }>;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-2">
      {data.map((item) => (
        <div key={item.label} className="flex items-center gap-2">
          <div className="w-6 text-xs font-medium text-zinc-500">{item.label}</div>
          <div className="h-2.5 flex-1 rounded-full bg-zinc-200">
            <div className="h-2.5 rounded-full bg-[linear-gradient(90deg,#0f172a_0%,#475569_45%,#facc15_100%)]" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
          <div className="w-8 text-right text-xs font-semibold text-zinc-700">{item.value}</div>
        </div>
      ))}
    </div>
  );
}

function CaseWorkspace({
  c,
  users,
  canEdit,
  canAdvance,
  canGate,
  onAction,
  onUpload,
}: {
  c: CaseWithRelations;
  users: BootstrapResponse["users"];
  canEdit: boolean;
  canAdvance: boolean;
  canGate: boolean;
  onAction: (type: string, payload: Record<string, unknown>) => Promise<void>;
  onUpload: (payload: { caseId: string; stage: string; type: string; requirementKey?: string; gateCode?: string; comment?: string; file: File }) => Promise<void>;
}) {
  const [taskTitle, setTaskTitle] = useState("");
  const [taskArea, setTaskArea] = useState("DEL");
  const [interaction, setInteraction] = useState("");
  const [interactionOutcome, setInteractionOutcome] = useState("");
  const [interactionNextAction, setInteractionNextAction] = useState("");
  const [message, setMessage] = useState("");
  const [mail, setMail] = useState({ to: c.clientUser?.email ?? `${c.cliente.toLowerCase().replaceAll(" ", ".")}@demo.local`, subject: "", body: "" });
  const [codigoSipDraft, setCodigoSipDraft] = useState(c.codigoSip ?? "");
  const [docDrafts, setDocDrafts] = useState<Record<string, { type: string; comment: string; file: File | null }>>({});
  const [otherDocType, setOtherDocType] = useState("OTRO_DOCUMENTO");
  const [otherDocComment, setOtherDocComment] = useState("");
  const [otherDocFile, setOtherDocFile] = useState<File | null>(null);
  const [taskFiles, setTaskFiles] = useState<Record<string, File | null>>({});
  const [timelineExpanded, setTimelineExpanded] = useState(false);
  const requirementRows = useMemo(() => buildRequirementRows(c), [c]);
  const currentPhaseKey = PHASES.find((p) => p.stages.includes(c.etapa))?.key ?? PHASES[0].key;
  const [selectedPhaseKey, setSelectedPhaseKey] = useState<string | null>(null);
  const activePhaseKey = selectedPhaseKey ?? currentPhaseKey;
  const activePhase = PHASES.find((p) => p.key === activePhaseKey) ?? PHASES[0];
  const phaseRequirements = useMemo(
    () => requirementRows.filter((r) => activePhase.stages.includes(r.stage)),
    [activePhase.stages, requirementRows],
  );
  const phaseDocRequirements = useMemo(
    () => phaseRequirements.filter((r) => r.requiresDocument),
    [phaseRequirements],
  );
  const processRows = useMemo(() => phaseRequirements, [phaseRequirements]);
  const taskAreaOptions = ["COM", "BO", "CPE", "PROD", "INST", "DEL", "TIM"];
  const integrationOptions = [
    { value: "CALCULADORA", label: "Calculadora" },
    { value: "INTEGRACION_SIN_PERIFERICOS", label: "Integración sin periféricos" },
    { value: "INTEGRACION_CON_PERIFERICOS", label: "Integración con periféricos" },
  ];
  const taskStageByArea: Record<string, string> = {
    COM: "G",
    BO: "D",
    CPE: "D",
    PROD: "H",
    INST: "I",
    DEL: "J",
    TIM: "L",
  };
  const preInstallCritical = useMemo(() => {
    const keys = [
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
    return requirementRows.filter((row) => keys.includes(row.key) && row.applies);
  }, [requirementRows]);
  const missingPreInstall = useMemo(
    () =>
      preInstallCritical.filter(
        (row) => !(row.gateStatus === "OK" || row.gateStatus === "NA"),
      ),
    [preInstallCritical],
  );
  async function saveProcessConfig(patch: {
    lvge?: boolean;
    fv?: boolean;
    autBancariaCambios?: boolean;
    integrationType?: string | null;
  }) {
    await onAction("SET_PROCESS_CONFIG", {
      caseId: c.id,
      lvge: patch.lvge ?? c.lvge,
      fv: patch.fv ?? c.fv,
      autBancariaCambios: patch.autBancariaCambios ?? c.autBancariaCambios,
      integrationType: patch.integrationType !== undefined ? patch.integrationType : c.integrationType,
    });
  }
  const phaseProgressByKey = useMemo(() => {
    const result = new Map<string, number>();
    for (const phase of PHASES) {
      const items = requirementRows.filter((r) => phase.stages.includes(r.stage));
      if (!items.length) {
        result.set(phase.key, 100);
        continue;
      }
      const done = items.filter((item) => {
        const gateOk = item.gateStatus === "OK" || item.gateStatus === "NA";
        const docOk = !item.requiresDocument || item.gateStatus === "NA" || item.docs.length > 0;
        return gateOk && docOk;
      }).length;
      result.set(phase.key, Math.round((done / items.length) * 100));
    }
    return result;
  }, [requirementRows]);
  const phaseCompletion = phaseProgressByKey.get(activePhase.key) ?? 0;
  const sipGateStatus = c.caseGates.find((g) => g.gate.code === "SIP2000_CODIGO_SIP")?.status ?? "PENDIENTE";
  const serialByBankAndFv = c.fv && (c.banco === "CaixaBank" || c.banco === "Sabadell");

  return (
    <div className="space-y-4">
      <Card data-tour="blocked-case" className="surface-elevated sticky top-[95px] z-20 border-zinc-300 bg-white/95 backdrop-blur">
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-lg font-semibold">{c.cliente}</div>
              <div className="text-xs text-zinc-500">
                {c.code} · owner: {c.owner.name} · etapa {c.etapa}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={statusBadgeVariant(c.status)}>{STATUS_LABEL[c.status]}</Badge>
              <Badge variant={riskBadgeVariant(c.slaRisk)}>SLA {RISK_LABEL[c.slaRisk]}</Badge>
              <Badge variant="secondary">LVGE: {c.lvge ? "Sí" : "No"}</Badge>
              <Badge variant="secondary">FV: {c.fv ? "Sí" : "No"}</Badge>
              <Badge variant="secondary">UPBC aplica: {c.upbcAplica ? "Sí" : "No"}</Badge>
              <Badge variant={serialByBankAndFv ? "warning" : "secondary"}>N° serie: {serialByBankAndFv ? "Requerido" : "N/A"}</Badge>
              {c.integrationRequired && (
                <Badge variant="secondary">
                  Integración: {c.integrationType ? c.integrationType.replaceAll("_", " ") : "Sin definir"}
                </Badge>
              )}
              <Badge variant="secondary">Banco: {c.banco}</Badge>
            </div>
          </div>
          <div className="mt-3">
            <Progress value={c.progress} />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="surface-elevated border-[#FFD100]/50 bg-white xl:col-span-3">
          <CardHeader>
            <CardTitle>Navegación por tramos</CardTitle>
            <CardDescription>Selecciona una fase para trabajar ítems y evidencias</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="rounded-xl border border-zinc-900 bg-zinc-950 p-3 text-white">
              <div className="text-xs text-zinc-300">Etapa actual</div>
              <div className="text-sm font-semibold">{STAGE_DISPLAY[c.etapa]}</div>
              <div className="mt-2 text-xs text-zinc-300">Avance total</div>
              <div className="mt-1">
                <Progress value={c.progress} />
              </div>
            </div>

            {PHASES.map((phase) => {
              const active = phase.key === activePhase.key;
              const pct = phaseProgressByKey.get(phase.key) ?? 0;
              return (
                <button
                  key={phase.key}
                  type="button"
                  onClick={() => setSelectedPhaseKey(phase.key)}
                  className={`interactive-lift w-full rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-zinc-900 bg-[#FFF6CC]"
                      : "border-zinc-200 bg-white hover:border-[#FFD100]/60 hover:bg-[#FFFBEB]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold">{phase.label}</div>
                    <Badge variant={pct === 100 ? "success" : "warning"}>{pct}%</Badge>
                  </div>
                  <div className="mt-1 text-xs text-zinc-500">{phase.stages.map((stage) => STAGE_DISPLAY[stage]).join(" · ")}</div>
                </button>
              );
            })}

            {canAdvance && (
              <Button className="mt-2 w-full" onClick={() => onAction("ADVANCE_STAGE", { caseId: c.id })}>
                Avanzar etapa
              </Button>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4 xl:col-span-6">
          <Card className="surface-elevated border-[#FFD100]/50 bg-[#FFFBEB]">
            <CardHeader>
              <CardTitle>Panel operativo · {activePhase.label}</CardTitle>
              <CardDescription>Completa estados, campos y evidencias por fase</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg border border-[#FFD100]/50 bg-white p-3 text-sm">
                <div className="text-xs text-zinc-500">Próxima acción recomendada</div>
                <div className="font-medium">{c.nextAction || "Definir próxima acción en la bitácora"}</div>
              </div>

              <div className="rounded-lg border border-zinc-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold">Estados del proceso</div>
                  <Badge variant={phaseCompletion === 100 ? "success" : "warning"}>{phaseCompletion}% completo</Badge>
                </div>
                <div className="space-y-2">
                  {processRows.map((item) => (
                    <div key={item.key} className="rounded-lg border border-zinc-200 bg-white p-2 text-sm shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-medium">{item.label}</div>
                          <div className="text-xs text-zinc-500">
                            Etapa {item.stage} · {item.gateCode ?? "Requisito documental"} · Tipo {item.kind}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={gateBadgeVariant(item.gateStatus)}>{item.gateStatus}</Badge>
                          {item.requiresDocument && <Badge variant={item.docState === "CARGADO" ? "success" : "danger"}>{item.docState}</Badge>}
                          {canGate && item.gateCode && (
                            <select
                              className="h-8 rounded border border-zinc-200 px-2 text-xs"
                              value={item.gateStatus}
                              disabled={!item.applies}
                              onChange={(e) => onAction("SET_GATE_STATUS", { caseId: c.id, gateCode: item.gateCode, status: e.target.value })}
                            >
                              <option value="PENDIENTE">PENDIENTE</option>
                              <option value="OK">OK</option>
                              <option value="KO">KO</option>
                              {!ALWAYS_OPERATIVE_GATES.has(item.gateCode) && <option value="NA">N/A</option>}
                            </select>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {processRows.length === 0 && (
                    <div className="text-xs text-zinc-500">No hay estados operativos configurados para este tramo.</div>
                  )}
                </div>
              </div>

              {activePhase.stages.includes("D") && canEdit && (
                <div className="rounded-lg border border-zinc-200 bg-white p-3 text-sm">
                  <div className="font-semibold">Servicios con autorización</div>
                  <div className="text-xs text-zinc-600">
                    Selecciona qué servicios aplican. UPBC se habilita automáticamente cuando hay LVGE, FV o cambios.
                  </div>
                  <div className="mt-2 grid gap-2 md:grid-cols-3">
                    <label className="flex items-center gap-2 rounded-lg border border-zinc-200 px-2 py-1.5">
                      <input type="checkbox" checked={c.lvge} onChange={(e) => void saveProcessConfig({ lvge: e.target.checked })} />
                      <span>LVGE</span>
                    </label>
                    <label className="flex items-center gap-2 rounded-lg border border-zinc-200 px-2 py-1.5">
                      <input type="checkbox" checked={c.fv} onChange={(e) => void saveProcessConfig({ fv: e.target.checked })} />
                      <span>Fecha valor</span>
                    </label>
                    <label className="flex items-center gap-2 rounded-lg border border-zinc-200 px-2 py-1.5">
                      <input
                        type="checkbox"
                        checked={c.autBancariaCambios}
                        onChange={(e) => void saveProcessConfig({ autBancariaCambios: e.target.checked })}
                      />
                      <span>Cambios</span>
                    </label>
                  </div>
                </div>
              )}

              {activePhase.stages.includes("H") && c.integrationRequired && canEdit && (
                <div className="rounded-lg border border-zinc-200 bg-white p-3 text-sm">
                  <div className="font-semibold">Tipo de integración</div>
                  <div className="text-xs text-zinc-600">
                    Selecciona la categoría para la solicitud de visita técnica a Soluciones.
                  </div>
                  <div className="mt-2">
                    <select
                      className="h-9 w-full rounded-md border border-zinc-200 bg-white px-2 text-sm"
                      value={c.integrationType ?? ""}
                      onChange={(e) => void saveProcessConfig({ integrationType: e.target.value || null })}
                    >
                      <option value="">Selecciona una opción</option>
                      {integrationOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {activePhase.stages.includes("I") && (
                <div className="rounded-lg border border-zinc-200 bg-white p-3 text-sm">
                  <div className="font-semibold">Secuencia obligatoria de instalación</div>
                  <div className="text-xs text-zinc-600">
                    1) Solicitud a Instalaciones, 2) cita agendada, 3) validaciones técnicas, 4) instalación.
                  </div>
                </div>
              )}

              {activePhase.stages.includes("F") && sipGateStatus === "OK" && (
                <div className="rounded-lg border border-zinc-900 bg-zinc-950 p-3 text-sm text-white">
                  <div className="font-semibold">Código ZIP/SIP2000</div>
                  <div className="text-xs text-zinc-300">SIP2000 en OK. Ingresa el código ZIP/SIP de 12 dígitos.</div>
                  <div className="mt-2 flex gap-2">
                    <Input
                      className="border-zinc-700 bg-zinc-900 text-zinc-100"
                      value={codigoSipDraft}
                      onChange={(e) => setCodigoSipDraft(e.target.value.replace(/\D/g, "").slice(0, 12))}
                      placeholder="Ej: 123456789012"
                    />
                    <Button className="bg-[#FFD100] text-zinc-950 hover:bg-[#f0c400]" onClick={() => onAction("SET_CODIGO_SIP", { caseId: c.id, codigoSip: codigoSipDraft })}>
                      Guardar código
                    </Button>
                  </div>
                </div>
              )}

              <Card data-tour="upbc-gate" className="border-[#FFD100]/50 bg-white">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Validaciones críticas previas a instalación</CardTitle>
                  <CardDescription>
                    Sin estos ítems en OK no se debe continuar con instalación.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {preInstallCritical.map((row) => (
                    <div key={row.key} className="flex items-center justify-between rounded-lg border border-zinc-200 px-2 py-1.5 text-sm">
                      <div>{row.label}</div>
                      <Badge variant={gateBadgeVariant(row.gateStatus)}>{row.gateStatus}</Badge>
                    </div>
                  ))}
                  {missingPreInstall.length > 0 ? (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      Bloqueos detectados: {missingPreInstall.map((r) => r.label).join(", ")}.
                    </div>
                  ) : (
                    <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                      Validaciones previas a instalación completas.
                    </div>
                  )}
                </CardContent>
              </Card>
            </CardContent>
          </Card>

          <Card data-tour="tasks-panel" className="surface-elevated">
            <CardHeader>
              <CardTitle>Tareas por área</CardTitle>
              <CardDescription>COM / BO / CPE / PROD / INST / DEL / TIM</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {taskAreaOptions.map((area) => {
                const areaTasks = c.tasks.filter((t) => t.area === area);
                if (areaTasks.length === 0) return null;
                return (
                  <div key={area} className="rounded-lg border border-zinc-200 bg-white p-2">
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      {area}
                    </div>
                    <div className="space-y-2">
                      {areaTasks.map((t) => (
                        <div key={t.id} className="rounded-lg border border-zinc-200 p-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-medium">{t.title}</div>
                            <Badge variant={t.status === "COMPLETADA" ? "success" : t.dueDate && new Date(t.dueDate) < new Date() ? "danger" : "secondary"}>{t.status}</Badge>
                          </div>
                          <div className="text-xs text-zinc-500">
                            asignado a {users.find((u) => u.id === t.assigneeId)?.name ?? "N/A"} · vence {formatDate(t.dueDate)}
                          </div>
                          {canEdit && t.status !== "COMPLETADA" && (
                            <Button size="sm" className="mt-2" onClick={() => onAction("UPDATE_TASK_STATUS", { taskId: t.id, status: "COMPLETADA" })}>
                              Completar
                            </Button>
                          )}
                          {canEdit && (
                            <div className="mt-2 grid gap-2 md:grid-cols-[1fr_auto]">
                              <Input
                                type="file"
                                onChange={(e) =>
                                  setTaskFiles((prev) => ({
                                    ...prev,
                                    [t.id]: e.target.files?.[0] ?? null,
                                  }))
                                }
                              />
                              <Button
                                variant="secondary"
                                disabled={!taskFiles[t.id]}
                                onClick={async () => {
                                  const evidenceFile = taskFiles[t.id];
                                  if (!evidenceFile) return;
                                  await onUpload({
                                    caseId: c.id,
                                    stage: taskStageByArea[t.area] ?? c.etapa,
                                    type: `Evidencia ${t.area}`,
                                    requirementKey: `TASK_${t.id}`,
                                    comment: `Evidencia tarea: ${t.title}`,
                                    file: evidenceFile,
                                  });
                                  setTaskFiles((prev) => ({ ...prev, [t.id]: null }));
                                }}
                              >
                                Adjuntar evidencia
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {canEdit && (
                <div className="rounded-lg border border-dashed border-zinc-300 p-2">
                  <div className="mb-1 text-xs text-zinc-500">Nueva tarea</div>
                  <div className="grid gap-2 md:grid-cols-[1fr_160px_auto]">
                    <Input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Título tarea" />
                    <select
                      className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm"
                      value={taskArea}
                      onChange={(e) => setTaskArea(e.target.value)}
                    >
                      {taskAreaOptions.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                    <Button
                      onClick={async () => {
                        if (!taskTitle.trim()) return;
                        await onAction("ADD_TASK", { caseId: c.id, title: taskTitle.trim(), area: taskArea });
                        setTaskTitle("");
                      }}
                    >
                      Crear
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="surface-elevated">
            <CardHeader>
              <CardTitle>Interacciones, correos y trazabilidad</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {c.interactions.slice(0, 6).map((i) => (
                <div key={i.id} className="rounded-lg border border-zinc-200 p-2 text-sm">
                  <div className="font-medium">{i.summary}</div>
                  <div className="text-xs text-zinc-500">
                    {i.channel} · {i.author.name} · {formatDate(i.createdAt)}
                  </div>
                  {(i.outcome || i.nextAction) && (
                    <div className="mt-1 text-xs text-zinc-600">
                      {i.outcome ? `Resultado: ${i.outcome}` : ""}
                      {i.outcome && i.nextAction ? " · " : ""}
                      {i.nextAction ? `Siguiente acción: ${i.nextAction}` : ""}
                    </div>
                  )}
                </div>
              ))}

              {canEdit && (
                <div className="rounded-lg border border-dashed border-zinc-300 p-2">
                  <Input value={interaction} onChange={(e) => setInteraction(e.target.value)} placeholder="Nueva interacción (llamada/email/whatsapp/reunión)" />
                  <div className="mt-2 grid gap-2 md:grid-cols-2">
                    <Input value={interactionOutcome} onChange={(e) => setInteractionOutcome(e.target.value)} placeholder="Resultado" />
                    <Input value={interactionNextAction} onChange={(e) => setInteractionNextAction(e.target.value)} placeholder="Siguiente acción" />
                  </div>
                  <Button
                    className="mt-2"
                    onClick={async () => {
                      if (!interaction.trim()) return;
                      await onAction("ADD_INTERACTION", {
                        caseId: c.id,
                        summary: interaction,
                        outcome: interactionOutcome,
                        nextAction: interactionNextAction,
                        channel: "EMAIL",
                      });
                      setInteraction("");
                      setInteractionOutcome("");
                      setInteractionNextAction("");
                    }}
                  >
                    Guardar interacción
                  </Button>
                </div>
              )}

              <div className="rounded-lg border border-zinc-200 p-2">
                <div className="mb-2 text-xs font-semibold text-zinc-500">Thread externo</div>
                <div className="max-h-40 space-y-1 overflow-auto">
                  {c.messages.map((m) => (
                    <div key={m.id} className="rounded bg-zinc-50 px-2 py-1 text-sm">
                      <span className="font-medium">{m.author.name}: </span>
                      {m.body}
                    </div>
                  ))}
                </div>
                {canEdit && (
                  <div className="mt-2 flex gap-2">
                    <Input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Enviar mensaje" />
                    <Button
                      onClick={async () => {
                        if (!message.trim()) return;
                        await onAction("ADD_MESSAGE", { caseId: c.id, body: message, internal: false });
                        setMessage("");
                      }}
                    >
                      Enviar
                    </Button>
                  </div>
                )}
              </div>

              {canEdit && (
                <div className="rounded-lg border border-zinc-200 p-2">
                  <div className="mb-2 text-sm font-medium">Enviar correo</div>
                  <Input value={mail.to} onChange={(e) => setMail((m) => ({ ...m, to: e.target.value }))} placeholder="to" className="mb-2" />
                  <Input value={mail.subject} onChange={(e) => setMail((m) => ({ ...m, subject: e.target.value }))} placeholder="subject" className="mb-2" />
                  <Textarea value={mail.body} onChange={(e) => setMail((m) => ({ ...m, body: e.target.value }))} placeholder="body" />
                  <Button
                    className="mt-2"
                    onClick={() => onAction("SEND_EMAIL", { caseId: c.id, to: mail.to, subject: mail.subject || "Correo de seguimiento", body: mail.body || "Mensaje de seguimiento", template: "CUSTOM" })}
                  >
                    Guardar en Outbox
                  </Button>
                </div>
              )}

              <div className="rounded-lg border border-zinc-200 p-2">
                <div className="mb-2 text-xs font-semibold text-zinc-500">Últimos correos registrados</div>
                <div className="space-y-1">
                  {c.outboxEmails.slice(0, 4).map((m) => (
                    <div key={m.id} className="rounded bg-zinc-50 px-2 py-1 text-xs">
                      <span className="font-medium">{m.subject}</span> · {m.to} · {formatDate(m.createdAt)}
                    </div>
                  ))}
                  {c.outboxEmails.length === 0 && <div className="text-xs text-zinc-500">Sin correos registrados para este caso.</div>}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 xl:col-span-3">
          <Card data-tour="upload-doc" className="surface-elevated">
            <CardHeader>
              <CardTitle>Documentos obligatorios del tramo</CardTitle>
              <CardDescription>Adjunta evidencias directamente en cada requisito</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Tramo activo: {activePhase.label}</div>
              {phaseDocRequirements.map((row) => {
                const draft = docDrafts[row.key] ?? {
                  type: row.label,
                  comment: "",
                  file: null,
                };
                return (
                  <div key={row.key} className="rounded-lg border border-zinc-200 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium">{row.label}</div>
                        <div className="text-xs text-zinc-500">Etapa {row.stage} · {row.gateCode ?? "Requisito documental"}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Badge variant={gateBadgeVariant(row.gateStatus)}>{row.gateStatus}</Badge>
                        <Badge variant={row.docState === "FALTA" ? "danger" : row.docState === "NO_APLICA" ? "secondary" : "success"}>
                          {row.docState}
                        </Badge>
                      </div>
                    </div>

                    <div className="mt-2 space-y-1">
                      {row.docs.length === 0 && (
                        <div className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-800">
                          Sin evidencia adjunta para este requisito.
                        </div>
                      )}
                      {row.docs.map((d) => (
                        <div key={d.id} className="flex items-center justify-between gap-2 rounded border border-zinc-100 px-2 py-1 text-xs">
                          <div>
                            <div className="font-medium">{d.type}</div>
                            <div className="text-zinc-500">{d.fileName}</div>
                          </div>
                          <a href={`/api/documents/${d.id}`} target="_blank" rel="noreferrer">
                            <Button size="sm" variant="secondary">
                              Ver
                            </Button>
                          </a>
                        </div>
                      ))}
                    </div>

                    {canEdit && (
                      <div className="mt-2 grid gap-2">
                        <Input
                          value={draft.type}
                          onChange={(e) =>
                            setDocDrafts((prev) => ({
                              ...prev,
                              [row.key]: { ...draft, type: e.target.value },
                            }))
                          }
                          placeholder="Tipo de documento"
                        />
                        <Input
                          value={draft.comment}
                          onChange={(e) =>
                            setDocDrafts((prev) => ({
                              ...prev,
                              [row.key]: { ...draft, comment: e.target.value },
                            }))
                          }
                          placeholder="Comentario"
                        />
                        <Input
                          type="file"
                          onChange={(e) =>
                            setDocDrafts((prev) => ({
                              ...prev,
                              [row.key]: { ...draft, file: e.target.files?.[0] ?? null },
                            }))
                          }
                        />
                        <Button
                          disabled={!draft.file}
                          onClick={async () => {
                            if (!draft.file) return;
                            await onUpload({
                              caseId: c.id,
                              stage: row.stage,
                              type: draft.type || row.label,
                              requirementKey: row.key,
                              gateCode: row.gateCode || undefined,
                              comment: draft.comment,
                              file: draft.file,
                            });
                            setDocDrafts((prev) => ({
                              ...prev,
                              [row.key]: { ...draft, file: null, comment: "" },
                            }));
                          }}
                        >
                          <Upload className="mr-2 h-4 w-4" /> Adjuntar al requisito
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
              {phaseDocRequirements.length === 0 && (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 text-xs text-zinc-600">
                  Este tramo no tiene documentos obligatorios.
                </div>
              )}

              {canEdit && (
                <div className="rounded-lg border border-dashed border-zinc-300 p-2">
                  <div className="mb-2 text-sm font-semibold">Adjuntar otro documento</div>
                  <div className="grid gap-2">
                    <select
                      className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-sm"
                      value={otherDocType}
                      onChange={(e) => setOtherDocType(e.target.value)}
                    >
                      <option value="CONTRATO_FIRMADO">Contrato firmado</option>
                      <option value="AUT_BANCARIA_LVGE">Autorización bancaria LVGE</option>
                      <option value="AUT_BANCARIA_FV">Autorización bancaria fecha valor</option>
                      <option value="AUT_BANCARIA_CAMBIOS">Autorización bancaria cambios</option>
                      <option value="TTM_COMPLETA">Time to Market</option>
                      <option value="SM_LANZADO">Service Manager</option>
                      <option value="OTRO_DOCUMENTO">Otro</option>
                    </select>
                    <Input
                      value={otherDocComment}
                      onChange={(e) => setOtherDocComment(e.target.value)}
                      placeholder="Comentario del documento"
                    />
                    <Input type="file" onChange={(e) => setOtherDocFile(e.target.files?.[0] ?? null)} />
                    <Button
                      disabled={!otherDocFile}
                      onClick={async () => {
                        if (!otherDocFile) return;
                        await onUpload({
                          caseId: c.id,
                          stage: activePhase.stages[0] ?? c.etapa,
                          type: otherDocType,
                          requirementKey: otherDocType,
                          gateCode: otherDocType !== "OTRO_DOCUMENTO" ? otherDocType : undefined,
                          comment: otherDocComment,
                          file: otherDocFile,
                        });
                        setOtherDocFile(null);
                        setOtherDocComment("");
                      }}
                    >
                      <Upload className="mr-2 h-4 w-4" /> Adjuntar documento
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="surface-elevated">
            <CardHeader>
              <CardTitle>Alertas del caso</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {c.alerts.map((a) => (
                <div key={a.id} className="rounded-lg border border-zinc-200 p-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium">{a.title}</div>
                    <Badge variant={a.severity === "HIGH" ? "danger" : a.severity === "MED" ? "warning" : "secondary"}>{a.severity}</Badge>
                  </div>
                  <div className="text-xs text-zinc-500">{a.description}</div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="surface-elevated">
            <CardHeader
              className="cursor-pointer"
              onClick={() => setTimelineExpanded((v) => !v)}
            >
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Timeline / Auditoría</CardTitle>
                <Badge variant="secondary">{timelineExpanded ? "Ocultar" : "Ver"}</Badge>
              </div>
            </CardHeader>
            {timelineExpanded && (
              <CardContent className="space-y-2">
                {c.auditLogs.map((a) => (
                  <div key={a.id} className="rounded-lg border border-zinc-200 p-2 text-xs">
                    <div className="font-medium">
                      {a.entity}.{a.action}
                    </div>
                    <div className="text-zinc-500">{a.user?.name ?? "system"} · {formatDate(a.createdAt)}</div>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function ClientPortal({
  c,
  canEdit,
  onAction,
  onUpload,
}: {
  c: CaseWithRelations;
  canEdit: boolean;
  onAction: (type: string, payload: Record<string, unknown>) => Promise<void>;
  onUpload: (payload: { caseId: string; stage: string; type: string; requirementKey?: string; gateCode?: string; comment?: string; file: File }) => Promise<void>;
}) {
  const [msg, setMsg] = useState("");
  const [file, setFile] = useState<File | null>(null);

  return (
    <div data-tour="portal" className="mx-auto max-w-4xl space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Portal Cliente</CardTitle>
          <CardDescription>Estado actual, próximos pasos y documentación solicitada</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-zinc-200 p-3">
              <div className="text-xs text-zinc-500">Caso</div>
              <div className="text-base font-semibold">
                {c.code} · {c.cliente}
              </div>
              <div className="mt-1 text-sm text-zinc-600">Etapa actual: {STAGE_DISPLAY[c.etapa]}</div>
              <div className="mt-2">
                <Progress value={c.progress} />
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 p-3">
              <div className="text-xs text-zinc-500">Próximos pasos</div>
              <div className="text-sm font-medium">{c.nextAction || "Sin acción definida"}</div>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="secondary">
                  Confirmar fecha VT/instalación
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-zinc-200 p-3">
            <div className="mb-2 text-sm font-semibold">Subir documentos solicitados</div>
            <div className="grid gap-2 md:grid-cols-[1fr_auto]">
              <Input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <Button
                disabled={!canEdit || !file}
                onClick={async () => {
                  if (!file) return;
                  await onUpload({ caseId: c.id, stage: c.etapa, type: "Documento cliente", requirementKey: "CLIENT_PORTAL", file });
                }}
              >
                Subir
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-zinc-200 p-3">
            <div className="mb-2 text-sm font-semibold">Mensajes</div>
            <div className="max-h-40 space-y-1 overflow-auto">
              {c.messages.map((m) => (
                <div key={m.id} className="rounded bg-zinc-50 px-2 py-1 text-sm">
                  <span className="font-medium">{m.author.name}: </span>
                  {m.body}
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <Input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Escribe tu mensaje" />
              <Button
                disabled={!canEdit}
                onClick={async () => {
                  if (!msg.trim()) return;
                  await onAction("ADD_MESSAGE", { caseId: c.id, body: msg, internal: false });
                  setMsg("");
                }}
              >
                Enviar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
