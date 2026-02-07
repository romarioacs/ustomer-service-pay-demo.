import type {
  Alert,
  Case,
  CaseGate,
  Document,
  Interaction,
  Notification,
  OutboxEmail,
  RoleCode,
  SlaConfig,
  Task,
} from "@prisma/client";

type LiteUser = {
  id: string;
  name: string;
  email: string;
};

export type CaseWithRelations = Case & {
  owner: LiteUser & { role: { code: RoleCode; label: string } };
  clientUser: LiteUser | null;
  caseGates: Array<CaseGate & { gate: { code: string; name: string; hardStop: boolean } }>;
  tasks: Task[];
  interactions: Array<Interaction & { author: LiteUser }>;
  alerts: Alert[];
  documents: Array<Document & { uploadedBy: LiteUser }>;
  messages: Array<{ id: string; body: string; createdAt: string | Date; internal: boolean; direction: string; author: LiteUser }>;
  outboxEmails: Array<OutboxEmail & { createdBy: LiteUser }>;
  auditLogs: Array<{ id: string; entity: string; action: string; payload: string; createdAt: string | Date; user: LiteUser | null }>;
};

export type BootstrapResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    role: RoleCode;
    roleLabel: string;
  };
  permissions: string[];
  stages: ReadonlyArray<{ code: string; name: string }>;
  cases: CaseWithRelations[];
  notifications: Notification[];
  outbox: Array<OutboxEmail & { case: Pick<Case, "id" | "code" | "cliente">; createdBy: LiteUser }>;
  users: Array<LiteUser & { role: { code: RoleCode; label: string } }>;
  slaConfigs: SlaConfig[];
};
