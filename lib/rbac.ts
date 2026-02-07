import { RoleCode } from "@prisma/client";

const ROLE_PERMISSION_MATRIX: Record<RoleCode, string[]> = {
  CSD: [
    "case.view",
    "case.create",
    "case.edit",
    "case.advance",
    "gate.update",
    "task.manage",
    "interaction.write",
    "outbox.send",
    "message.external",
    "notification.view",
    "presentation.view",
  ],
  CSM: [
    "case.view",
    "case.create",
    "case.edit",
    "case.advance",
    "case.reassign",
    "case.bulk",
    "gate.update",
    "gate.override_upbc",
    "task.manage",
    "interaction.write",
    "outbox.send",
    "outbox.view",
    "sla.config",
    "reports.view",
    "export.csv",
    "notification.view",
    "presentation.view",
    "message.external",
  ],
  SUP: [
    "case.view",
    "reports.view",
    "export.csv",
    "outbox.view",
    "notification.view",
    "presentation.view",
    "comments.write",
  ],
  CLIENT: [
    "case.view",
    "client.upload",
    "message.external",
    "notification.view",
  ],
};

export function rolePermissions(role: RoleCode) {
  return ROLE_PERMISSION_MATRIX[role] ?? [];
}

export function hasPermission(permissionCodes: string[], code: string) {
  return permissionCodes.includes(code);
}
