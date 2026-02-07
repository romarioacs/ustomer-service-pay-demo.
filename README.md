# Prosegur Pay CRM Control Tower DEMO
Demo web end-to-end (CRM / Control Tower) para operación Customer Service y Dirección.

## Stack
- Next.js App Router + TypeScript
- Tailwind + componentes estilo shadcn/ui (`components/ui/*`)
- SQLite + Prisma
- Auth DEMO por credenciales + RBAC desde tablas `roles/permissions/role_permissions`
- Scheduler in-app para recalcular SLA/alertas
- Unit tests: Vitest
- E2E: Playwright

## Requisitos
- Node.js 20+
- `pnpm` (o usar `corepack pnpm`)
- `sqlite3` CLI instalado

## Quick Start
```bash
pnpm install
pnpm dev
```

La app queda en `http://localhost:3000`.

Si no abre o quieres verlo desde otro PC en la misma red:
```bash
pnpm dev:lan
```
- En este equipo: `http://localhost:3000`
- En otro PC (misma red): `http://<IP_DE_TU_PC>:3000` (ejemplo actual: `http://192.168.0.11:3000`)

## Comandos solicitados
```bash
pnpm install
pnpm dev
pnpm dev:lan
pnpm test
pnpm e2e
```

## Credenciales DEMO (password común: `demo123`)
- `romario.csd@demo.local` (CSD)
- `maria.csd@demo.local` (CSD)
- `alan.csm@demo.local` (CSM)
- `bea.csm@demo.local` (CSM)
- `director.sup@demo.local` (SUP)
- `cliente1@demo.local` (CLIENT)
- `cliente2@demo.local` (CLIENT)
- `cliente3@demo.local` (CLIENT)

## Flujo y reglas implementadas
- Proceso A-L con stepper y avance controlado por DoD.
- Gates con estados `PENDIENTE | OK | KO | NA`.
- Hard-stops reales:
  - `TRAZABILIDAD_CRM`
  - `UPBC` (solo si `LVGE || FV`)
  - `KYC_OK`
- `AUT_BANCARIA_FV` warning en bancos `Santander` y `BBVA`.
- Bloqueo automático del caso + alerta high + tarea automática cuando falla hard-stop.
- Outbox DEMO (sin SMTP) + timeline + notificación in-app.
- Documentos demo por requisito/gate (metadata en SQLite + archivo local en `uploads/`).

## Vistas incluidas
- Control Tower (KPIs, embudo A-L, “Qué hacer hoy”, filtros avanzados)
- Casos (tabla y kanban) + acciones masivas de reasignación
- Vista directiva en Casos: clic para preselección y doble clic para abrir detalle operativo
- Case Workspace (3 columnas: stepper, gates/tareas/interacciones, repositorio/alertas/auditoría)
- Centro de alertas global (ack/escalar)
- Mis pendientes
- Reportes Dirección
- Outbox (DEMO)
- Portal Cliente
- Modo Presentación + Tour guiado (11 pasos)
- Executive One-Pager imprimible (`/one-pager`, con `window.print`)

## Seed de datos
- 10 casos ficticios con variedad operativa solicitada
- Gates, tareas, alertas, documentos, outbox y auditoría precargados

## Scripts DB
```bash
pnpm db:init   # crea SQLite desde SQL generado por Prisma diff
pnpm db:seed   # carga usuarios, roles, permisos, casos
pnpm db:reset  # init + seed
```

## Repo tree (principal)
```text
app/
  api/
    actions/route.ts
    auth/login/route.ts
    auth/logout/route.ts
    bootstrap/route.ts
    documents/[id]/route.ts
    export/cases/route.ts
    jobs/recalculate-sla/route.ts
    notifications/read-all/route.ts
    upload/route.ts
  dashboard/page.tsx
  login/page.tsx
  one-pager/page.tsx
  outbox/page.tsx
  portal/page.tsx
  layout.tsx
  page.tsx
components/
  control-tower-demo.tsx
  job-scheduler.tsx
  presentation-tour.tsx
  print-button.tsx
  ui/
lib/
  auth.ts
  bootstrap.ts
  client-types.ts
  constants.ts
  domain.ts
  http.ts
  prisma.ts
  rbac.ts
  service.ts
  session.ts
  utils.ts
prisma/
  schema.prisma
  seed.ts
tests/
  unit/domain.test.ts
  e2e/demo.spec.ts
.env.example
playwright.config.ts
vitest.config.ts
```

## Guion de demo para Dirección (rápido)
1. Login como `director.sup@demo.local`.
2. Abrir Control Tower y explicar KPIs + embudo.
3. Revisar bandeja “Qué hacer hoy”.
4. Ir a Alertas y mostrar ack/escalado.
5. Abrir caso `C-001` bloqueado por KYC.
6. Mostrar hard-stop UPBC y reglas de aplicación.
7. Adjuntar documento demo en repositorio por requisito/autorización.
8. Mostrar tareas por área y vencimientos.
9. Abrir Outbox (DEMO) y trazabilidad de emails.
10. Abrir Reportes + Executive One-Pager (`/one-pager`) e imprimir.
11. Cambiar a usuario CLIENT y mostrar portal limitado.

## Notas
- No hay integración real con SharePoint/SMTP/Graph/Stripe/APIs externas.
- Todo envío de emails es simulado y queda en `outbox_emails`.
- Notificaciones son in-app (`notifications`).
- E2E configurado en 1 worker para estabilidad con SQLite local.
- E2E usa una base SQLite separada (`/tmp/prosecurepay-e2e.db`) para no afectar la demo corriendo en `:3000`.
