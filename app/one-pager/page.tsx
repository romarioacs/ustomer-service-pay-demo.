import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock3 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getBootstrapData } from "@/lib/bootstrap";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PrintButton } from "@/components/print-button";

export default async function OnePagerPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const data = await getBootstrapData(user.id, user.role.code);
  const cases = data.cases;

  const total = cases.length;
  const blocked = cases.filter((c) => c.status === "BLOQUEADO").length;
  const completed = cases.filter((c) => c.status === "COMPLETADO").length;
  const slaHigh = cases.filter((c) => c.slaRisk === "ALTO").length;

  const topRisk = cases
    .slice()
    .sort((a, b) => {
      const score = (x: (typeof cases)[number]) => {
        let s = 0;
        if (x.status === "BLOQUEADO") s += 100;
        if (x.slaRisk === "ALTO") s += 50;
        s += x.alerts.filter((a) => a.severity === "HIGH").length * 10;
        return s;
      };
      return score(b) - score(a);
    })
    .slice(0, 10);

  const stageCounts = data.stages.map((s) => ({
    stage: s.code,
    count: cases.filter((c) => c.etapa === s.code).length,
  }));

  const maxStage = Math.max(1, ...stageCounts.map((x) => x.count));
  const referenceTs = Math.max(...cases.map((c) => new Date(c.updatedAt).getTime()), 0);
  const avgAge = Math.round(cases.reduce((acc, c) => acc + (referenceTs - new Date(c.createdAt).getTime()) / 86400000, 0) / Math.max(1, total));

  const topBlockers = [
    "KYC pendiente (bloqueo crítico)",
    "UPBC pendiente o KO cuando aplica",
    "VT instalaciones KO",
    "SM no lanzado en etapa J",
    "Tareas SLA vencidas",
  ];

  const recommendations = [
    "Priorizar cartera BLOQUEADO + SLA ALTO en daily operativo.",
    "Establecer escalamiento automático en KYC > D4 y UPBC > D2.",
    "Unificar checklist documental por banco para reducir reprocesos.",
    "Separar capacidad de VT/instalaciones para absorber picos de demanda.",
    "Auditar casos con baja trazabilidad para reducir desvíos de proceso.",
  ];

  return (
    <div className="min-h-screen bg-zinc-100 p-4 print:bg-white print:p-0">
      <style>{`@media print { .no-print { display: none !important; } body { background: white !important; } }`}</style>
      <div className="mx-auto max-w-6xl space-y-4 print:space-y-2">
        <div className="no-print flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-4">
          <div>
            <div className="text-lg font-semibold">Executive One-Pager</div>
            <div className="text-xs text-zinc-500">Prosegur Pay · Customer Service Pay · Resumen Dirección</div>
          </div>
          <PrintButton />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Resumen global</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-4">
            <Metric icon={Clock3} title="Total cartera" value={String(total)} />
            <Metric icon={AlertTriangle} title="Bloqueados" value={String(blocked)} tone="danger" />
            <Metric icon={CheckCircle2} title="Completados" value={String(completed)} tone="success" />
            <Metric icon={AlertTriangle} title="SLA alto" value={String(slaHigh)} tone="warning" />
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Top 10 casos por riesgo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {topRisk.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg border border-zinc-200 p-2 text-sm">
                  <div>
                    <div className="font-medium">
                      {c.code} · {c.cliente}
                    </div>
                    <div className="text-xs text-zinc-500">
                      Etapa {c.etapa} · {c.modalidad} · owner {c.owner.name}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Badge variant={c.status === "BLOQUEADO" ? "danger" : "warning"}>{c.status}</Badge>
                    <Badge variant={c.slaRisk === "ALTO" ? "danger" : c.slaRisk === "MEDIO" ? "warning" : "secondary"}>{c.slaRisk}</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Top causas de bloqueo</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {topBlockers.map((b) => (
                  <li key={b} className="rounded-md border border-zinc-200 p-2">
                    {b}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Embudo y aging</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-sm text-zinc-600">Aging promedio cartera: {avgAge} días</div>
            {stageCounts.map((s) => (
              <div key={s.stage} className="space-y-1">
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span>Etapa {s.stage}</span>
                  <span>{s.count}</span>
                </div>
                <Progress value={(s.count / maxStage) * 100} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recomendaciones automáticas</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-6 text-sm">
              {recommendations.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Metric({
  icon: Icon,
  title,
  value,
  tone = "default",
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  value: string;
  tone?: "default" | "danger" | "warning" | "success";
}) {
  const color = tone === "danger" ? "text-red-600" : tone === "warning" ? "text-amber-600" : tone === "success" ? "text-emerald-600" : "text-zinc-700";
  return (
    <div className="rounded-lg border border-zinc-200 p-3">
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <Icon className={`h-4 w-4 ${color}`} /> {title}
      </div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
